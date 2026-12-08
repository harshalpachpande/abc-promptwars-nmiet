import { Booking, CampusRoom } from "../../types/campus";

interface BookingsScheduleTableProps {
  bookings: Booking[];
  rooms: CampusRoom[];
  onCheckInBooking: (bookingId: string) => void;
  onReleaseNoShow: (bookingId: string) => void;
  onDeleteBooking: (bookingId: string) => void;
}

export function BookingsScheduleTable({
  bookings,
  rooms,
  onCheckInBooking,
  onReleaseNoShow,
  onDeleteBooking,
}: BookingsScheduleTableProps) {
  return (
    <table className="w-full min-w-[820px] border-collapse text-left">
      <thead>
        <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
          <th scope="col" className="py-2.5 px-4">
            Session
          </th>
          <th scope="col" className="py-2.5 px-4">
            Room
          </th>
          <th scope="col" className="py-2.5 px-4">
            Window
          </th>
          <th scope="col" className="py-2.5 px-4 text-right">
            Headcount
          </th>
          <th scope="col" className="py-2.5 px-4 text-right">
            Seat Fit
          </th>
          <th scope="col" className="py-2.5 px-4">
            Status
          </th>
          <th scope="col" className="py-2.5 px-4 text-right">
            Actions
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-200 text-xs">
        {bookings.length === 0 ? (
          <tr>
            <td colSpan={7} className="py-10 text-center text-slate-500">
              No bookings match the current filter.
            </td>
          </tr>
        ) : (
          bookings.map((b) => {
            const room = rooms.find((r) => r.id === b.roomId);
            const fitPct = room ? Math.round((b.headcount / room.capacity) * 100) : 0;
            return (
              <tr key={b.id} className="hover:bg-slate-50/80 transition-colors">
                <td className="py-2.5 px-4">
                  <div className="font-semibold text-slate-900">{b.title}</div>
                  <div className="text-slate-500">
                    {b.department} · {b.organizer}
                  </div>
                </td>
                <td className="py-2.5 px-4">
                  <div className="font-mono font-semibold text-slate-900">
                    {room?.code ?? "N/A"}
                  </div>
                  <div className="text-slate-500">{room?.building}</div>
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
  );
}
