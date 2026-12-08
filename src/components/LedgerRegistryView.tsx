import { FormEvent, useMemo, useState } from "react";
import { Download, Plus, Search, X } from "lucide-react";
import {
  Booking,
  BuildingName,
  CampusRoom,
  EquipmentTag,
  RoomStatus,
  RoomType,
} from "../types/campus";
import { exportScheduleCsv } from "../lib/optimizer";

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

const ROOM_TYPES: RoomType[] = [
  "Seminar Room",
  "Lecture Hall",
  "Wet Lab",
  "Electronics Lab",
  "Design Studio",
  "Auditorium",
];

const EQUIPMENT_LIST: EquipmentTag[] = [
  "4K Dual Projection",
  "Wet Lab Fume Hood",
  "Oscilloscope Benches",
  "Lecture Capture Rig",
  "Movable Acoustic Walls",
  "High-Density Power",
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

  // Add Room Form State
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [building, setBuilding] = useState<BuildingName>("North Engineering Hall");
  const [floor, setFloor] = useState("1st Floor");
  const [type, setType] = useState<RoomType>("Seminar Room");
  const [capacity, setCapacity] = useState(32);
  const [baseHvacKw, setBaseHvacKw] = useState(3.4);
  const [adaAccessible, setAdaAccessible] = useState(true);
  const [equipment, setEquipment] = useState<EquipmentTag[]>(["4K Dual Projection"]);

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

  function handleCreateRoom(e: FormEvent) {
    e.preventDefault();
    if (!code.trim() || !name.trim()) return;
    onAddRoom({
      code: code.trim().toUpperCase(),
      name: name.trim(),
      building,
      floor: floor.trim() || "1st Floor",
      type,
      capacity: Math.max(4, capacity),
      baseHvacKw: Math.max(1, baseHvacKw),
      idleHvacPenaltyKw: Number((Math.max(1, baseHvacKw) * 0.35).toFixed(1)),
      adaAccessible,
      equipment,
      operationalStatus: "Operational",
    });
    setCode("");
    setName("");
    setShowAddRoom(false);
  }

  return (
    <div className="space-y-5">
      {/* Controls Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Ledger view selector"
            className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200"
          >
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
          </div>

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

      {/* Add Space Inline Panel */}
      {showAddRoom && subTab === "rooms" && (
        <form
          onSubmit={handleCreateRoom}
          className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Register New Campus Space
            </h3>
            <button
              type="button"
              onClick={() => setShowAddRoom(false)}
              aria-label="Close form"
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label
                htmlFor="room-code-input"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Room Code
              </label>
              <input
                id="room-code-input"
                type="text"
                required
                placeholder="e.g. NEH-402"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
              />
            </div>
            <div className="sm:col-span-2">
              <label
                htmlFor="room-name-input"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Room Name
              </label>
              <input
                id="room-name-input"
                type="text"
                required
                placeholder="e.g. Robotics Fabrication Studio"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label
                htmlFor="room-floor-select"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Floor
              </label>
              <select
                id="room-floor-select"
                value={floor}
                onChange={(e) => setFloor(e.target.value)}
                className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-md bg-white"
              >
                <option value="Ground">Ground</option>
                <option value="1st Floor">1st Floor</option>
                <option value="2nd Floor">2nd Floor</option>
                <option value="3rd Floor">3rd Floor</option>
                <option value="4th Floor">4th Floor</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="col-span-2">
              <label
                htmlFor="room-building-select"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Building
              </label>
              <select
                id="room-building-select"
                value={building}
                onChange={(e) => setBuilding(e.target.value as BuildingName)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
              >
                {BUILDINGS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="room-type-select"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Type
              </label>
              <select
                id="room-type-select"
                value={type}
                onChange={(e) => setType(e.target.value as RoomType)}
                className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-md bg-white"
              >
                {ROOM_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="room-seats-input"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Seats
              </label>
              <input
                id="room-seats-input"
                type="number"
                min={4}
                max={400}
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label
                htmlFor="room-hvac-input"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                HVAC kW
              </label>
              <input
                id="room-hvac-input"
                type="number"
                step="0.2"
                min={1}
                max={30}
                value={baseHvacKw}
                onChange={(e) => setBaseHvacKw(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
            <span className="font-medium">Equipment:</span>
            {EQUIPMENT_LIST.map((tag) => (
              <label key={tag} className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={equipment.includes(tag)}
                  onChange={() =>
                    setEquipment((prev) =>
                      prev.includes(tag)
                        ? prev.filter((t) => t !== tag)
                        : [...prev, tag]
                    )
                  }
                  className="accent-teal-700"
                />
                <span>{tag}</span>
              </label>
            ))}
          </div>

          <div className="flex items-center justify-between pt-2">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={adaAccessible}
                onChange={(e) => setAdaAccessible(e.target.checked)}
                className="accent-teal-700"
              />
              <span>ADA Step-Free Accessible</span>
            </label>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md cursor-pointer"
            >
              Save Campus Space
            </button>
          </div>
        </form>
      )}

      {/* High-Density Data Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          {subTab === "bookings" ? (
            <table className="w-full min-w-[820px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th scope="col" className="py-2.5 px-4">Session</th>
                  <th scope="col" className="py-2.5 px-4">Room</th>
                  <th scope="col" className="py-2.5 px-4">Window</th>
                  <th scope="col" className="py-2.5 px-4 text-right">Headcount</th>
                  <th scope="col" className="py-2.5 px-4 text-right">Seat Fit</th>
                  <th scope="col" className="py-2.5 px-4">Status</th>
                  <th scope="col" className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {filteredBookings.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-10 text-center text-slate-500"
                    >
                      No bookings match the current filter.
                    </td>
                  </tr>
                ) : (
                  filteredBookings.map((b) => {
                    const room = rooms.find((r) => r.id === b.roomId);
                    const fitPct = room
                      ? Math.round((b.headcount / room.capacity) * 100)
                      : 0;
                    return (
                      <tr
                        key={b.id}
                        className="hover:bg-slate-50/80 transition-colors"
                      >
                        <td className="py-2.5 px-4">
                          <div className="font-semibold text-slate-900">
                            {b.title}
                          </div>
                          <div className="text-slate-500">
                            {b.department} · {b.organizer}
                          </div>
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="font-mono font-semibold text-slate-900">
                            {room?.code ?? "N/A"}
                          </div>
                          <div className="text-slate-500">
                            {room?.building}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 font-mono tabular-nums text-slate-700">
                          {String(b.startHour).padStart(2, "0")}:00–
                          {String(b.endHour).padStart(2, "0")}:00
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                          {b.headcount} / {room?.capacity ?? 0}
                        </td>
                        <td
                          className={`py-2.5 px-4 text-right font-mono tabular-nums font-medium ${
                            fitPct < 38 && (room?.capacity ?? 0) >= 60
                              ? "text-amber-700"
                              : "text-slate-900"
                          }`}
                        >
                          {fitPct}%
                        </td>
                        <td className="py-2.5 px-4">
                          <span
                            className={`font-medium ${
                              b.status === "Checked In"
                                ? "text-emerald-700"
                                : b.status === "No-Show Released"
                                  ? "text-slate-400"
                                  : "text-slate-800"
                            }`}
                          >
                            {b.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right space-x-2 whitespace-nowrap">
                          {b.status === "Confirmed" && (
                            <>
                              <button
                                type="button"
                                onClick={() => onCheckInBooking(b.id)}
                                className="text-teal-700 hover:underline font-medium cursor-pointer"
                              >
                                Check In
                              </button>
                              <button
                                type="button"
                                onClick={() => onReleaseNoShow(b.id)}
                                className="text-amber-700 hover:underline font-medium cursor-pointer"
                              >
                                Release
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => onDeleteBooking(b.id)}
                            className="text-red-700 hover:underline font-medium cursor-pointer"
                          >
                            Remove
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full min-w-[820px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th scope="col" className="py-2.5 px-4">Space</th>
                  <th scope="col" className="py-2.5 px-4">Building / Type</th>
                  <th scope="col" className="py-2.5 px-4 text-right">Capacity</th>
                  <th scope="col" className="py-2.5 px-4 text-right">HVAC Draw</th>
                  <th scope="col" className="py-2.5 px-4">Capabilities</th>
                  <th scope="col" className="py-2.5 px-4 text-right">Operational State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {filteredRooms.map((r) => (
                  <tr
                    key={r.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-2.5 px-4">
                      <div className="font-mono font-semibold text-slate-900">
                        {r.code}
                      </div>
                      <div className="text-slate-600">{r.name}</div>
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="text-slate-900">{r.building}</div>
                      <div className="text-slate-500">
                        {r.type} · {r.floor}
                      </div>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                      {r.capacity}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {r.baseHvacKw.toFixed(1)} kW
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 max-w-xs">
                      {r.equipment.join(" · ")}
                      {r.adaAccessible ? " · ADA" : ""}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <select
                        value={r.operationalStatus}
                        aria-label={`Status for ${r.code}`}
                        onChange={(e) =>
                          onUpdateRoomStatus(r.id, e.target.value as RoomStatus)
                        }
                        className={`px-2.5 py-1 text-xs font-medium border rounded-md bg-white cursor-pointer ${
                          r.operationalStatus === "Out of Service"
                            ? "border-red-300 text-red-700"
                            : r.operationalStatus === "Restricted"
                              ? "border-amber-300 text-amber-700"
                              : "border-slate-300 text-slate-800"
                        }`}
                      >
                        <option value="Operational">Operational</option>
                        <option value="Restricted">Restricted</option>
                        <option value="Out of Service">Out of Service</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
