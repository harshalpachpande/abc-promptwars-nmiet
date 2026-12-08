import {
  AllocationQuery,
  Booking,
  CampusMetrics,
  CampusRoom,
  ConsolidationOpportunity,
  MaintenanceTicket,
  RoomCandidateScore,
} from "../types/campus";

const UTILITY_RATE_USD_PER_KWH = 0.16;

/**
 * Returns true if two half-open hourly intervals [start, end) overlap.
 */
export function bookingsOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

/**
 * Evaluates and ranks all campus rooms against hard constraints (status, capacity,
 * ADA access, required equipment, time conflicts) and a 100-point weighted score.
 */
export function evaluateRoomCandidates(
  query: AllocationQuery,
  rooms: CampusRoom[],
  bookings: Booking[],
  ignoreBookingId?: string
): RoomCandidateScore[] {
  const durationHours = Math.max(1, query.endHour - query.startHour);

  const activeBookings = bookings.filter(
    (b) => b.status !== "No-Show Released" && b.id !== ignoreBookingId
  );

  const scores: RoomCandidateScore[] = rooms.map((room) => {
    const rejectionReasons: string[] = [];

    if (room.operationalStatus === "Out of Service") {
      rejectionReasons.push("Room marked Out of Service");
    }
    if (query.headcount > room.capacity) {
      rejectionReasons.push(
        `Capacity ${room.capacity} seats is below ${query.headcount} requested`
      );
    }
    if (query.adaRequired && !room.adaAccessible) {
      rejectionReasons.push("Step-free ADA access required");
    }
    for (const eq of query.requiredEquipment) {
      if (!room.equipment.includes(eq)) {
        rejectionReasons.push(`Missing ${eq}`);
      }
    }

    const conflicts = activeBookings.filter(
      (b) =>
        b.roomId === room.id &&
        bookingsOverlap(query.startHour, query.endHour, b.startHour, b.endHour)
    );
    if (conflicts.length > 0) {
      const first = conflicts[0];
      rejectionReasons.push(
        `Conflicts ${first.startHour}:00–${first.endHour}:00 (${first.title})`
      );
    }

    const eligible = rejectionReasons.length === 0;
    const occupancyRatio = Math.min(1, query.headcount / Math.max(1, room.capacity));
    const occupancyRatioPct = Math.round(occupancyRatio * 100);

    // 1. Capacity Fit (0..45 pts): optimal zone 65%..95%, penalizes severe oversizing
    let capacityFit = 0;
    if (query.headcount <= room.capacity) {
      if (occupancyRatio >= 0.65 && occupancyRatio <= 0.95) {
        capacityFit = 45;
      } else if (occupancyRatio > 0.95) {
        capacityFit = 41;
      } else {
        // Smooth decay for oversized rooms
        capacityFit = Math.max(6, Math.round((occupancyRatio / 0.65) * 42));
      }
    }

    // 2. HVAC Wing Clustering (0..30 pts): reward buildings already thermally active nearby
    const sameBuildingBookings = activeBookings.filter((b) => {
      const bRoom = rooms.find((r) => r.id === b.roomId);
      if (!bRoom || bRoom.building !== room.building) return false;
      return bookingsOverlap(
        Math.max(8, query.startHour - 1),
        Math.min(20, query.endHour + 1),
        b.startHour,
        b.endHour
      );
    });

    const clusterCount = sameBuildingBookings.length;
    const hvacClustering = clusterCount >= 2 ? 30 : clusterCount === 1 ? 22 : 6;

    const coldZoneAvoidedKwh =
      clusterCount > 0 ? Number((room.idleHvacPenaltyKw * durationHours).toFixed(1)) : 0;

    const clusteringNote =
      clusterCount >= 2
        ? `Wing already active (${clusterCount} adjacent sessions) — avoids cold HVAC startup`
        : clusterCount === 1
          ? `1 adjacent session in ${room.building} — partial HVAC clustering`
          : `Isolated time block in ${room.building} — incurs cold HVAC zone overhead`;

    // 3. Building preference & specialized lab preservation (0..25 pts)
    let buildingAndSpecialization = 0;
    if (query.preferredBuilding === "Any" || query.preferredBuilding === room.building) {
      buildingAndSpecialization += 12;
    }

    const needsWetLab = query.requiredEquipment.includes("Wet Lab Fume Hood");
    const needsOscilloscope = query.requiredEquipment.includes("Oscilloscope Benches");
    const isSpecializedLab = room.type === "Wet Lab" || room.type === "Electronics Lab";

    if (!isSpecializedLab || needsWetLab || needsOscilloscope) {
      buildingAndSpecialization += 10;
    } else {
      // Penalize using a specialized lab for a generic lecture
      buildingAndSpecialization += 2;
    }

    if (room.operationalStatus === "Restricted") {
      buildingAndSpecialization = Math.max(0, buildingAndSpecialization - 8);
    } else {
      buildingAndSpecialization += 3;
    }

    const totalScore = eligible
      ? Math.min(100, capacityFit + hvacClustering + buildingAndSpecialization)
      : 0;

    const estimatedSessionKwh = Number(
      (
        room.baseHvacKw * durationHours +
        (clusterCount === 0 ? room.idleHvacPenaltyKw * 0.6 * durationHours : 0)
      ).toFixed(1)
    );

    return {
      room,
      eligible,
      rejectionReasons,
      totalScore,
      breakdown: {
        capacityFit,
        hvacClustering,
        buildingAndSpecialization,
      },
      occupancyRatioPct,
      estimatedSessionKwh,
      estimatedSavingsVsColdZoneKwh: coldZoneAvoidedKwh,
      clusteringNote,
    };
  });

  return scores.sort((a, b) => {
    if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    return a.estimatedSessionKwh - b.estimatedSessionKwh;
  });
}

