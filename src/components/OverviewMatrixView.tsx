import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import {
  Booking,
  CampusMetrics,
  CampusRoom,
  MaintenanceTicket,
  ScenarioPreset,
} from "../types/campus";
import { findConsolidationOpportunities } from "../lib/optimizer";
import { postJson } from "../lib/apiClient";

interface BriefingData {
  headline: string;
  energyInsight: string;
  maintenanceRiskNote: string;
  priorityActions: {
    title: string;
    departmentOrWing: string;
    expectedImpact: string;
    rationale: string;
  }[];
}

interface OverviewMatrixViewProps {
  rooms: CampusRoom[];
  bookings: Booking[];
  tickets: MaintenanceTicket[];
  metrics: CampusMetrics;
  scenario: ScenarioPreset;
  onScenarioChange: (scenario: ScenarioPreset) => void;
  onCheckInBooking: (bookingId: string) => void;
  onReleaseNoShow: (bookingId: string) => void;
  onJumpToAllocator: (startHour: number, building?: string) => void;
  onNavigateTab: (tab: "consolidator" | "maintenance") => void;
}

const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];

const SCENARIO_LABELS: Record<ScenarioPreset, string> = {
  normal: "Normal Academic Day",
  midterm: "Midterm Exam Week",
  summer: "Summer Reduced Wing",
};

