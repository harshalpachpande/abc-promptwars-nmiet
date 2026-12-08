import { Check, Wrench } from "lucide-react";
import { Booking, CampusRoom, MaintenanceTicket, TicketStatus } from "../../types/campus";
import { findRelocationForRoom } from "../../lib/optimizer";

interface TicketDispatchQueueProps {
  rooms: CampusRoom[];
  bookings: Booking[];
  filteredTickets: MaintenanceTicket[];
  statusFilter: "All" | TicketStatus;
  onStatusFilterChange: (status: "All" | TicketStatus) => void;
  onUpdateTicketStatus: (ticketId: string, status: TicketStatus) => void;
  onRelocateImpactedBookings: (
    fromRoomId: string,
    toRoomId: string,
    ticketId: string
  ) => void;
}

export function TicketDispatchQueue({
  rooms,
  bookings,
  filteredTickets,
  statusFilter,
  onStatusFilterChange,
  onUpdateTicketStatus,
  onRelocateImpactedBookings,
}: TicketDispatchQueueProps) {
  return (
    <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Maintenance Dispatch Queue ({filteredTickets.length})
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Prioritized work orders with automated relocation links for affected bookings
          </p>
        </div>

        <fieldset className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200 m-0">
          <legend className="sr-only">Filter tickets by status</legend>
          {(["All", "Open", "Dispatched", "Resolved"] as const).map((st) => (
            <button
              key={st}
              type="button"
              aria-pressed={statusFilter === st}
              onClick={() => onStatusFilterChange(st)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === st
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {st}
            </button>
          ))}
        </fieldset>
      </div>

      {filteredTickets.length === 0 ? (
        <div className="p-10 text-center space-y-2">
          <Wrench className="w-7 h-7 text-slate-400 mx-auto" aria-hidden="true" />
          <div className="text-sm font-semibold text-slate-900">
            No tickets in "{statusFilter}" view
          </div>
          <p className="text-xs text-slate-500">
            Submit a new incident report on the left or switch filter tabs.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-200">
          {filteredTickets.map((ticket) => {
            const room = rooms.find((r) => r.id === ticket.roomId);
            const { impactedBookings, recommendedRoom } = findRelocationForRoom(
              ticket.roomId,
              rooms,
              bookings
            );
            const targetRoom =
              rooms.find((r) => r.id === ticket.suggestedRelocationRoomId) ||
              recommendedRoom;

            const severityColor =
              ticket.severity === "Critical"
                ? "text-red-700"
                : ticket.severity === "High"
                  ? "text-amber-700"
                  : "text-slate-700";

            return (
              <div key={ticket.id} className="p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className={`font-semibold ${severityColor}`}>
                        {ticket.severity} Priority
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono font-semibold text-slate-900">
                        {room?.code ?? ticket.roomId}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{ticket.tradeTeam}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        SLA {ticket.slaHours}h
                      </span>
                    </div>
                    <h4 className="text-sm font-semibold text-slate-900 mt-1">
                      {ticket.summary}
                    </h4>
                  </div>

                  <span className="text-xs font-mono text-slate-600 shrink-0">
                    {ticket.status} · {ticket.createdAt}
                  </span>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  {ticket.description}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-md p-3 text-xs">
                  <div>
                    <div className="font-semibold text-slate-800">Immediate Action</div>
                    <div className="text-slate-600 mt-0.5">{ticket.safetyAction}</div>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-800">
                      Technical Hypothesis (~{ticket.estimatedRepairMinutes}m)
                    </div>
                    <div className="text-slate-600 mt-0.5">
                      {ticket.rootCauseHypothesis}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="text-xs text-slate-600">
                    {impactedBookings.length > 0 ? (
                      <span>
                        <strong className="text-slate-900">
                          {impactedBookings.length}
                        </strong>{" "}
                        upcoming {impactedBookings.length === 1 ? "session" : "sessions"}{" "}
                        in {room?.code}
                        {targetRoom
                          ? ` · Suggested relocation: ${targetRoom.code} (${targetRoom.capacity} seats)`
                          : ""}
                      </span>
                    ) : (
                      <span>No active bookings currently scheduled in {room?.code}</span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {ticket.status !== "Resolved" &&
                      impactedBookings.length > 0 &&
                      targetRoom && (
                        <button
                          type="button"
                          onClick={() =>
                            onRelocateImpactedBookings(
                              ticket.roomId,
                              targetRoom.id,
                              ticket.id
                            )
                          }
                          className="px-3 py-1.5 text-xs font-medium text-white bg-amber-700 hover:bg-amber-800 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Relocate to {targetRoom.code}
                        </button>
                      )}

                    {ticket.status === "Open" && (
                      <button
                        type="button"
                        onClick={() => onUpdateTicketStatus(ticket.id, "Dispatched")}
                        className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Dispatch Crew
                      </button>
                    )}

                    {ticket.status !== "Resolved" && (
                      <button
                        type="button"
                        onClick={() => onUpdateTicketStatus(ticket.id, "Resolved")}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Mark Resolved</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