/**
 * Identifies oversized auditorium bookings and isolated HVAC wing activations,
 * returning conflict-free room swaps sorted by recoverable kWh savings.
 */
export function findConsolidationOpportunities(
  rooms: CampusRoom[],
  bookings: Booking[]
): ConsolidationOpportunity[] {
  const opportunities: ConsolidationOpportunity[] = [];
  const activeBookings = bookings.filter((b) => b.status !== "No-Show Released");

  for (const booking of activeBookings) {
    const currentRoom = rooms.find((r) => r.id === booking.roomId);
    if (!currentRoom) continue;

    const currentRatio = booking.headcount / Math.max(1, currentRoom.capacity);
    const duration = Math.max(1, booking.endHour - booking.startHour);

    // Count nearby wing activity in current building
    const sameBuildingNearby = activeBookings.filter((other) => {
      if (other.id === booking.id) return false;
      const otherRoom = rooms.find((r) => r.id === other.roomId);
      if (!otherRoom || otherRoom.building !== currentRoom.building) return false;
      return bookingsOverlap(
        Math.max(8, booking.startHour - 1),
        Math.min(20, booking.endHour + 1),
        other.startHour,
        other.endHour
      );
    }).length;

    const isOversized = currentRatio < 0.38 && currentRoom.capacity >= 60;
    const isIsolated = sameBuildingNearby === 0 && currentRoom.baseHvacKw >= 5;

    if (!isOversized && !isIsolated) continue;

    const candidates = evaluateRoomCandidates(
      {
        title: booking.title,
        department: booking.department,
        organizer: booking.organizer,
        startHour: booking.startHour,
        endHour: booking.endHour,
        headcount: booking.headcount,
        requiredEquipment: booking.requiredEquipment,
        adaRequired: booking.adaRequired,
        preferredBuilding: "Any",
      },
      rooms,
      bookings,
      booking.id
    ).filter((c) => c.eligible && c.room.id !== currentRoom.id);

    if (candidates.length === 0) continue;

    const best = candidates[0];
    const currentEstimatedKwh =
      currentRoom.baseHvacKw * duration +
      (sameBuildingNearby === 0 ? currentRoom.idleHvacPenaltyKw * 0.6 * duration : 0);

    const kwhSaved = Number(
      Math.max(0, currentEstimatedKwh - best.estimatedSessionKwh).toFixed(1)
    );

    if (kwhSaved < 2.0 && best.occupancyRatioPct <= Math.round(currentRatio * 100) + 15) {
      continue;
    }

    const reason = isOversized
      ? `Severe room oversizing: ${booking.headcount} attendees occupying a ${currentRoom.capacity}-seat ${currentRoom.type.toLowerCase()}.`
      : `Isolated HVAC zone activation in ${currentRoom.building} during ${booking.startHour}:00–${booking.endHour}:00.`;

    opportunities.push({
      booking,
      currentRoom,
      recommendedRoom: best.room,
      reason,
      currentSeatFitPct: Math.round(currentRatio * 100),
      newSeatFitPct: best.occupancyRatioPct,
      kwhSaved,
      usdSaved: Number((kwhSaved * UTILITY_RATE_USD_PER_KWH).toFixed(2)),
    });
  }

  return opportunities.sort((a, b) => b.kwhSaved - a.kwhSaved);
}

