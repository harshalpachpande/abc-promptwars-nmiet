import { describe, expect, it } from "vitest";
import { INITIAL_ROOMS, INITIAL_TICKETS, SCENARIO_BOOKINGS } from "../../data/campusSeed";
import {
  bookingsOverlap,
  computeCampusMetrics,
  evaluateRoomCandidates,
  exportScheduleCsv,
  findConsolidationOpportunities,
  findRelocationForRoom,
} from "../optimizer";
import { AllocationQuery } from "../../types/campus";

describe("bookingsOverlap", () => {
  it("treats adjacent non-overlapping intervals as conflict-free", () => {
    expect(bookingsOverlap(9, 11, 11, 13)).toBe(false);
    expect(bookingsOverlap(11, 13, 9, 11)).toBe(false);
  });

  it("detects partial and full temporal overlaps", () => {
    expect(bookingsOverlap(9, 12, 11, 13)).toBe(true);
    expect(bookingsOverlap(10, 11, 9, 14)).toBe(true);
    expect(bookingsOverlap(9, 11, 9, 11)).toBe(true);
  });
});

describe("evaluateRoomCandidates", () => {
  const baseQuery: AllocationQuery = {
    title: "CS-320 Distributed Computing",
    department: "Computer Science",
    organizer: "Dr. Elena Vance",
    startHour: 13,
    endHour: 15,
    headcount: 28,
    requiredEquipment: ["4K Dual Projection"],
    adaRequired: true,
    preferredBuilding: "Any",
  };

  it("filters out rooms failing capacity, equipment, ADA, status, or time conflict constraints", () => {
    const rooms = INITIAL_ROOMS.map((r) =>
      r.id === "room-faw-108" ? { ...r, operationalStatus: "Out of Service" as const } : r
    );

    const results = evaluateRoomCandidates(baseQuery, rooms, SCENARIO_BOOKINGS.normal);
    const byId = new Map(results.map((r) => [r.room.id, r]));

    expect(byId.get("room-faw-108")?.eligible).toBe(false);
    expect(byId.get("room-faw-108")?.rejectionReasons).toContain(
      "Room marked Out of Service"
    );

    // 24-seat room cannot hold 28 attendees and lacks ADA
    expect(byId.get("room-mhq-208")?.eligible).toBe(false);
    expect(byId.get("room-mhq-208")?.rejectionReasons.length).toBeGreaterThanOrEqual(2);

    // Founders Auditorium has PHIL-402 from 13:00-15:00 in normal scenario
    expect(byId.get("room-faw-101")?.eligible).toBe(false);
    expect(
      byId.get("room-faw-101")?.rejectionReasons.some((msg) => msg.includes("Conflicts"))
    ).toBe(true);
  });

  it("enforces specialized equipment requirements strictly", () => {
    const wetLabQuery: AllocationQuery = {
      ...baseQuery,
      startHour: 9,
      endHour: 11,
      headcount: 20,
      requiredEquipment: ["Wet Lab Fume Hood"],
      adaRequired: true,
    };

    const eligible = evaluateRoomCandidates(
      wetLabQuery,
      INITIAL_ROOMS,
      SCENARIO_BOOKINGS.normal
    ).filter((r) => r.eligible);

    expect(eligible.length).toBe(1);
    expect(eligible[0].room.id).toBe("room-tsa-204");
  });

  it("ranks right-sized active-wing seminar rooms ahead of oversized lecture halls", () => {
    const results = evaluateRoomCandidates(
      baseQuery,
      INITIAL_ROOMS,
      SCENARIO_BOOKINGS.normal
    ).filter((r) => r.eligible);

    expect(results.length).toBeGreaterThan(1);
    expect(results[0].room.capacity).toBeLessThanOrEqual(45);
    expect(results[0].totalScore).toBeGreaterThan(75);
  });

  it("ignores No-Show Released bookings when checking conflicts", () => {
    const releasedBookings = SCENARIO_BOOKINGS.normal.map((b) =>
      b.id === "bk-102" ? { ...b, status: "No-Show Released" as const } : b
    );
    const results = evaluateRoomCandidates(baseQuery, INITIAL_ROOMS, releasedBookings);
    const faw101 = results.find((r) => r.room.id === "room-faw-101");
    expect(faw101?.eligible).toBe(true);
  });
});

