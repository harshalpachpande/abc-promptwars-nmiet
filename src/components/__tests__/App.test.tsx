// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import App from "../../App";
import { ErrorBoundary } from "../ErrorBoundary";

async function expectZeroAxeViolations(container: HTMLElement) {
  const results = await axe.run(container, {
    rules: {
      // jsdom does not compute visual CSS layout colors
      "color-contrast": { enabled: false },
    },
  });
  expect(results.violations).toEqual([]);
}

describe("QuadLedger App UI integration & WCAG accessibility", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("passes automated axe-core WCAG 2.1 AA checks across all 5 workspace views", async () => {
    const { container } = render(<App />);

    // 1. Overview & Matrix
    await expectZeroAxeViolations(container);

    // 2. Smart Allocator
    fireEvent.click(screen.getByRole("button", { name: "Smart Allocator" }));
    await screen.findByLabelText("Session / Course Title");
    await expectZeroAxeViolations(container);

    // 3. Energy Consolidator
    fireEvent.click(screen.getByRole("button", { name: "Energy Consolidator" }));
    await screen.findByText("HVAC & Space Consolidation Optimizer");
    await expectZeroAxeViolations(container);

    // 4. Maintenance Triage
    fireEvent.click(screen.getByRole("button", { name: /Maintenance Triage/i }));
    await screen.findByText("Report Facility or Lab Incident");
    await expectZeroAxeViolations(container);

    // 5. Rooms & Ledger
    fireEvent.click(screen.getByRole("button", { name: "Rooms & Ledger" }));
    await screen.findByRole("button", { name: /Export CSV/i });
    await expectZeroAxeViolations(container);
  });

  it("switches academic scenarios and manages matrix check-in / no-show release", async () => {
    render(<App />);

    expect(screen.getByText("Campus Operations Telemetry")).toBeInTheDocument();
    const activeSessionsCard = screen.getByText("Active Campus Sessions").parentElement!;
    expect(within(activeSessionsCard).getByText("10")).toBeInTheDocument();

    // Select a booking block from the hourly matrix and check in
    const bookingCell = screen.getAllByTitle(/PHIL-402 AI Policy Colloquium/i)[0];
    fireEvent.click(bookingCell);
    fireEvent.click(await screen.findByRole("button", { name: /Confirm Check-In/i }));
    expect(screen.getByText("Checked In")).toBeInTheDocument();

    // Release no-show and verify active session count drops
    fireEvent.click(
      screen.getByRole("button", { name: /Release No-Show & Reclaim HVAC/i })
    );
    await waitFor(() => {
      expect(within(activeSessionsCard).getByText("9")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "Summer Wing" }));
    await waitFor(() => {
      expect(within(activeSessionsCard).getByText("4")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "Midterm Week" }));
    await waitFor(() => {
      expect(within(activeSessionsCard).getByText("8")).toBeInTheDocument();
    });
  });

  it("renders AI Operations Briefing on success and surfaces API errors cleanly", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        json: async () => ({
          error: "GEMINI_API_KEY is not configured.",
          code: "MISSING_API_KEY",
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          briefing: {
            headline: "Consolidate 2 auditorium blocks to reclaim 38.4 kWh today.",
            energyInsight: "Founders Wing is running oversized seminars.",
            maintenanceRiskNote: "TSA-204 fume hood lockout impacts afternoon lab.",
            priorityActions: [
              {
                title: "Relocate PHIL-402",
                departmentOrWing: "Founders Wing",
                expectedImpact: "-18.2 kWh",
                rationale: "Move 16 students into FAW-108.",
              },
            ],
          },
        }),
      } as Response);

    render(<App />);

    // First trigger error state and dismiss alert
    fireEvent.click(screen.getByRole("button", { name: /AI Operations Briefing/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "GEMINI_API_KEY is not configured."
    );
    fireEvent.click(screen.getByRole("button", { name: "Dismiss alert" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    // Second trigger success briefing
    fireEvent.click(screen.getByRole("button", { name: /AI Operations Briefing/i }));
    expect(
      await screen.findByText(
        "Consolidate 2 auditorium blocks to reclaim 38.4 kWh today."
      )
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("allocates a new session in Smart Allocator and filters/exports in Ledger", async () => {
    const createObjectUrlSpy = vi.fn(() => "blob:mock-csv");
    const revokeObjectUrlSpy = vi.fn();
    Object.defineProperty(URL, "createObjectURL", {
      value: createObjectUrlSpy,
      configurable: true,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      value: revokeObjectUrlSpy,
      configurable: true,
    });

    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "Smart Allocator" }));

    const titleInput = await screen.findByLabelText("Session / Course Title");
    fireEvent.change(titleInput, { target: { value: "BIO-301 Genetics Seminar" } });

    const assignButtons = await screen.findAllByRole("button", {
      name: "Assign Room",
    });
    expect(assignButtons.length).toBeGreaterThan(0);
    fireEvent.click(assignButtons[0]);

    expect(
      await screen.findByText(/Booked "BIO-301 Genetics Seminar"/i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Rooms & Ledger" }));
    expect(await screen.findByText("BIO-301 Genetics Seminar")).toBeInTheDocument();

    // Search and export CSV
    fireEvent.change(screen.getByLabelText("Search ledger"), {
      target: { value: "BIO-301" },
    });
    expect(screen.getByText("BIO-301 Genetics Seminar")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Export CSV/i }));
    expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith("blob:mock-csv");
  });

  it("executes batch HVAC consolidation and displays consolidated state", async () => {
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "Energy Consolidator" }));

    const consolidateBtn = await screen.findByRole("button", {
      name: /Consolidate All/i,
    });
    fireEvent.click(consolidateBtn);

    expect(
      await screen.findByText("Campus schedule is thermally consolidated")
    ).toBeInTheDocument();
  });

  it("submits maintenance triage, filters queue, dispatches crew, and registers a space", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        triage: {
          severity: "Critical",
          tradeTeam: "Lab Safety & Plumbing",
          slaHours: 1,
          estimatedRepairMinutes: 60,
          requiresRoomEvacuation: true,
          safetyAction: "Evacuate wet lab immediately and lock fume hood sash.",
          rootCauseHypothesis: "Exhaust fan belt failure or damper fault.",
          summary: "Critical wet lab fume hood airflow failure",
        },
      }),
    } as Response);

    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: /Maintenance Triage/i }));

    const templateBtn = await screen.findByRole("button", {
      name: "Fume Hood Alarm",
    });
    fireEvent.click(templateBtn);

    fireEvent.click(screen.getByRole("button", { name: /Submit & Triage Incident/i }));

    expect(
      await screen.findByText("Critical wet lab fume hood airflow failure")
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Dispatch and resolve first open ticket in queue
    const dispatchButtons = screen.getAllByRole("button", {
      name: "Dispatch Crew",
    });
    fireEvent.click(dispatchButtons[0]);
    fireEvent.click(screen.getByRole("button", { name: "Resolved" }));
    expect(screen.getByText(/No tickets in "Resolved" view/i)).toBeInTheDocument();

    // Verify new campus space registration in Rooms & Ledger
    fireEvent.click(screen.getByRole("button", { name: "Rooms & Ledger" }));
    fireEvent.click(await screen.findByRole("button", { name: /Campus Spaces/i }));
    fireEvent.click(await screen.findByRole("button", { name: /Add Space/i }));

    fireEvent.change(screen.getByLabelText("Room Code"), {
      target: { value: "NEH-409" },
    });
    fireEvent.change(screen.getByLabelText("Room Name"), {
      target: { value: "Autonomous Drones Bay" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Campus Space" }));

    expect(await screen.findByText("NEH-409")).toBeInTheDocument();
    expect(screen.getByText("Autonomous Drones Bay")).toBeInTheDocument();
  });

  it("opens and dismisses mobile navigation drawer via Escape key", () => {
    render(<App />);

    const openBtn = screen.getByRole("button", { name: "Open navigation menu" });
    fireEvent.click(openBtn);

    expect(
      screen.getByRole("dialog", { name: "Mobile workspace navigation" })
    ).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(
      screen.queryByRole("dialog", { name: "Mobile workspace navigation" })
    ).not.toBeInTheDocument();
  });

  it("recovers gracefully via ErrorBoundary", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const ThrowingChild = ({ shouldThrow }: { shouldThrow: boolean }) => {
      if (shouldThrow) throw new Error("Simulated view failure");
      return <div>Recovered Workspace</div>;
    };

    const { rerender } = render(
      <ErrorBoundary>
        <ThrowingChild shouldThrow={true} />
      </ErrorBoundary>
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Simulated view failure");

    rerender(
      <ErrorBoundary>
        <ThrowingChild shouldThrow={false} />
      </ErrorBoundary>
    );
    fireEvent.click(screen.getByRole("button", { name: "Retry View" }));
    expect(screen.getByText("Recovered Workspace")).toBeInTheDocument();
    spy.mockRestore();
  });
});
