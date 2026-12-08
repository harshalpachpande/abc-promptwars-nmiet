import { Check, Zap } from "lucide-react";
import { Booking, CampusRoom } from "../../types/campus";

const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];

interface HourlyMatrixTableProps {
  rooms: CampusRoom[];
  activeBookings: Booking[];
  selectedBooking: Booking | null;
  onSelectBooking: (booking: Booking | null) => void;
  onCheckInBooking: (bookingId: string) => void;
  onReleaseNoShow: (bookingId: string) => void;
  onJumpToAllocator: (startHour: number, building?: string) => void;
}

export function HourlyMatrixTable({
  rooms,
  activeBookings,
  selectedBooking,
  onSelectBooking,
  onCheckInBooking,
  onReleaseNoShow,
  onJumpToAllocator,
}: HourlyMatrixTableProps) {
  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Hourly Space & Thermal Allocation Matrix (08:00–20:00)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Amber blocks indicate oversized rooms (&lt;38% seat fit). Click a session to
            check in or release no-shows.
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
              const roomBookings = activeBookings.filter((b) => b.roomId === room.id);

              return (
                <tr key={room.id} className="hover:bg-slate-50/70 transition-colors">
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
                            onClick={() => onJumpToAllocator(hr, room.building)}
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
                          onClick={() => onSelectBooking(booking)}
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
                  onSelectBooking({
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
                onSelectBooking(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-md cursor-pointer whitespace-nowrap"
            >
              <Zap className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Release No-Show & Reclaim HVAC</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectBooking(null)}
              className="px-2.5 py-1.5 text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
