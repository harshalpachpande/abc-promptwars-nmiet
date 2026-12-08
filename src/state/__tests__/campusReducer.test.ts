import { describe, expect, it } from "vitest";
import {
  campusReducer,
  getDefaultCampusState,
  isValidPersistedState,
} from "../campusReducer";
import { MaintenanceTicket } from "../../types/campus";

describe("campusReducer & state validation", () => {
  it("validates persisted localStorage payloads strictly", () => {
    const valid = getDefaultCampusState();
    expect(isValidPersistedState(valid)).toBe(true);
    expect(isValidPersistedState(null)).toBe(false);
    expect(
      isValidPersistedState({
        scenario: "invalid",
        rooms: [{}],
        bookings: [],
        tickets: [],
      })
    ).toBe(false);
    expect(
      isValidPersistedState({ scenario: "normal", rooms: [], bookings: [], tickets: [] })
    ).toBe(false);
  });

  it("locks out room on evacuation ticket and unlocks only when all evacuation tickets resolve", () => {
    let state = getDefaultCampusState();

    const evacTicket1: MaintenanceTicket = {
      id: "tkt-evac-1",
      roomId: "room-tsa-204",
      summary: "Fume hood airflow loss",
      description: "Airflow below 80 fpm",
      reporterRole: "Lab Coordinator",
      severity: "Critical",
      tradeTeam: "Lab Safety & Plumbing",
      slaHours: 1,
      estimatedRepairMinutes: 60,
      requiresRoomEvacuation: true,
      safetyAction: "Evacuate immediately",
      rootCauseHypothesis: "Belt failure",
      status: "Open",
      createdAt: "10:00 AM",
      impactedBookingIds: ["bk-106"],
    };

    const evacTicket2: MaintenanceTicket = {
      ...evacTicket1,
      id: "tkt-evac-2",
      summary: "Gas valve leak",
    };

    state = campusReducer(state, {
      type: "ADD_TICKET",
      ticket: evacTicket1,
      lockoutRoomId: "room-tsa-204",
    });
    expect(state.rooms.find((r) => r.id === "room-tsa-204")?.operationalStatus).toBe(
      "Out of Service"
    );

    // Add second evacuation ticket on same room
    state = campusReducer(state, {
      type: "ADD_TICKET",
      ticket: evacTicket2,
      lockoutRoomId: "room-tsa-204",
    });

    // Resolving only first ticket must keep room Out of Service
    state = campusReducer(state, {
      type: "UPDATE_TICKET_STATUS",
      ticketId: "tkt-evac-1",
      status: "Resolved",
    });
    expect(state.rooms.find((r) => r.id === "room-tsa-204")?.operationalStatus).toBe(
      "Out of Service"
    );

    // Resolving second ticket restores Operational status
    state = campusReducer(state, {
      type: "UPDATE_TICKET_STATUS",
      ticketId: "tkt-evac-2",
      status: "Resolved",
    });
    expect(state.rooms.find((r) => r.id === "room-tsa-204")?.operationalStatus).toBe(
      "Operational"
    );
  });

  it("relocates impacted bookings on maintenance incident and resets cleanly", () => {
    let state = getDefaultCampusState();
    state = campusReducer(state, {
      type: "RELOCATE_IMPACTED",
      fromRoomId: "room-tsa-204",
      toRoomId: "room-tsa-210",
      ticketId: "tkt-901",
    });

    const moved = state.bookings.find((b) => b.id === "bk-106");
    expect(moved?.roomId).toBe("room-tsa-210");
    expect(moved?.notes).toContain("tkt-901");

    state = campusReducer(state, { type: "RESET_DEMO" });
    expect(state.bookings.find((b) => b.id === "bk-106")?.roomId).toBe("room-tsa-204");
  });
});
