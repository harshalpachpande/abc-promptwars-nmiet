// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import App from "../../App";
import { ErrorBoundary } from "../ErrorBoundary";

describe("QuadLedger App UI integration & WCAG accessibility", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("passes automated axe-core WCAG 2.1 AA structural and ARIA checks", async () => {
    const { container } = render(<App />);

    const results = await axe.run(container, {
      rules: {
        // jsdom does not compute visual CSS layout colors
        "color-contrast": { enabled: false },
      },
    });

    expect(results.violations).toEqual([]);
  });

  it("switches academic scenarios and updates campus session counts", async () => {
    render(<App />);

    expect(screen.getByText("Campus Operations Telemetry")).toBeInTheDocument();
    const activeSessionsCard =
      screen.getByText("Active Campus Sessions").parentElement!;
    expect(within(activeSessionsCard).getByText("10")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Summer Wing" }));
    await waitFor(() => {
      expect(within(activeSessionsCard).getByText("4")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "Midterm Week" }));
    await waitFor(() => {
      expect(within(activeSessionsCard).getByText("8")).toBeInTheDocument();
    });
  });

  it("allocates a new session in Smart Allocator and persists to ledger", async () => {
    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: "Smart Allocator" }));

    const titleInput = await screen.findByLabelText("Session / Course Title");
    fireEvent.change(titleInput, { target: { value: "BIO-301 Genetics Seminar" } });

    const assignButtons = await screen.findAllByRole("button", { name: "Assign Room" });
    expect(assignButtons.length).toBeGreaterThan(0);
    fireEvent.click(assignButtons[0]);

    expect(
      await screen.findByText(/Booked "BIO-301 Genetics Seminar"/i)
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Rooms & Ledger" }));
    expect(await screen.findByText("BIO-301 Genetics Seminar")).toBeInTheDocument();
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

  it("submits maintenance triage via API and handles room registration", async () => {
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

    const templateBtn = await screen.findByRole("button", { name: "Fume Hood Alarm" });
    fireEvent.click(templateBtn);

    fireEvent.click(
      screen.getByRole("button", { name: /Submit & Triage Incident/i })
    );

    expect(
      await screen.findByText("Critical wet lab fume hood airflow failure")
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);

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
