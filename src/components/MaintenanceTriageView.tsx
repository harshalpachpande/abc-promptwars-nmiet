import { FormEvent, useMemo, useState } from "react";
import { AlertTriangle, Check, Sparkles, Wrench, X } from "lucide-react";
import {
  Booking,
  CampusRoom,
  MaintenanceTicket,
  TicketStatus,
} from "../types/campus";
import { findRelocationForRoom } from "../lib/optimizer";
import { postJson } from "../lib/apiClient";

interface TriageApiPayload {
  triage: {
    severity: MaintenanceTicket["severity"];
    tradeTeam: MaintenanceTicket["tradeTeam"];
    slaHours: number;
    estimatedRepairMinutes: number;
    requiresRoomEvacuation: boolean;
    safetyAction: string;
    rootCauseHypothesis: string;
    summary: string;
  };
}

interface MaintenanceTriageViewProps {
  rooms: CampusRoom[];
  bookings: Booking[];
  tickets: MaintenanceTicket[];
  onAddTicket: (ticket: MaintenanceTicket, lockoutRoomId?: string) => void;
  onUpdateTicketStatus: (ticketId: string, status: TicketStatus) => void;
  onRelocateImpactedBookings: (
    fromRoomId: string,
    toRoomId: string,
    ticketId: string
  ) => void;
}

const QUICK_TEMPLATES = [
  {
    label: "Fume Hood Alarm",
    roomId: "room-tsa-204",
    role: "Lab Coordinator",
    text: "Fume hood sash alarm B-2 is beeping continuously and airflow gauge dropped below 80 fpm before the 2 PM organic synthesis lab.",
  },
  {
    label: "Projector Matrix Failure",
    roomId: "room-faw-101",
    role: "Faculty",
    text: "Main HDMI lectern switcher lost signal to both 4K auditorium projectors; audio works but screen remains blank.",
  },
  {
    label: "Electrical & Roof Leak",
    roomId: "room-neh-214",
    role: "Teaching Assistant",
    text: "Water dripping from ceiling HVAC conduit directly onto north oscilloscope workbench power strip; breaker tripped twice.",
  },
];