describe("findConsolidationOpportunities", () => {
  it("detects oversized auditorium and lecture-hall sessions with positive kWh savings", () => {
    const opportunities = findConsolidationOpportunities(
      INITIAL_ROOMS,
      SCENARIO_BOOKINGS.normal
    );

    expect(opportunities.length).toBeGreaterThanOrEqual(2);
    const phil402 = opportunities.find((o) => o.booking.id === "bk-102");
    expect(phil402).toBeDefined();
    expect(phil402!.currentSeatFitPct).toBeLessThan(20);
    expect(phil402!.newSeatFitPct).toBeGreaterThan(55);
    expect(phil402!.kwhSaved).toBeGreaterThan(10);
  });

  it("returns zero proposals when bookings are already right-sized", () => {
    const tightBookings = [
      {
        id: "bk-tight",
        title: "Compact Seminar",
        department: "Mathematics",
        organizer: "Dr. Linnea Berg",
        roomId: "room-faw-108",
        startHour: 10,
        endHour: 12,
        headcount: 28,
        requiredEquipment: ["4K Dual Projection" as const],
        adaRequired: true,
        status: "Confirmed" as const,
      },
    ];
    const opportunities = findConsolidationOpportunities(INITIAL_ROOMS, tightBookings);
    expect(opportunities).toEqual([]);
  });
});

describe("findRelocationForRoom", () => {
  it("finds impacted sessions and recommends a conflict-free replacement space", () => {
    const { impactedBookings, recommendedRoom } = findRelocationForRoom(
      "room-tsa-104",
      INITIAL_ROOMS,
      SCENARIO_BOOKINGS.normal
    );
    expect(impactedBookings.length).toBe(1);
    expect(recommendedRoom).not.toBeNull();
    expect(recommendedRoom?.id).not.toBe("room-tsa-104");
  });

  it("returns null relocation when no alternate room fits 152-seat auditorium demand", () => {
    const { impactedBookings, recommendedRoom } = findRelocationForRoom(
      "room-faw-101",
      INITIAL_ROOMS,
      SCENARIO_BOOKINGS.normal
    );
    expect(impactedBookings.length).toBe(2);
    expect(recommendedRoom).toBeNull();
  });
});

describe("computeCampusMetrics & exportScheduleCsv", () => {
  it("computes consistent campus telemetry and hourly occupancy across 12 slots", () => {
    const metrics = computeCampusMetrics(
      INITIAL_ROOMS,
      SCENARIO_BOOKINGS.normal,
      INITIAL_TICKETS
    );

    expect(metrics.activeBookingsCount).toBe(SCENARIO_BOOKINGS.normal.length);
    expect(metrics.hourlyOccupancyCounts.length).toBe(12);
    expect(metrics.recoverableKwh).toBeGreaterThan(0);
    expect(metrics.openTicketsCount).toBe(2);
  });

  it("handles empty booking lists safely without NaN", () => {
    const metrics = computeCampusMetrics(INITIAL_ROOMS, [], []);
    expect(metrics.seatUtilizationPct).toBe(0);
    expect(metrics.recoverableKwh).toBe(0);
    expect(metrics.totalSessionEnergyKwh).toBe(0);
  });

  it("exports valid quoted CSV rows", () => {
    const csv = exportScheduleCsv(INITIAL_ROOMS, SCENARIO_BOOKINGS.summer);
    const lines = csv.split("\n");
    expect(lines.length).toBe(SCENARIO_BOOKINGS.summer.length + 1);
    expect(lines[0]).toContain("Booking ID,Session Title,Department");
  });
});