/**
 * Finds active bookings impacted by a room outage and recommends the highest-scoring
 * conflict-free replacement space.
 */
export function findRelocationForRoom(
  brokenRoomId: string,
  rooms: CampusRoom[],
  bookings: Booking[]
): { impactedBookings: Booking[]; recommendedRoom: CampusRoom | null } {
  const impactedBookings = bookings.filter(
    (b) => b.roomId === brokenRoomId && b.status !== "No-Show Released"
  );
  if (impactedBookings.length === 0) {
    return { impactedBookings: [], recommendedRoom: null };
  }

  const nextBooking = [...impactedBookings].sort((a, b) => a.startHour - b.startHour)[0];
  const candidates = evaluateRoomCandidates(
    {
      title: nextBooking.title,
      department: nextBooking.department,
      organizer: nextBooking.organizer,
      startHour: nextBooking.startHour,
      endHour: nextBooking.endHour,
      headcount: nextBooking.headcount,
      requiredEquipment: nextBooking.requiredEquipment,
      adaRequired: nextBooking.adaRequired,
      preferredBuilding: "Any",
    },
    rooms.filter((r) => r.id !== brokenRoomId),
    bookings
  ).filter((c) => c.eligible);

  return {
    impactedBookings,
    recommendedRoom: candidates[0]?.room ?? null,
  };
}

/**
 * Aggregates live campus seat efficiency, thermal waste, recoverable savings,
 * open maintenance counts, and 12-hour headcount distribution metrics.
 */