export function OverviewMatrixView({
  rooms,
  bookings,
  tickets,
  metrics,
  scenario,
  onScenarioChange,
  onCheckInBooking,
  onReleaseNoShow,
  onJumpToAllocator,
  onNavigateTab,
}: OverviewMatrixViewProps) {
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [briefing, setBriefing] = useState<BriefingData | null>(null);
  const [briefingLoading, setBriefingLoading] = useState(false);
  const [briefingError, setBriefingError] = useState<string | null>(null);

  const activeBookings = bookings.filter((b) => b.status !== "No-Show Released");
  const maxHourlyHeadcount = Math.max(
    1,
    ...metrics.hourlyOccupancyCounts.map((h) => h.headcount)
  );

  async function handleGenerateBriefing() {
    setBriefingLoading(true);
    setBriefingError(null);
    try {
      const opportunities = findConsolidationOpportunities(rooms, bookings);
      const openTickets = tickets.filter((t) => t.status !== "Resolved");

      const data = await postJson<{ briefing: BriefingData }>("/api/briefing", {
        scenarioLabel: SCENARIO_LABELS[scenario],
        utilizationPct: metrics.seatUtilizationPct,
        seatWastePct:
          metrics.activeBookingsCount > 0
            ? (metrics.oversizedBookingsCount / metrics.activeBookingsCount) * 100
            : 0,
        estimatedDailyWasteKwh: metrics.idleGapWasteKwh,
        potentialConsolidationSavingsKwh: metrics.recoverableKwh,
        openTicketsCount: metrics.openTicketsCount,
        criticalTicketsCount: metrics.criticalOrHighTicketsCount,
        fragmentedBookingsSummary: opportunities.map(
          (o) =>
            `${o.booking.title} (${o.booking.headcount} in ${o.currentRoom.code} ${o.currentRoom.capacity}-cap -> ${o.recommendedRoom.code}, saves ${o.kwhSaved} kWh)`
        ),
        openTicketsSummary: openTickets.map((t) => {
          const room = rooms.find((r) => r.id === t.roomId);
          return `[${t.severity}] ${room?.code ?? t.roomId}: ${t.summary}`;
        }),
      });
      setBriefing(data.briefing);
    } catch (err) {
      setBriefingError(
        err instanceof Error
          ? err.message
          : "Unable to generate AI operations briefing."
      );
    } finally {
      setBriefingLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Scenario Bar + AI Briefing Trigger */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between bg-white border border-slate-200 rounded-lg px-5 py-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-slate-900">
            Campus Operations Telemetry
          </h2>
          <p className="text-xs text-slate-500">
            Switch academic load presets or inspect live room allocation and HVAC waste across 4 buildings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Academic load scenario"
            className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200"
          >
            {(["normal", "midterm", "summer"] as ScenarioPreset[]).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={scenario === key}
                onClick={() => {
                  setSelectedBooking(null);
                  setBriefing(null);
                  setBriefingError(null);
                  onScenarioChange(key);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  scenario === key
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {key === "normal"
                  ? "Normal Day"
                  : key === "midterm"
                    ? "Midterm Week"
                    : "Summer Wing"}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleGenerateBriefing}
            disabled={briefingLoading}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {briefingLoading ? "Analyzing Telemetry..." : "AI Operations Briefing"}
            </span>
          </button>
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">
            Seat Utilization Efficiency
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
              {metrics.seatUtilizationPct.toFixed(1)}%
            </span>
            <span
              className={`text-xs font-medium ${
                metrics.seatUtilizationPct >= 65
                  ? "text-emerald-700"
                  : "text-amber-700"
              }`}
            >
              {metrics.seatUtilizationPct >= 65 ? "Optimal Fit" : "Oversized Gaps"}
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            {metrics.oversizedBookingsCount} oversized auditorium{" "}
            {metrics.oversizedBookingsCount === 1 ? "session" : "sessions"} detected
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">
            Recoverable HVAC Energy
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
              {metrics.recoverableKwh.toFixed(1)} kWh
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab("consolidator")}
              className="text-xs font-medium text-teal-700 hover:text-teal-800 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>Optimize</span>
              <ArrowRight className="w-3 h-3" aria-hidden="true" />
            </button>
          </div>
          <div className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
            ${metrics.recoverableUsd.toFixed(2)}/day · {metrics.totalSessionEnergyKwh} kWh scheduled load
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">
            Active Campus Sessions
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
              {metrics.activeBookingsCount}
            </span>
            <span className="text-xs font-medium text-slate-600">
              {metrics.operationalRoomsCount}/{rooms.length} Spaces Ready
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Click any empty matrix cell to run Smart Allocator
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">
            Open Maintenance Queue
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
              {metrics.openTicketsCount}
            </span>
            <button
              type="button"
              onClick={() => onNavigateTab("maintenance")}
              className={`text-xs font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                metrics.criticalOrHighTicketsCount > 0
                  ? "text-red-700 hover:text-red-800"
                  : "text-teal-700 hover:text-teal-800"
              }`}
            >
              <span>
                {metrics.criticalOrHighTicketsCount > 0
                  ? `${metrics.criticalOrHighTicketsCount} Urgent`
                  : "View Queue"}
              </span>
              <ArrowRight className="w-3 h-3" aria-hidden="true" />
            </button>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            {metrics.outOfServiceRoomsCount} spaces currently locked out
          </div>
        </div>
      </div>

      {/* AI Briefing Result or Error Banner */}
      {briefingError && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-4 h-4 text-red-700 mt-0.5 shrink-0" aria-hidden="true" />
            <div className="text-xs text-red-900 space-y-1">
              <div className="font-semibold">AI Briefing Unavailable</div>
              <p>{briefingError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setBriefingError(null)}
            aria-label="Dismiss alert"
            className="text-red-700 hover:text-red-900 p-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {briefing && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3">
            <div>
              <div className="text-xs font-medium text-teal-700">
                AI Operations Briefing · {SCENARIO_LABELS[scenario]}
              </div>
              <h3 className="text-base font-semibold text-slate-900 mt-0.5">
                {briefing.headline}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setBriefing(null)}
              aria-label="Close briefing"
              className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm text-slate-700">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-slate-900">
                Energy & Space Clustering Analysis
              </div>
              <p className="text-xs leading-relaxed text-slate-600">
                {briefing.energyInsight}
              </p>
            </div>
            <div className="space-y-1">
              <div className="text-xs font-semibold text-slate-900">
                Facility Risk Assessment
              </div>
              <p className="text-xs leading-relaxed text-slate-600">
                {briefing.maintenanceRiskNote}
              </p>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-3">
            <div className="text-xs font-semibold text-slate-900 mb-2">
              Recommended Actions
            </div>
            <div className="divide-y divide-slate-200">
              {briefing.priorityActions.map((act, idx) => (
                <div
                  key={idx}
                  className="py-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                >
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      {idx + 1}. {act.title}{" "}
                      <span className="font-normal text-slate-500">
                        · {act.departmentOrWing}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5">
                      {act.rationale}
                    </div>
                  </div>
                  <div className="text-xs font-mono font-medium text-teal-700 shrink-0">
                    {act.expectedImpact}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Interactive Space Utilization Matrix */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Hourly Space & Thermal Allocation Matrix (08:00–20:00)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Amber blocks indicate oversized rooms (&lt;38% seat fit). Click a session to check in or release no-shows.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-teal-600 inline-block" />
              Optimal Fit
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-500 inline-block" />
              Oversized Waste
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-red-600 inline-block" />
              Out of Service
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th
                  scope="col"
                  className="py-2.5 px-4 text-xs font-semibold text-slate-700 w-56 sticky left-0 bg-slate-50 z-10 border-r border-slate-200"
                >
                  Space / Capacity
                </th>
                {HOURS.map((hr) => (
                  <th
                    key={hr}
                    scope="col"
                    className="py-2.5 px-1.5 text-center text-xs font-mono font-medium text-slate-500 tabular-nums border-r border-slate-100 last:border-r-0"
                  >
                    {String(hr).padStart(2, "0")}:00
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {rooms.map((room) => {
                const isOffline = room.operationalStatus === "Out of Service";
                const roomBookings = activeBookings.filter(
                  (b) => b.roomId === room.id
                );

                return (
                  <tr
                    key={room.id}
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    <td className="py-2.5 px-4 sticky left-0 bg-white z-10 border-r border-slate-200">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900 font-mono">
                          {room.code}
                        </span>
                        <span className="text-xs font-mono tabular-nums text-slate-500">
                          {room.capacity} seats
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 truncate max-w-[195px]">
                        {room.building}
                      </div>
                      {isOffline && (
                        <div className="text-[11px] font-medium text-red-700 mt-0.5">
                          Out of Service
                        </div>
                      )}
                    </td>

                    {HOURS.map((hr) => {
                      const booking = roomBookings.find(
                        (b) => b.startHour <= hr && b.endHour > hr
                      );

                      if (isOffline && !booking) {
                        return (
                          <td
                            key={hr}
                            className="p-1 border-r border-slate-100 last:border-r-0 bg-red-50/60"
                          >
                            <div className="h-11 rounded-xs border border-red-200/80 flex items-center justify-center text-[10px] font-medium text-red-700">
                              Locked
                            </div>
                          </td>
                        );
                      }

                      if (!booking) {
                        return (
                          <td
                            key={hr}
                            className="p-1 border-r border-slate-100 last:border-r-0"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                onJumpToAllocator(hr, room.building)
                              }
                              title={`Allocate ${room.building} at ${hr}:00`}
                              className="w-full h-11 rounded-xs hover:bg-slate-100 transition-colors cursor-pointer"
                              aria-label={`Schedule ${room.code} at ${hr}:00`}
                            />
                          </td>
                        );
                      }

                      const ratio = booking.headcount / Math.max(1, room.capacity);
                      const isOversized = ratio < 0.38 && room.capacity >= 60;
                      const isFirstHour = booking.startHour === hr;
                      const isSelected = selectedBooking?.id === booking.id;

                      return (
                        <td
                          key={hr}
                          className="p-1 border-r border-slate-100 last:border-r-0"
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedBooking(booking)}
                            title={`${booking.title} (${booking.headcount}/${room.capacity})`}
                            className={`w-full h-11 px-1.5 rounded-xs text-left transition-colors cursor-pointer flex flex-col justify-center overflow-hidden ${
                              isSelected ? "ring-2 ring-slate-900" : ""
                            } ${
                              isOversized
                                ? "bg-amber-100 hover:bg-amber-200/80 text-amber-950 border border-amber-300"
                                : "bg-teal-50 hover:bg-teal-100 text-teal-950 border border-teal-200"
                            }`}
                          >
                            {isFirstHour ? (
                              <>
                                <span className="text-[11px] font-semibold truncate leading-tight">
                                  {booking.title.split(" ")[0]}
                                </span>
                                <span className="text-[10px] font-mono tabular-nums text-slate-600 leading-tight">
                                  {Math.round(ratio * 100)}%
                                </span>
                              </>
                            ) : (
                              <span className="text-[10px] font-mono text-slate-500 text-center">
                                ···
                              </span>
                            )}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Selected Booking Inspector Strip */}
        {selectedBooking && (
          <div className="border-t border-slate-200 bg-slate-50 px-5 py-3.5 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-slate-900">
                {selectedBooking.title}{" "}
                <span className="font-normal text-slate-500">
                  · {selectedBooking.department} · {selectedBooking.organizer}
                </span>
              </div>
              <div className="text-xs text-slate-600 font-mono tabular-nums">
                {String(selectedBooking.startHour).padStart(2, "0")}:00–
                {String(selectedBooking.endHour).padStart(2, "0")}:00 ·{" "}
                {selectedBooking.headcount} attendees · Status:{" "}
                <span className="font-semibold text-slate-900">
                  {selectedBooking.status}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selectedBooking.status !== "Checked In" && (
                <button
                  type="button"
                  onClick={() => {
                    onCheckInBooking(selectedBooking.id);
                    setSelectedBooking({
                      ...selectedBooking,
                      status: "Checked In",
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md cursor-pointer whitespace-nowrap"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Confirm Check-In</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onReleaseNoShow(selectedBooking.id);
                  setSelectedBooking(null);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-md cursor-pointer whitespace-nowrap"
              >
                <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Release No-Show & Reclaim HVAC</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                className="px-2.5 py-1.5 text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Hourly Headcount Load Bar Strip */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Hourly Campus Headcount Distribution
            </h3>
            <p className="text-xs text-slate-500">
              Active concurrent learners and active rooms per hourly block
            </p>
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-600">
            Peak:{" "}
            {Math.max(...metrics.hourlyOccupancyCounts.map((h) => h.headcount))}{" "}
            occupants
          </div>
        </div>

        <div className="grid grid-cols-12 gap-2 items-end h-28 pt-2">
          {metrics.hourlyOccupancyCounts.map((slot) => {
            const heightPct = Math.max(
              6,
              Math.round((slot.headcount / maxHourlyHeadcount) * 100)
            );
            return (
              <div
                key={slot.hour}
                className="flex flex-col items-center gap-1.5 h-full justify-end"
              >
                <div className="text-[10px] font-mono tabular-nums text-slate-500">
                  {slot.headcount}
                </div>
                <div className="w-full bg-slate-100 rounded-xs h-16 flex items-end overflow-hidden">
                  <div
                    className="w-full bg-teal-700/85 rounded-xs transition-all duration-200"
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <div className="text-[11px] font-mono tabular-nums text-slate-600">
                  {String(slot.hour).padStart(2, "0")}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
