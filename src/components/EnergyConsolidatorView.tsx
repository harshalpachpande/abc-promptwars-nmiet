import { useMemo } from "react";
import { ArrowRight, CheckCircle2, Leaf } from "lucide-react";
import { Booking, CampusRoom } from "../types/campus";
import { findConsolidationOpportunities } from "../lib/optimizer";

interface EnergyConsolidatorViewProps {
  rooms: CampusRoom[];
  bookings: Booking[];
  onReassignBooking: (bookingId: string, newRoomId: string) => void;
  onReassignBatch: (moves: { bookingId: string; newRoomId: string }[]) => void;
}

export function EnergyConsolidatorView({
  rooms,
  bookings,
  onReassignBooking,
  onReassignBatch,
}: EnergyConsolidatorViewProps) {
  const opportunities = useMemo(
    () => findConsolidationOpportunities(rooms, bookings),
    [rooms, bookings]
  );
  const totalKwh = opportunities.reduce((sum, o) => sum + o.kwhSaved, 0);
  const totalUsd = opportunities.reduce((sum, o) => sum + o.usdSaved, 0);
  const estimatedCo2Kg = Number((totalKwh * 0.39).toFixed(1));

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-slate-900">
            HVAC & Space Consolidation Optimizer
          </h2>
          <p className="text-xs text-slate-500">
            Detects oversized lecture hall assignments and isolated building wing
            bookings, proposing conflict-free relocations to already-conditioned zones.
          </p>
        </div>

        {opportunities.length > 0 && (
          <button
            type="button"
            onClick={() =>
              onReassignBatch(
                opportunities.map((o) => ({
                  bookingId: o.booking.id,
                  newRoomId: o.recommendedRoom.id,
                }))
              )
            }
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Leaf className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Consolidate All ({totalKwh.toFixed(1)} kWh)</span>
          </button>
        )}
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">Optimization Proposals</div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {opportunities.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Safe equipment & ADA-verified swaps
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">
            Daily Energy Recoverable
          </div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-teal-700">
            {totalKwh.toFixed(1)} kWh
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            ~{estimatedCo2Kg} kg CO2e avoided/day
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-medium text-slate-500">
            Projected Utility Savings
          </div>
          <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            ${totalUsd.toFixed(2)}
            <span className="text-xs font-normal text-slate-500">/day</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            ~${(totalUsd * 180).toFixed(0)} per academic semester
          </div>
        </div>
      </div>

      {/* Consolidation List */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900">
            Recommended Reassignments
          </h3>
        </div>

        {opportunities.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <CheckCircle2
              className="w-8 h-8 text-emerald-700 mx-auto"
              aria-hidden="true"
            />
            <div className="text-sm font-semibold text-slate-900">
              Campus schedule is thermally consolidated
            </div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              All active classes and student sessions are matched to appropriately sized
              rooms with minimal idle HVAC overhead.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {opportunities.map((opp) => (
              <div
                key={opp.booking.id}
                className="p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="text-sm font-semibold text-slate-900">
                      {opp.booking.title}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {String(opp.booking.startHour).padStart(2, "0")}:00–
                      {String(opp.booking.endHour).padStart(2, "0")}:00
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {opp.booking.headcount} attendees
                    </span>
                  </div>

                  <p className="text-xs text-slate-600">{opp.reason}</p>

                  <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                    <div className="text-slate-700">
                      <span className="font-mono font-semibold text-amber-800">
                        {opp.currentRoom.code}
                      </span>{" "}
                      ({opp.currentRoom.capacity} seats ·{" "}
                      <span className="font-mono tabular-nums">
                        {opp.currentSeatFitPct}% fit
                      </span>
                      )
                    </div>
                    <ArrowRight
                      className="w-3.5 h-3.5 text-slate-400 shrink-0"
                      aria-hidden="true"
                    />
                    <div className="text-slate-900">
                      <span className="font-mono font-semibold text-teal-700">
                        {opp.recommendedRoom.code}
                      </span>{" "}
                      ({opp.recommendedRoom.capacity} seats ·{" "}
                      <span className="font-mono tabular-nums font-semibold">
                        {opp.newSeatFitPct}% fit
                      </span>
                      )
                    </div>
                  </div>
                </div>

                <div className="flex sm:flex-row lg:flex-col items-center lg:items-end justify-between gap-3 shrink-0">
                  <div className="text-left lg:text-right">
                    <div className="text-sm font-semibold font-mono tabular-nums text-teal-700">
                      -{opp.kwhSaved.toFixed(1)} kWh
                    </div>
                    <div className="text-xs font-mono tabular-nums text-slate-500">
                      Saves ${opp.usdSaved.toFixed(2)}/session
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onReassignBooking(opp.booking.id, opp.recommendedRoom.id)
                    }
                    className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Apply Relocation
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
