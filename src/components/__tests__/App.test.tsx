// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import App from "../../App";

describe("QuadLedger App UI integration", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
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
});