export function computeCampusMetrics(
  rooms: CampusRoom[],
  bookings: Booking[],
  tickets: MaintenanceTicket[]
): CampusMetrics {
  const activeBookings = bookings.filter((b) => b.status !== "No-Show Released");
  const operationalRooms = rooms.filter((r) => r.operationalStatus !== "Out of Service");
  const outOfServiceRooms = rooms.filter((r) => r.operationalStatus === "Out of Service");

  let totalSeatRatio = 0;
  let oversizedBookingsCount = 0;
  let totalSessionEnergyKwh = 0;
  let idleGapWasteKwh = 0;

  for (const b of activeBookings) {
    const room = rooms.find((r) => r.id === b.roomId);
    if (!room) continue;
    const ratio = Math.min(1, b.headcount / Math.max(1, room.capacity));
    totalSeatRatio += ratio;
    if (ratio < 0.38 && room.capacity >= 60) {
      oversizedBookingsCount += 1;
    }
    const duration = Math.max(1, b.endHour - b.startHour);
    totalSessionEnergyKwh += room.baseHvacKw * duration;
  }

  // Idle gap waste: rooms with 2+ separated bookings on the same day with 2+ hour gap
  for (const room of rooms) {
    const roomBookings = activeBookings
      .filter((b) => b.roomId === room.id)
      .sort((a, b) => a.startHour - b.startHour);
    for (let i = 1; i < roomBookings.length; i++) {
      const gap = roomBookings[i].startHour - roomBookings[i - 1].endHour;
      if (gap >= 2) {
        idleGapWasteKwh += room.idleHvacPenaltyKw * gap;
      }
    }
    // Also count oversized thermal waste
    for (const b of roomBookings) {
      const ratio = b.headcount / Math.max(1, room.capacity);
      if (ratio < 0.35 && room.capacity >= 60) {
        const dur = Math.max(1, b.endHour - b.startHour);
        idleGapWasteKwh += room.baseHvacKw * 0.45 * dur;
      }
    }
  }

  const opportunities = findConsolidationOpportunities(rooms, bookings);
  const recoverableKwh = Number(
    opportunities.reduce((sum, item) => sum + item.kwhSaved, 0).toFixed(1)
  );

  const openTickets = tickets.filter((t) => t.status !== "Resolved");
  const criticalOrHigh = openTickets.filter(
    (t) => t.severity === "Critical" || t.severity === "High"
  );

  const hourlyOccupancyCounts = Array.from({ length: 12 }, (_, idx) => {
    const hour = 8 + idx;
    const activeInHour = activeBookings.filter(
      (b) => b.startHour <= hour && b.endHour > hour
    );
    return {
      hour,
      activeRooms: activeInHour.length,
      headcount: activeInHour.reduce((s, b) => s + b.headcount, 0),
    };
  });

  return {
    activeBookingsCount: activeBookings.length,
    operationalRoomsCount: operationalRooms.length,
    outOfServiceRoomsCount: outOfServiceRooms.length,
    seatUtilizationPct:
      activeBookings.length > 0
        ? Number(((totalSeatRatio / activeBookings.length) * 100).toFixed(1))
        : 0,
    oversizedBookingsCount,
    totalSessionEnergyKwh: Number(totalSessionEnergyKwh.toFixed(1)),
    idleGapWasteKwh: Number(idleGapWasteKwh.toFixed(1)),
    recoverableKwh,
    recoverableUsd: Number((recoverableKwh * UTILITY_RATE_USD_PER_KWH).toFixed(2)),
    openTicketsCount: openTickets.length,
    criticalOrHighTicketsCount: criticalOrHigh.length,
    hourlyOccupancyCounts,
  };
}

/**
 * Serializes campus bookings joined with room metadata into RFC-4180 CSV format.
 */
export function exportScheduleCsv(rooms: CampusRoom[], bookings: Booking[]): string {
  const headers = [
    "Booking ID",
    "Session Title",
    "Department",
    "Organizer",
    "Building",
    "Room Code",
    "Room Name",
    "Time Window",
    "Headcount",
    "Room Capacity",
    "Seat Fit %",
    "Status",
  ];

  const rows = bookings.map((b) => {
    const room = rooms.find((r) => r.id === b.roomId);
    const fitPct = room ? Math.round((b.headcount / room.capacity) * 100) : 0;
    const cells = [
      b.id,
      b.title,
      b.department,
      b.organizer,
      room?.building ?? "Unknown",
      room?.code ?? "N/A",
      room?.name ?? "Unknown",
      `${String(b.startHour).padStart(2, "0")}:00-${String(b.endHour).padStart(2, "0")}:00`,
      String(b.headcount),
      String(room?.capacity ?? 0),
      `${fitPct}%`,
      b.status,
    ];
    return cells.map((c) => `"${c.replace(/"/g, '""')}"`).join(",");
  });

  return [headers.join(","), ...rows].join("\n");
}
