import { useMemo, useState } from "react";
import { Sparkles } from "lucide-react";
import {
  Booking,
  CampusMetrics,
  CampusRoom,
  MaintenanceTicket,
  ScenarioPreset,
} from "../types/campus";
import { findConsolidationOpportunities } from "../lib/optimizer";
import { postJson } from "../lib/apiClient";
import { KpiMetricsStrip } from "./overview/KpiMetricsStrip";
import { AiBriefingPanel, BriefingData } from "./overview/AiBriefingPanel";
import { HourlyMatrixTable } from "./overview/HourlyMatrixTable";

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

  const activeBookings = useMemo(
    () => bookings.filter((b) => b.status !== "No-Show Released"),
    [bookings]
  );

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
        err instanceof Error ? err.message : "Unable to generate AI operations briefing."
      );
    } finally {
      setBriefingLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between bg-white border border-slate-200 rounded-lg px-5 py-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-slate-900">
            Campus Operations Telemetry
          </h2>
          <p className="text-xs text-slate-500">
            Switch academic load presets or inspect live room allocation and HVAC waste
            across 4 buildings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <fieldset className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200 m-0">
            <legend className="sr-only">Academic load scenario</legend>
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
          </fieldset>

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

      <KpiMetricsStrip
        metrics={metrics}
        totalRoomsCount={rooms.length}
        onNavigateTab={onNavigateTab}
      />

      <AiBriefingPanel
        scenarioLabel={SCENARIO_LABELS[scenario]}
        briefing={briefing}
        error={briefingError}
        onDismissError={() => setBriefingError(null)}
        onDismissBriefing={() => setBriefing(null)}
      />

      <HourlyMatrixTable
        rooms={rooms}
        activeBookings={activeBookings}
        selectedBooking={selectedBooking}
        onSelectBooking={setSelectedBooking}
        onCheckInBooking={onCheckInBooking}
        onReleaseNoShow={onReleaseNoShow}
        onJumpToAllocator={onJumpToAllocator}
      />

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
            Peak: {Math.max(...metrics.hourlyOccupancyCounts.map((h) => h.headcount))}{" "}
            occupants
          </div>
        </div>

        <figure className="grid grid-cols-12 gap-2 items-end h-28 pt-2 m-0">
          <figcaption className="sr-only">
            Hourly campus headcount distribution bar chart from 08:00 to 19:00
          </figcaption>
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
        </figure>
      </div>
    </div>
  );
}
