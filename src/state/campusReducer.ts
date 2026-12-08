import { INITIAL_ROOMS, INITIAL_TICKETS, SCENARIO_BOOKINGS } from "../data/campusSeed";
import {
  Booking,
  CampusRoom,
  MaintenanceTicket,
  RoomStatus,
  ScenarioPreset,
  TicketStatus,
} from "../types/campus";

export const STORAGE_KEY = "quadledger_state_v1";

export interface CampusState {
  scenario: ScenarioPreset;
  rooms: CampusRoom[];
  bookings: Booking[];
  tickets: MaintenanceTicket[];
}

export type CampusAction =
  | { type: "SET_SCENARIO"; scenario: ScenarioPreset }
  | { type: "CREATE_BOOKING"; booking: Omit<Booking, "id">; id?: string }
  | { type: "CHECK_IN_BOOKING"; bookingId: string }
  | { type: "RELEASE_NO_SHOW"; bookingId: string }
  | { type: "DELETE_BOOKING"; bookingId: string }
  | { type: "REASSIGN_BOOKING"; bookingId: string; newRoomId: string }
  | {
      type: "REASSIGN_BATCH";
      moves: { bookingId: string; newRoomId: string }[];
    }
  | { type: "UPDATE_ROOM_STATUS"; roomId: string; status: RoomStatus }
  | { type: "ADD_ROOM"; room: Omit<CampusRoom, "id">; id?: string }
  | {
      type: "ADD_TICKET";
      ticket: MaintenanceTicket;
      lockoutRoomId?: string;
    }
  | { type: "UPDATE_TICKET_STATUS"; ticketId: string; status: TicketStatus }
  | {
      type: "RELOCATE_IMPACTED";
      fromRoomId: string;
      toRoomId: string;
      ticketId: string;
    }
  | { type: "RESET_DEMO" };

/**
 * Type guard validating parsed localStorage snapshots before hydrating state.
 */
export function isValidPersistedState(val: unknown): val is CampusState {
  if (!val || typeof val !== "object") return false;
  const obj = val as Record<string, unknown>;
  const validScenario =
    obj.scenario === "normal" || obj.scenario === "midterm" || obj.scenario === "summer";
  return (
    validScenario &&
    Array.isArray(obj.rooms) &&
    obj.rooms.length > 0 &&
    Array.isArray(obj.bookings) &&
    Array.isArray(obj.tickets)
  );
}

/**
 * Returns a fresh default CampusState seeded with the normal academic day scenario.
 */
export function getDefaultCampusState(): CampusState {
  return {
    scenario: "normal",
    rooms: INITIAL_ROOMS,
    bookings: SCENARIO_BOOKINGS.normal,
    tickets: INITIAL_TICKETS,
  };
}

/**
 * Safely loads persisted state from localStorage, falling back to default seed data.
 */
export function loadInitialCampusState(): CampusState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      if (isValidPersistedState(parsed)) {
        return parsed;
      }
    }
  } catch {
    // Fall back to default seed state
  }
  return getDefaultCampusState();
}

/**
 * Pure state reducer managing bookings, room statuses, maintenance tickets, and scenarios.
 */
export function campusReducer(state: CampusState, action: CampusAction): CampusState {
  switch (action.type) {
    case "SET_SCENARIO":
      return {
        ...state,
        scenario: action.scenario,
        bookings: SCENARIO_BOOKINGS[action.scenario],
      };

    case "CREATE_BOOKING": {
      const id = action.id || `bk-${Math.floor(200 + Math.random() * 790)}`;
      return {
        ...state,
        bookings: [...state.bookings, { ...action.booking, id }],
      };
    }

    case "CHECK_IN_BOOKING":
      return {
        ...state,
        bookings: state.bookings.map((b) =>
          b.id === action.bookingId ? { ...b, status: "Checked In" } : b
        ),
      };

    case "RELEASE_NO_SHOW":
      return {
        ...state,
        bookings: state.bookings.map((b) =>
          b.id === action.bookingId ? { ...b, status: "No-Show Released" } : b
        ),
      };

    case "DELETE_BOOKING":
      return {
        ...state,
        bookings: state.bookings.filter((b) => b.id !== action.bookingId),
      };

    case "REASSIGN_BOOKING":
      return {
        ...state,
        bookings: state.bookings.map((b) =>
          b.id === action.bookingId ? { ...b, roomId: action.newRoomId } : b
        ),
      };

    case "REASSIGN_BATCH": {
      const map = new Map(action.moves.map((m) => [m.bookingId, m.newRoomId]));
      return {
        ...state,
        bookings: state.bookings.map((b) => {
          const target = map.get(b.id);
          return target ? { ...b, roomId: target } : b;
        }),
      };
    }

    case "UPDATE_ROOM_STATUS":
      return {
        ...state,
        rooms: state.rooms.map((r) =>
          r.id === action.roomId ? { ...r, operationalStatus: action.status } : r
        ),
      };

    case "ADD_ROOM": {
      const id =
        action.id ||
        `room-${action.room.code.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now().toString().slice(-4)}`;
      return {
        ...state,
        rooms: [...state.rooms, { ...action.room, id }],
      };
    }

    case "ADD_TICKET":
      return {
        ...state,
        tickets: [action.ticket, ...state.tickets],
        rooms: action.lockoutRoomId
          ? state.rooms.map((r) =>
              r.id === action.lockoutRoomId
                ? { ...r, operationalStatus: "Out of Service" }
                : r
            )
          : state.rooms,
      };

    case "UPDATE_TICKET_STATUS": {
      const updatedTickets = state.tickets.map((t) =>
        t.id === action.ticketId ? { ...t, status: action.status } : t
      );

      let updatedRooms = state.rooms;
      if (action.status === "Resolved") {
        const resolved = state.tickets.find((t) => t.id === action.ticketId);
        if (resolved) {
          const stillLocked = updatedTickets.some(
            (t) =>
              t.roomId === resolved.roomId &&
              t.status !== "Resolved" &&
              t.requiresRoomEvacuation
          );
          if (!stillLocked) {
            updatedRooms = state.rooms.map((r) =>
              r.id === resolved.roomId && r.operationalStatus === "Out of Service"
                ? { ...r, operationalStatus: "Operational" }
                : r
            );
          }
        }
      }

      return {
        ...state,
        tickets: updatedTickets,
        rooms: updatedRooms,
      };
    }

    case "RELOCATE_IMPACTED":
      return {
        ...state,
        bookings: state.bookings.map((b) =>
          b.roomId === action.fromRoomId && b.status !== "No-Show Released"
            ? {
                ...b,
                roomId: action.toRoomId,
                notes: `Relocated due to maintenance ticket ${action.ticketId}`,
              }
            : b
        ),
      };

    case "RESET_DEMO":
      return getDefaultCampusState();
  }
}
