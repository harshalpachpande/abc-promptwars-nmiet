import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import healthHandler from "../health";
import triageHandler from "../triage";
import briefingHandler from "../briefing";
import {
  ApiResponse,
  clampNumber,
  sanitizeInputText,
  validateBriefingResult,
  validateTriageResult,
} from "../_lib/gemini";
import {
  checkDistributedRateLimit,
  checkRateLimit,
  resetRateLimiter,
  verifySameOrigin,
} from "../_lib/rateLimit";

function createMockResponse() {
  const headers: Record<string, string> = {};
  let statusCode = 200;
  let body: unknown = null;

  const res: ApiResponse & {
    getStatus: () => number;
    getBody: () => unknown;
    getHeaders: () => Record<string, string>;
  } = {
    setHeader(name: string, value: string) {
      headers[name] = value;
    },
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(data: unknown) {
      body = data;
    },
    getStatus: () => statusCode,
    getBody: () => body,
    getHeaders: () => headers,
  };

  return res;
}

describe("Security utilities & runtime validators", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
  });

  it("strips ASCII control characters and clamps length", () => {
    const dirty = "Broken\u0000 fume\u0007 hood \u001B[31malarm";
    expect(sanitizeInputText(dirty, 50)).toBe("Broken fume hood [31malarm");
    expect(sanitizeInputText("abcdef", 4)).toBe("abcd");
  });

  it("clamps numeric inputs within bounds", () => {
    expect(clampNumber(150, 0, 100, 0)).toBe(100);
    expect(clampNumber(-5, 0, 100, 0)).toBe(0);
    expect(clampNumber("not-a-number", 0, 100, 42)).toBe(42);
  });

  it("verifies Same-Origin headers accurately", () => {
    expect(verifySameOrigin({ host: "quadledger.vercel.app" })).toBe(true);
    expect(
      verifySameOrigin({
        host: "quadledger.vercel.app",
        origin: "https://quadledger.vercel.app",
      })
    ).toBe(true);
    expect(
      verifySameOrigin({
        host: "quadledger.vercel.app",
        origin: "https://evil-attacker.example",
      })
    ).toBe(false);
  });

  it("validates Gemini output payloads strictly and rejects malformed enums", () => {
    expect(() =>
      validateTriageResult({ severity: "Bogus", tradeTeam: "AV & Classroom Tech" })
    ).toThrow(/Malformed triage/);

    expect(() =>
      validateBriefingResult({ headline: "Ok", priorityActions: "not-array" })
    ).toThrow(/Malformed briefing/);
  });

  it("enforces sliding-window rate limits in memory", () => {
    resetRateLimiter();
    for (let i = 0; i < 3; i++) {
      const d = checkRateLimit("test-key", 3, 60_000, 1000 + i);
      expect(d.allowed).toBe(true);
    }
    const blocked = checkRateLimit("test-key", 3, 60_000, 1005);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });

  it("uses Upstash Redis REST pipeline when configured and falls back cleanly on error", async () => {
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.upstash.io";
    process.env.UPSTASH_REDIS_REST_TOKEN = "token-123";

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
      ok: true,
      json: async () => [{ result: 21 }, { result: 1 }],
    } as Response);

    const decision = await checkDistributedRateLimit("triage:1.2.3.4", 20, 60_000);
    expect(decision.backend).toBe("upstash-redis");
    expect(decision.allowed).toBe(false);

    // Simulate Redis failure -> fallback to memory
    resetRateLimiter();
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("Redis down"));
    const fallback = await checkDistributedRateLimit("triage:1.2.3.4", 20, 60_000);
    expect(fallback.backend).toBe("memory");
    expect(fallback.allowed).toBe(true);
  });
});