export function MaintenanceTriageView({
  rooms,
  bookings,
  tickets,
  onAddTicket,
  onUpdateTicketStatus,
  onRelocateImpactedBookings,
}: MaintenanceTriageViewProps) {
  const [selectedRoomId, setSelectedRoomId] = useState(rooms[6]?.id || rooms[0].id);
  const [reporterRole, setReporterRole] = useState("Faculty / Instructor");
  const [description, setDescription] = useState("");
  const [lockoutOnEvac, setLockoutOnEvac] = useState(true);
  const [statusFilter, setStatusFilter] = useState<"All" | TicketStatus>("All");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filteredTickets = useMemo(
    () =>
      tickets.filter((t) =>
        statusFilter === "All" ? true : t.status === statusFilter
      ),
    [tickets, statusFilter]
  );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const room = rooms.find((r) => r.id === selectedRoomId);
    if (!room || description.trim().length < 6) {
      setErrorMsg("Enter at least 6 characters describing the facility or lab issue.");
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    const { impactedBookings, recommendedRoom } = findRelocationForRoom(
      room.id,
      rooms,
      bookings
    );

    const nextBooking = impactedBookings[0];
    const nextSummary = nextBooking
      ? `${nextBooking.title} at ${String(nextBooking.startHour).padStart(2, "0")}:00 (${nextBooking.headcount} pax)`
      : undefined;

    try {
      const data = await postJson<TriageApiPayload>("/api/triage", {
        roomName: `${room.code} ${room.name}`,
        building: room.building,
        roomType: room.type,
        description: description.trim(),
        reporterRole,
        impactedSessionsCount: impactedBookings.length,
        nextSessionSummary: nextSummary,
      });

      const t = data.triage;
      const newTicket: MaintenanceTicket = {
        id: `tkt-${Math.floor(410 + Math.random() * 580)}`,
        roomId: room.id,
        summary: t.summary,
        description: description.trim(),
        reporterRole,
        severity: t.severity,
        tradeTeam: t.tradeTeam,
        slaHours: t.slaHours,
        estimatedRepairMinutes: t.estimatedRepairMinutes,
        requiresRoomEvacuation: t.requiresRoomEvacuation,
        safetyAction: t.safetyAction,
        rootCauseHypothesis: t.rootCauseHypothesis,
        status: "Open",
        createdAt: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        suggestedRelocationRoomId: recommendedRoom?.id,
        impactedBookingIds: impactedBookings.map((b) => b.id),
      };

      onAddTicket(
        newTicket,
        lockoutOnEvac && t.requiresRoomEvacuation ? room.id : undefined
      );
      setDescription("");
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Failed to run AI maintenance triage."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Incident Submission & AI Triage */}
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="border-b border-slate-200 pb-3">
          <h2 className="text-base font-semibold text-slate-900">
            Report Facility or Lab Incident
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Gemini classifies urgency, dispatches the right trade crew, and checks live room replacements for impacted classes.
          </p>
        </div>

        <div className="space-y-1.5">
          <div className="text-xs font-medium text-slate-600">
            Quick Incident Templates
          </div>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_TEMPLATES.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => {
                  setSelectedRoomId(tpl.roomId);
                  setReporterRole(tpl.role);
                  setDescription(tpl.text);
                  setErrorMsg(null);
                }}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer"
              >
                {tpl.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="triage-room"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Affected Campus Space
            </label>
            <select
              id="triage-room"
              value={selectedRoomId}
              onChange={(e) => setSelectedRoomId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-teal-700"
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.code} — {r.name} ({r.building})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="triage-role"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Reporter Role
            </label>
            <select
              id="triage-role"
              value={reporterRole}
              onChange={(e) => setReporterRole(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-teal-700"
            >
              <option value="Faculty / Instructor">Faculty / Instructor</option>
              <option value="Lab Coordinator">Lab Coordinator</option>
              <option value="Teaching Assistant">Teaching Assistant</option>
              <option value="Student Organization">Student Organization</option>
              <option value="Custodial / Facilities">Custodial / Facilities</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="triage-desc"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Observed Fault / Safety Description
            </label>
            <textarea
              id="triage-desc"
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe symptoms, equipment ID, odor/noise, or upcoming scheduled classes..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={lockoutOnEvac}
              onChange={(e) => setLockoutOnEvac(e.target.checked)}
              className="accent-teal-700"
            />
            <span>
              Automatically lock out room if AI triage flags evacuation required
            </span>
          </label>

          {errorMsg && (
            <div
              role="alert"
              className="bg-red-50 border border-red-200 rounded-md p-3 flex items-start justify-between gap-2 text-xs text-red-900"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                aria-label="Close error"
                className="text-red-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {submitting
                ? "Running AI Triage & Conflict Check..."
                : "Submit & Triage Incident"}
            </span>
          </button>
        </form>
      </div>

      {/* Right Maintenance Dispatch Queue */}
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

          <div
            role="group"
            aria-label="Filter tickets by status"
            className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200"
          >
            {(["All", "Open", "Dispatched", "Resolved"] as const).map((st) => (
              <button
                key={st}
                type="button"
                aria-pressed={statusFilter === st}
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === st
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {st}
              </button>
            ))}
          </div>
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
                      <div className="font-semibold text-slate-800">
                        Immediate Action
                      </div>
                      <div className="text-slate-600 mt-0.5">
                        {ticket.safetyAction}
                      </div>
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
                          upcoming{" "}
                          {impactedBookings.length === 1 ? "session" : "sessions"}{" "}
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
                          onClick={() =>
                            onUpdateTicketStatus(ticket.id, "Dispatched")
                          }
                          className="px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Dispatch Crew
                        </button>
                      )}

                      {ticket.status !== "Resolved" && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateTicketStatus(ticket.id, "Resolved")
                          }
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
    </div>
  );
}
