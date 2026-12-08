import { useMemo, useState } from "react";
import { CheckCircle2, SlidersHorizontal, XCircle } from "lucide-react";
import {
  AllocationQuery,
  Booking,
  BuildingName,
  CampusRoom,
  EquipmentTag,
} from "../types/campus";
import { evaluateRoomCandidates } from "../lib/optimizer";

interface SmartAllocatorViewProps {
  rooms: CampusRoom[];
  bookings: Booking[];
  initialStartHour?: number;
  initialBuilding?: BuildingName | "Any";
  onCreateBooking: (booking: Omit<Booking, "id">) => void;
}

const BUILDINGS: (BuildingName | "Any")[] = [
  "Any",
  "North Engineering Hall",
  "Turing Science Annex",
  "Mercer Humanities Quad",
  "Founders Auditorium Wing",
];

const EQUIPMENT_OPTIONS: EquipmentTag[] = [
  "4K Dual Projection",
  "Wet Lab Fume Hood",
  "Oscilloscope Benches",
  "Lecture Capture Rig",
  "Movable Acoustic Walls",
  "High-Density Power",
];

export function SmartAllocatorView({
  rooms,
  bookings,
  initialStartHour = 13,
  initialBuilding = "Any",
  onCreateBooking,
}: SmartAllocatorViewProps) {
  const [title, setTitle] = useState("CS-412 Machine Learning Systems");
  const [department, setDepartment] = useState("Computer Science");
  const [organizer, setOrganizer] = useState("Dr. Elena Vance");
  const [startHour, setStartHour] = useState(initialStartHour);
  const [endHour, setEndHour] = useState(Math.min(20, initialStartHour + 2));
  const [headcount, setHeadcount] = useState(28);
  const [preferredBuilding, setPreferredBuilding] =
    useState<BuildingName | "Any">(initialBuilding);
  const [adaRequired, setAdaRequired] = useState(true);
  const [requiredEquipment, setRequiredEquipment] = useState<EquipmentTag[]>([
    "4K Dual Projection",
  ]);
  const [showIneligible, setShowIneligible] = useState(true);
  const [assignedSuccess, setAssignedSuccess] = useState<string | null>(null);

  const query: AllocationQuery = useMemo(
    () => ({
      title,
      department,
      organizer,
      startHour,
      endHour: Math.max(startHour + 1, endHour),
      headcount: Math.max(1, headcount),
      requiredEquipment,
      adaRequired,
      preferredBuilding,
    }),
    [
      title,
      department,
      organizer,
      startHour,
      endHour,
      headcount,
      requiredEquipment,
      adaRequired,
      preferredBuilding,
    ]
  );

  const rankedCandidates = useMemo(
    () => evaluateRoomCandidates(query, rooms, bookings),
    [query, rooms, bookings]
  );

  const eligibleCandidates = rankedCandidates.filter((c) => c.eligible);
  const ineligibleCandidates = rankedCandidates.filter((c) => !c.eligible);

  function toggleEquipment(tag: EquipmentTag) {
    setRequiredEquipment((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  }

  function handleBookRoom(roomId: string, roomCode: string) {
    if (!title.trim()) return;
    onCreateBooking({
      title: title.trim(),
      department: department.trim() || "General Studies",
      organizer: organizer.trim() || "Campus Coordinator",
      roomId,
      startHour: query.startHour,
      endHour: query.endHour,
      headcount: query.headcount,
      requiredEquipment: query.requiredEquipment,
      adaRequired: query.adaRequired,
      status: "Confirmed",
      notes: "Assigned via QuadLedger Smart Allocator",
    });
    setAssignedSuccess(
      `Booked "${title.trim()}" into ${roomCode} (${String(query.startHour).padStart(2, "0")}:00–${String(query.endHour).padStart(2, "0")}:00).`
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Constraint Builder */}
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Session Constraints
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Solver weights seat fit (45%), HVAC wing clustering (30%), and specialization (25%).
            </p>
          </div>
          <SlidersHorizontal className="w-4 h-4 text-slate-400" aria-hidden="true" />
        </div>

        <div className="space-y-4">
          <div>
            <label
              htmlFor="alloc-title"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Session / Course Title
            </label>
            <input
              id="alloc-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="alloc-dept"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Department
              </label>
              <input
                id="alloc-dept"
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>
            <div>
              <label
                htmlFor="alloc-org"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Instructor / Lead
              </label>
              <input
                id="alloc-org"
                type="text"
                value={organizer}
                onChange={(e) => setOrganizer(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="alloc-start"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Start Hour
              </label>
              <select
                id="alloc-start"
                value={startHour}
                onChange={(e) => {
                  const next = Number(e.target.value);
                  setStartHour(next);
                  if (endHour <= next) setEndHour(Math.min(20, next + 1));
                }}
                className="w-full px-2.5 py-2 text-sm font-mono border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                {Array.from({ length: 12 }, (_, i) => 8 + i).map((h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, "0")}:00
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="alloc-end"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                End Hour
              </label>
              <select
                id="alloc-end"
                value={endHour}
                onChange={(e) => setEndHour(Number(e.target.value))}
                className="w-full px-2.5 py-2 text-sm font-mono border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-teal-700"
              >
                {Array.from({ length: 12 }, (_, i) => 9 + i)
                  .filter((h) => h > startHour)
                  .map((h) => (
                    <option key={h} value={h}>
                      {String(h).padStart(2, "0")}:00
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="alloc-headcount"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Headcount
              </label>
              <input
                id="alloc-headcount"
                type="number"
                min={1}
                max={200}
                value={headcount}
                onChange={(e) => setHeadcount(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="alloc-building"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Building Preference
            </label>
            <select
              id="alloc-building"
              value={preferredBuilding}
              onChange={(e) =>
                setPreferredBuilding(e.target.value as BuildingName | "Any")
              }
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-teal-700"
            >
              {BUILDINGS.map((b) => (
                <option key={b} value={b}>
                  {b === "Any" ? "Any Building (Optimize Campus-Wide)" : b}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="text-xs font-medium text-slate-700 mb-2">
              Required Equipment & Lab Specs
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {EQUIPMENT_OPTIONS.map((tag) => {
                const checked = requiredEquipment.includes(tag);
                return (
                  <label
                    key={tag}
                    className={`flex items-center gap-2 px-3 py-2 rounded-md border text-xs cursor-pointer transition-colors ${
                      checked
                        ? "border-teal-700 bg-teal-50/70 text-teal-950 font-medium"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleEquipment(tag)}
                      className="accent-teal-700"
                    />
                    <span className="truncate">{tag}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <label className="flex items-center gap-2.5 pt-1 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={adaRequired}
              onChange={(e) => setAdaRequired(e.target.checked)}
              className="accent-teal-700"
            />
            <span>Require step-free ADA accessible entrance</span>
          </label>
        </div>
      </div>

      {/* Right Ranked Solver Output */}
      <div className="lg:col-span-7 space-y-4">
        {assignedSuccess && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs font-medium text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>{assignedSuccess}</span>
            </div>
            <button
              type="button"
              onClick={() => setAssignedSuccess(null)}
              className="text-xs text-emerald-800 hover:underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Eligible Room Recommendations ({eligibleCandidates.length})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Conflict-free spaces ranked by multi-criteria fit and thermal clustering
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-600">
              {String(query.startHour).padStart(2, "0")}:00–
              {String(query.endHour).padStart(2, "0")}:00 · {query.headcount} pax
            </span>
          </div>

          {eligibleCandidates.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <div className="text-sm font-semibold text-slate-900">
                No conflict-free room satisfies every constraint
              </div>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Adjust the time window, lower headcount, or relax optional equipment filters to inspect available alternatives below.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {eligibleCandidates.map((cand, index) => (
                <div
                  key={cand.room.id}
                  className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-slate-900 text-sm">
                        {cand.room.code}
                      </span>
                      <span>{cand.room.name}</span>
                      <span aria-hidden="true">·</span>
                      <span>{cand.room.building}</span>
                      {index === 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-teal-700">
                            Top Match
                          </span>
                        </>
                      )}
                    </div>

                    <div className="text-xs text-slate-600">
                      {cand.clusteringNote}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono tabular-nums text-slate-500 pt-1">
                      <span>
                        Seat Fit: {cand.occupancyRatioPct}% ({query.headcount}/
                        {cand.room.capacity})
                      </span>
                      <span>Est. Energy: {cand.estimatedSessionKwh} kWh</span>
                      <span>
                        Score Breakdown: Fit {cand.breakdown.capacityFit}/45 ·
                        HVAC {cand.breakdown.hvacClustering}/30 · Spec{" "}
                        {cand.breakdown.buildingAndSpecialization}/25
                      </span>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-3 shrink-0">
                    <div className="text-right">
                      <div className="text-lg font-semibold font-mono tabular-nums text-slate-900">
                        {cand.totalScore}
                        <span className="text-xs font-normal text-slate-500">
                          /100
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleBookRoom(cand.room.id, cand.room.code)
                      }
                      className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        index === 0
                          ? "bg-teal-700 hover:bg-teal-800 text-white"
                          : "bg-white hover:bg-slate-100 text-slate-800 border border-slate-300"
                      }`}
                    >
                      Assign Room
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Rejected / Ineligible Rooms Transparency Drawer */}
        {ineligibleCandidates.length > 0 && (
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <button
              type="button"
              onClick={() => setShowIneligible((v) => !v)}
              className="w-full px-5 py-3 flex items-center justify-between text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <span>
                Filtered Out by Constraints ({ineligibleCandidates.length} spaces)
              </span>
              <span className="text-teal-700 font-medium">
                {showIneligible ? "Hide" : "Show"}
              </span>
            </button>

            {showIneligible && (
              <div className="border-t border-slate-200 divide-y divide-slate-200">
                {ineligibleCandidates.map((cand) => (
                  <div
                    key={cand.room.id}
                    className="px-5 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
                  >
                    <div className="text-slate-700">
                      <span className="font-mono font-semibold text-slate-900">
                        {cand.room.code}
                      </span>{" "}
                      · {cand.room.name} ({cand.room.capacity} seats)
                    </div>
                    <div className="flex items-center gap-1.5 text-red-700">
                      <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{cand.rejectionReasons.join(" · ")}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
