export type BuildingName =
  | "North Engineering Hall"
  | "Turing Science Annex"
  | "Mercer Humanities Quad"
  | "Founders Auditorium Wing";

export type RoomType =
  | "Lecture Hall"
  | "Seminar Room"
  | "Wet Lab"
  | "Electronics Lab"
  | "Auditorium"
  | "Design Studio";

export type EquipmentTag =
  | "4K Dual Projection"
  | "Wet Lab Fume Hood"
  | "Oscilloscope Benches"
  | "Lecture Capture Rig"
  | "Movable Acoustic Walls"
  | "High-Density Power";

export type RoomStatus = "Operational" | "Restricted" | "Out of Service";

export interface CampusRoom {
  id: string;
  code: string;
  name: string;
  building: BuildingName;
  floor: string;
  type: RoomType;
  capacity: number;
  baseHvacKw: number;
  idleHvacPenaltyKw: number;
  adaAccessible: boolean;
  equipment: EquipmentTag[];
  operationalStatus: RoomStatus;
}

export type BookingStatus = "Confirmed" | "Checked In" | "No-Show Released";

export interface Booking {
  id: string;
  title: string;
  department: string;
  organizer: string;
  roomId: string;
  startHour: number; // 8..19
  endHour: number; // 9..20
  headcount: number;
  requiredEquipment: EquipmentTag[];
  adaRequired: boolean;
  status: BookingStatus;
  notes?: string;
}

export type TicketSeverity = "Critical" | "High" | "Moderate" | "Routine";
export type TradeTeam =
  | "HVAC & Ventilation"
  | "AV & Classroom Tech"
  | "Lab Safety & Plumbing"
  | "Electrical & Lighting"
  | "Facilities & Access";
export type TicketStatus = "Open" | "Dispatched" | "Resolved";

export interface MaintenanceTicket {
  id: string;
  roomId: string;
  summary: string;
  description: string;
  reporterRole: string;
  severity: TicketSeverity;
  tradeTeam: TradeTeam;
  slaHours: number;
  estimatedRepairMinutes: number;
  requiresRoomEvacuation: boolean;
  safetyAction: string;
  rootCauseHypothesis: string;
  status: TicketStatus;
  createdAt: string;
  suggestedRelocationRoomId?: string;
  impactedBookingIds: string[];
}

export type ScenarioPreset = "normal" | "midterm" | "summer";

export interface AllocationQuery {
  title: string;
  department: string;
  organizer: string;
  startHour: number;
  endHour: number;
  headcount: number;
  requiredEquipment: EquipmentTag[];
  adaRequired: boolean;
  preferredBuilding: BuildingName | "Any";
}

export interface RoomCandidateScore {
  room: CampusRoom;
  eligible: boolean;
  rejectionReasons: string[];
  totalScore: number; // 0..100
  breakdown: {
    capacityFit: number; // 0..45
    hvacClustering: number; // 0..30
    buildingAndSpecialization: number; // 0..25
  };
  occupancyRatioPct: number;
  estimatedSessionKwh: number;
  estimatedSavingsVsColdZoneKwh: number;
  clusteringNote: string;
}

export interface ConsolidationOpportunity {
  booking: Booking;
  currentRoom: CampusRoom;
  recommendedRoom: CampusRoom;
  reason: string;
  currentSeatFitPct: number;
  newSeatFitPct: number;
  kwhSaved: number;
  usdSaved: number;
}

export interface CampusMetrics {
  activeBookingsCount: number;
  operationalRoomsCount: number;
  outOfServiceRoomsCount: number;
  seatUtilizationPct: number;
  oversizedBookingsCount: number;
  totalSessionEnergyKwh: number;
  idleGapWasteKwh: number;
  recoverableKwh: number;
  recoverableUsd: number;
  openTicketsCount: number;
  criticalOrHighTicketsCount: number;
  hourlyOccupancyCounts: { hour: number; activeRooms: number; headcount: number }[];
}
