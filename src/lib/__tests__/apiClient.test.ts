import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiClientError, postJson } from "../apiClient";

describe("postJson API client", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("sends JSON POST requests and returns typed responses on 200 OK", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, items: [1, 2] }),
    } as Response);

    const data = await postJson<{ ok: boolean; items: number[] }>("/api/test", {
      room: "NEH-201",
    });

    expect(data).toEqual({ ok: true, items: [1, 2] });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/test",
      expect.objectContaining({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ room: "NEH-201" }),
      })
    );
  });

  it("throws ApiClientError with server status and code on HTTP failure", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
      ok: false,
      status: 429,
      json: async () => ({
        error: "Rate limit exceeded",
        code: "RATE_LIMIT",
      }),
    } as Response);

    await expect(postJson("/api/triage", {})).rejects.toMatchObject({
      name: "ApiClientError",
      message: "Rate limit exceeded",
      status: 429,
      code: "RATE_LIMIT",
    });
  });

  it("falls back cleanly when an error response contains non-JSON body", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
      ok: false,
      status: 502,
      json: async () => {
        throw new SyntaxError("Unexpected token <");
      },
    } as unknown as Response);

    await expect(postJson("/api/briefing", {})).rejects.toMatchObject({
      name: "ApiClientError",
      message: "Request failed with status 502.",
      status: 502,
      code: "UPSTREAM_ERROR",
    });
  });

  it("maps AbortError timeouts to 504 TIMEOUT ApiClientError", async () => {
    const abortErr = new Error("Aborted");
    abortErr.name = "AbortError";
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(abortErr);

    await expect(postJson("/api/triage", {}, 50)).rejects.toMatchObject({
      name: "ApiClientError",
      status: 504,
      code: "TIMEOUT",
    });
  });

  it("maps network failures to status 0 NETWORK_ERROR ApiClientError", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new TypeError("Failed to fetch"));

    try {
      await postJson("/api/triage", {});
      expect.fail("Expected postJson to reject");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiClientError);
      expect((err as ApiClientError).status).toBe(0);
      expect((err as ApiClientError).code).toBe("NETWORK_ERROR");
    }
  });
});
