import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiResponse } from "../_lib/gemini";
import { resetRateLimiter } from "../_lib/rateLimit";

const mockGenerateContent = vi.fn();

vi.mock("@google/genai", () => {
  return {
    GoogleGenAI: class {
      models = {
        generateContent: mockGenerateContent,
      };
    },
    ThinkingLevel: {
      LOW: "LOW",
      MEDIUM: "MEDIUM",
      HIGH: "HIGH",
    },
    Type: {
      OBJECT: "OBJECT",
      STRING: "STRING",
      INTEGER: "INTEGER",
      BOOLEAN: "BOOLEAN",
      ARRAY: "ARRAY",
    },
  };
});

import triageHandler from "../triage";
import briefingHandler from "../briefing";

function createMockResponse() {
  const headers: Record<string, string> = {};
  let statusCode = 200;
  let body: unknown = null;

  const res: ApiResponse & {
    getStatus: () => number;
    getBody: () => unknown;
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
  };
  return res;
}

describe("Gemini AI API happy-path and upstream resilience", () => {
  const originalKey = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    resetRateLimiter();
    process.env.GEMINI_API_KEY = "test-valid-key";
    mockGenerateContent.mockReset();
  });

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalKey;
    }
  });

  it("/api/triage returns 200 structured triage payload when Gemini responds cleanly", async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: JSON.stringify({
        severity: "High",
        tradeTeam: "AV & Classroom Tech",
        slaHours: 4,
        estimatedRepairMinutes: 35,
        requiresRoomEvacuation: false,
        safetyAction: "Switch lectern to backup HDMI port.",
        rootCauseHypothesis: "Failed matrix switcher EDID handshake.",
        summary: "Main auditorium dual projector HDMI failure",
      }),
    });

    const res = createMockResponse();
    await triageHandler(
      {
        method: "POST",
        body: {
          roomName: "FAW-101 Founders Main Auditorium",
          building: "Founders Auditorium Wing",
          roomType: "Auditorium",
          description: "Main HDMI lectern switcher lost signal to both projectors.",
          reporterRole: "Faculty",
          impactedSessionsCount: 2,
        },
        headers: { "x-forwarded-for": "10.0.1.1" },
      },
      res
    );

    expect(res.getStatus()).toBe(200);
    const payload = res.getBody() as { triage: { severity: string; slaHours: number } };
    expect(payload.triage.severity).toBe("High");
    expect(payload.triage.slaHours).toBe(4);
    expect(mockGenerateContent).toHaveBeenCalledTimes(1);
  });

  it("/api/briefing returns 200 structured operational briefing when Gemini responds cleanly", async () => {
    mockGenerateContent.mockResolvedValueOnce({
      text: JSON.stringify({
        headline: "Consolidate 2 oversized auditorium bookings to save 36.2 kWh today.",
        energyInsight:
          "Founders Wing is carrying low-occupancy seminars that fit in active Turing Annex seminar rooms.",
        maintenanceRiskNote:
          "One high-priority HVAC actuator alert in TSA-210 requires damper servicing within 4 hours.",
        priorityActions: [
          {
            title: "Relocate PHIL-402 Seminar",
            departmentOrWing: "Founders Auditorium Wing",
            expectedImpact: "-26.4 kWh/day",
            rationale: "Moves 22 students from a 180-seat auditorium to TSA-104.",
          },
        ],
      }),
    });

    const res = createMockResponse();
    await briefingHandler(
      {
        method: "POST",
        body: {
          scenarioLabel: "Normal Academic Day",
          utilizationPct: 68.4,
          seatWastePct: 20,
          estimatedDailyWasteKwh: 42.5,
          potentialConsolidationSavingsKwh: 36.2,
          openTicketsCount: 2,
          criticalTicketsCount: 1,
          fragmentedBookingsSummary: ["PHIL-402 (22 in FAW-101)"],
          openTicketsSummary: ["[High] TSA-210 HVAC actuator chatter"],
        },
        headers: { "x-forwarded-for": "10.0.1.2" },
      },
      res
    );

    expect(res.getStatus()).toBe(200);
    const payload = res.getBody() as {
      briefing: { headline: string; priorityActions: unknown[] };
    };
    expect(payload.briefing.headline).toContain("36.2 kWh");
    expect(payload.briefing.priorityActions.length).toBe(1);
  });

  it("/api/triage returns 500 cleanly if upstream Gemini returns empty text", async () => {
    mockGenerateContent.mockResolvedValueOnce({ text: "" });

    const res = createMockResponse();
    await triageHandler(
      {
        method: "POST",
        body: {
          roomName: "TSA-204",
          description: "Fume hood airflow sensor reading erratic values",
        },
        headers: { "x-forwarded-for": "10.0.1.3" },
      },
      res
    );

    expect(res.getStatus()).toBe(500);
    expect((res.getBody() as { error: string }).error).toContain("Empty triage");
  });
});
