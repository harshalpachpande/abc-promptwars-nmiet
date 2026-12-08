import { ArrowRight } from "lucide-react";
import { CampusMetrics } from "../../types/campus";

interface KpiMetricsStripProps {
  metrics: CampusMetrics;
  totalRoomsCount: number;
  onNavigateTab: (tab: "consolidator" | "maintenance") => void;
}

export function KpiMetricsStrip({
  metrics,
  totalRoomsCount,
  onNavigateTab,
}: KpiMetricsStripProps) {
  return (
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
              metrics.seatUtilizationPct >= 65 ? "text-emerald-700" : "text-amber-700"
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
        <div className="text-xs font-medium text-slate-500">Recoverable HVAC Energy</div>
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
          ${metrics.recoverableUsd.toFixed(2)}/day · {metrics.totalSessionEnergyKwh} kWh
          scheduled load
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="text-xs font-medium text-slate-500">Active Campus Sessions</div>
        <div className="mt-2 flex items-baseline justify-between">
          <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {metrics.activeBookingsCount}
          </span>
          <span className="text-xs font-medium text-slate-600">
            {metrics.operationalRoomsCount}/{totalRoomsCount} Spaces Ready
          </span>
        </div>
        <div className="mt-2 text-xs text-slate-500">
          Click any empty matrix cell to run Smart Allocator
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="text-xs font-medium text-slate-500">Open Maintenance Queue</div>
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
  );
}