describe("API handlers validation and security", () => {
  beforeEach(() => {
    resetRateLimiter();
  });

  it("/api/health returns 200 and security headers", () => {
    const res = createMockResponse();
    healthHandler({ method: "GET" }, res);
    expect(res.getStatus()).toBe(200);
    expect(res.getHeaders()["X-Content-Type-Options"]).toBe("nosniff");
    expect((res.getBody() as { ok: boolean }).ok).toBe(true);
  });

  it("/api/triage rejects non-POST methods with 405 and cross-origin POST with 403", async () => {
    const res = createMockResponse();
    await triageHandler({ method: "GET" }, res);
    expect(res.getStatus()).toBe(405);

    const crossOrigin = createMockResponse();
    await triageHandler(
      {
        method: "POST",
        headers: {
          host: "quadledger.vercel.app",
          origin: "https://unauthorized.example",
        },
        body: { roomName: "NEH-201", description: "Projector down" },
      },
      crossOrigin
    );
    expect(crossOrigin.getStatus()).toBe(403);
    expect((crossOrigin.getBody() as { code: string }).code).toBe("FORBIDDEN_ORIGIN");
  });

  it("/api/triage rejects invalid/short descriptions with 400", async () => {
    const res = createMockResponse();
    await triageHandler(
      {
        method: "POST",
        body: { roomName: "NEH-201", description: "bad" },
        headers: { "x-forwarded-for": "10.0.0.1" },
      },
      res
    );
    expect(res.getStatus()).toBe(400);
    expect((res.getBody() as { code: string }).code).toBe("INVALID_INPUT");
  });

  it("/api/triage surfaces 503 cleanly when GEMINI_API_KEY is absent", async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;

    const res = createMockResponse();
    await triageHandler(
      {
        method: "POST",
        body: {
          roomName: "TSA-204",
          description: "Fume hood airflow dropped below safe threshold",
        },
        headers: { "x-forwarded-for": "10.0.0.2" },
      },
      res
    );

    if (prevKey !== undefined) {
      process.env.GEMINI_API_KEY = prevKey;
    }

    expect(res.getStatus()).toBe(503);
    expect((res.getBody() as { code: string }).code).toBe("MISSING_API_KEY");
  });

  it("/api/triage enforces 429 rate limiting after burst threshold", async () => {
    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;

    for (let i = 0; i < 20; i++) {
      const r = createMockResponse();
      await triageHandler(
        {
          method: "POST",
          body: { roomName: "TSA-204", description: "Check airflow sensor status" },
          headers: { "x-forwarded-for": "10.0.0.99" },
        },
        r
      );
    }

    const blocked = createMockResponse();
    await triageHandler(
      {
        method: "POST",
        body: { roomName: "TSA-204", description: "Check airflow sensor status" },
        headers: { "x-forwarded-for": "10.0.0.99" },
      },
      blocked
    );

    if (prevKey !== undefined) {
      process.env.GEMINI_API_KEY = prevKey;
    }

    expect(blocked.getStatus()).toBe(429);
    expect(blocked.getHeaders()["Retry-After"]).toBeDefined();
  });

  it("/api/briefing validates telemetry input and rejects invalid payloads with 400", async () => {
    const res = createMockResponse();
    await briefingHandler(
      {
        method: "POST",
        body: { utilizationPct: "invalid" },
        headers: { "x-forwarded-for": "10.0.0.3" },
      },
      res
    );
    expect(res.getStatus()).toBe(400);
    expect((res.getBody() as { code: string }).code).toBe("INVALID_INPUT");
  });

  it("rejects non-JSON Content-Type headers with 415 UNSUPPORTED_MEDIA_TYPE", async () => {
    const triageRes = createMockResponse();
    await triageHandler(
      {
        method: "POST",
        headers: { "content-type": "text/plain" },
        body: { roomName: "NEH-201", description: "Projector down" },
      },
      triageRes
    );
    expect(triageRes.getStatus()).toBe(415);
    expect((triageRes.getBody() as { code: string }).code).toBe("UNSUPPORTED_MEDIA_TYPE");

    const briefingRes = createMockResponse();
    await briefingHandler(
      {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: { utilizationPct: 50 },
      },
      briefingRes
    );
    expect(briefingRes.getStatus()).toBe(415);
    expect((briefingRes.getBody() as { code: string }).code).toBe(
      "UNSUPPORTED_MEDIA_TYPE"
    );
  });
});
