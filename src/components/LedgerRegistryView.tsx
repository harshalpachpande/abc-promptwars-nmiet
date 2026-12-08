import { useMemo, useState } from "react";
import { Download, Plus, Search } from "lucide-react";
import { Booking, BuildingName, CampusRoom, RoomStatus } from "../types/campus";
import { exportScheduleCsv } from "../lib/optimizer";
import { AddSpaceForm } from "./ledger/AddSpaceForm";
import { BookingsScheduleTable } from "./ledger/BookingsScheduleTable";
import { CampusSpacesTable } from "./ledger/CampusSpacesTable";

interface LedgerRegistryViewProps {
  rooms: CampusRoom[];
  bookings: Booking[];
  onCheckInBooking: (bookingId: string) => void;
  onReleaseNoShow: (bookingId: string) => void;
  onDeleteBooking: (bookingId: string) => void;
  onUpdateRoomStatus: (roomId: string, status: RoomStatus) => void;
  onAddRoom: (room: Omit<CampusRoom, "id">) => void;
}

const BUILDINGS: BuildingName[] = [
  "North Engineering Hall",
  "Turing Science Annex",
  "Mercer Humanities Quad",
  "Founders Auditorium Wing",
];

export function LedgerRegistryView({
  rooms,
  bookings,
  onCheckInBooking,
  onReleaseNoShow,
  onDeleteBooking,
  onUpdateRoomStatus,
  onAddRoom,
}: LedgerRegistryViewProps) {
  const [subTab, setSubTab] = useState<"bookings" | "rooms">("bookings");
  const [search, setSearch] = useState("");
  const [buildingFilter, setBuildingFilter] = useState<string>("All");
  const [showAddRoom, setShowAddRoom] = useState(false);

  const filteredBookings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings
      .filter((b) => {
        const room = rooms.find((r) => r.id === b.roomId);
        if (buildingFilter !== "All" && room?.building !== buildingFilter) {
          return false;
        }
        if (!q) return true;
        return (
          b.title.toLowerCase().includes(q) ||
          b.department.toLowerCase().includes(q) ||
          b.organizer.toLowerCase().includes(q) ||
          (room?.code.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => a.startHour - b.startHour);
  }, [bookings, rooms, search, buildingFilter]);

  const filteredRooms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rooms.filter((r) => {
      if (buildingFilter !== "All" && r.building !== buildingFilter) {
        return false;
      }
      if (!q) return true;
      return (
        r.code.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.type.toLowerCase().includes(q)
      );
    });
  }, [rooms, search, buildingFilter]);

  function handleDownloadCsv() {
    const csv = exportScheduleCsv(rooms, bookings);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "quadledger-campus-schedule.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <fieldset className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200 m-0">
            <legend className="sr-only">Ledger view selector</legend>
            <button
              type="button"
              aria-pressed={subTab === "bookings"}
              onClick={() => setSubTab("bookings")}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                subTab === "bookings"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Bookings Schedule ({bookings.length})
            </button>
            <button
              type="button"
              aria-pressed={subTab === "rooms"}
              onClick={() => setSubTab("rooms")}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                subTab === "rooms"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Campus Spaces ({rooms.length})
            </button>
          </fieldset>

          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search room, course, lead..."
              aria-label="Search ledger"
              className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-md w-56 focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>

          <select
            value={buildingFilter}
            onChange={(e) => setBuildingFilter(e.target.value)}
            aria-label="Filter by building"
            className="px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-teal-700"
          >
            <option value="All">All Campus Buildings</option>
            {BUILDINGS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          {subTab === "rooms" && (
            <button
              type="button"
              aria-expanded={showAddRoom}
              onClick={() => setShowAddRoom((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Space</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {showAddRoom && subTab === "rooms" && (
        <AddSpaceForm onAddRoom={onAddRoom} onClose={() => setShowAddRoom(false)} />
      )}

      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          {subTab === "bookings" ? (
            <BookingsScheduleTable
              bookings={filteredBookings}
              rooms={rooms}
              onCheckInBooking={onCheckInBooking}
              onReleaseNoShow={onReleaseNoShow}
              onDeleteBooking={onDeleteBooking}
            />
          ) : (
            <CampusSpacesTable
              rooms={filteredRooms}
              onUpdateRoomStatus={onUpdateRoomStatus}
            />
          )}
        </div>
      </div>
    </div>
  );
}
