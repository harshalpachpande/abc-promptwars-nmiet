import { Suspense, lazy, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { Menu, RotateCcw } from "lucide-react";
import { computeCampusMetrics } from "./lib/optimizer";
import {
  Booking,
  BuildingName,
  CampusRoom,
  MaintenanceTicket,
  RoomStatus,
  ScenarioPreset,
  TicketStatus,
} from "./types/campus";
import {
  STORAGE_KEY,
  campusReducer,
  loadInitialCampusState,
} from "./state/campusReducer";
import { OverviewMatrixView } from "./components/OverviewMatrixView";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { NAV_ITEMS, SidebarNav, WorkspaceTab } from "./components/layout/SidebarNav";

const SmartAllocatorView = lazy(() =>
  import("./components/SmartAllocatorView").then((m) => ({
    default: m.SmartAllocatorView,
  }))
);
const EnergyConsolidatorView = lazy(() =>
  import("./components/EnergyConsolidatorView").then((m) => ({
    default: m.EnergyConsolidatorView,
  }))
);
const MaintenanceTriageView = lazy(() =>
  import("./components/MaintenanceTriageView").then((m) => ({
    default: m.MaintenanceTriageView,
  }))
);
const LedgerRegistryView = lazy(() =>
  import("./components/LedgerRegistryView").then((m) => ({
    default: m.LedgerRegistryView,
  }))
);

export default function App() {
  const [state, dispatch] = useReducer(campusReducer, undefined, loadInitialCampusState);
  const { scenario, rooms, bookings, tickets } = state;

  const [activeTab, setActiveTab] = useState<WorkspaceTab>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [allocatorStartHour, setAllocatorStartHour] = useState<number>(13);
  const [allocatorBuilding, setAllocatorBuilding] = useState<BuildingName | "Any">("Any");
  const [announcement, setAnnouncement] = useState("");
  const mobileMenuButtonRef = useRef<HTMLButtonElement | null>(null);
  const mobileCloseButtonRef = useRef<HTMLButtonElement | null>(null);
  const mobileDrawerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    mobileCloseButtonRef.current?.focus();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileMenuOpen(false);
        mobileMenuButtonRef.current?.focus();
        return;
      }
      if (e.key === "Tab" && mobileDrawerRef.current) {
        const focusable = Array.from(
          mobileDrawerRef.current.querySelectorAll<HTMLElement>(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
          )
        ).filter((el) => !el.hasAttribute("disabled"));
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  const metrics = useMemo(
    () => computeCampusMetrics(rooms, bookings, tickets),
    [rooms, bookings, tickets]
  );

  function handleScenarioChange(next: ScenarioPreset) {
    dispatch({ type: "SET_SCENARIO", scenario: next });
    setAnnouncement(`Switched scenario to ${next}.`);
  }

  function handleResetDemo() {
    dispatch({ type: "RESET_DEMO" });
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    setAnnouncement("Reset workspace to default sample data.");
  }

  function handleCreateBooking(newBooking: Omit<Booking, "id">) {
    dispatch({ type: "CREATE_BOOKING", booking: newBooking });
    setAnnouncement(`Booked ${newBooking.title}.`);
  }

  function handleCheckInBooking(bookingId: string) {
    dispatch({ type: "CHECK_IN_BOOKING", bookingId });
    setAnnouncement("Booking checked in.");
  }

  function handleReleaseNoShow(bookingId: string) {
    dispatch({ type: "RELEASE_NO_SHOW", bookingId });
    setAnnouncement("No-show booking released and HVAC capacity reclaimed.");
  }

  function handleDeleteBooking(bookingId: string) {
    dispatch({ type: "DELETE_BOOKING", bookingId });
    setAnnouncement("Booking removed.");
  }

  function handleReassignBooking(bookingId: string, newRoomId: string) {
    dispatch({ type: "REASSIGN_BOOKING", bookingId, newRoomId });
    setAnnouncement("Booking relocated to optimized room.");
  }

  function handleReassignBatch(moves: { bookingId: string; newRoomId: string }[]) {
    dispatch({ type: "REASSIGN_BATCH", moves });
    setAnnouncement(`Consolidated ${moves.length} bookings.`);
  }

  function handleUpdateRoomStatus(roomId: string, status: RoomStatus) {
    dispatch({ type: "UPDATE_ROOM_STATUS", roomId, status });
  }

  function handleAddRoom(newRoom: Omit<CampusRoom, "id">) {
    dispatch({ type: "ADD_ROOM", room: newRoom });
    setAnnouncement(`Registered new campus space ${newRoom.code}.`);
  }

  function handleAddTicket(ticket: MaintenanceTicket, lockoutRoomId?: string) {
    dispatch({ type: "ADD_TICKET", ticket, lockoutRoomId });
    setAnnouncement(`Created maintenance ticket ${ticket.id}.`);
  }

  function handleUpdateTicketStatus(ticketId: string, status: TicketStatus) {
    dispatch({ type: "UPDATE_TICKET_STATUS", ticketId, status });
  }

  function handleRelocateImpactedBookings(
    fromRoomId: string,
    toRoomId: string,
    ticketId: string
  ) {
    dispatch({ type: "RELOCATE_IMPACTED", fromRoomId, toRoomId, ticketId });
    setAnnouncement("Relocated impacted sessions to replacement room.");
  }

  const activeNavLabel =
    NAV_ITEMS.find((item) => item.id === activeTab)?.label ?? "Overview";

  return (
    <div className="min-h-screen bg-[#F4F6F8] text-slate-900 flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-teal-800 focus:text-white focus:text-xs focus:font-semibold focus:rounded-md"
      >
        Skip to main content
      </a>

      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>

      <SidebarNav
        activeTab={activeTab}
        openTicketsCount={metrics.openTicketsCount}
        mobileMenuOpen={mobileMenuOpen}
        mobileDrawerRef={mobileDrawerRef}
        mobileCloseButtonRef={mobileCloseButtonRef}
        onSelectTab={setActiveTab}
        onCloseMobile={() => {
          setMobileMenuOpen(false);
          mobileMenuButtonRef.current?.focus();
        }}
      />

      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              ref={mobileMenuButtonRef}
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-expanded={mobileMenuOpen}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 text-slate-600 hover:text-slate-900 rounded-md hover:bg-slate-100 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-slate-500 hidden sm:inline">North Quad Campus</span>
              <span className="text-slate-400 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-slate-900 truncate">{activeNavLabel}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Reset Demo Data</span>
              <span className="sm:hidden">Reset</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("allocator")}
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Allocate Space
            </button>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 p-4 sm:p-6 max-w-[1280px] w-full mx-auto focus:outline-none"
        >
          <ErrorBoundary onResetWorkspace={handleResetDemo}>
            <Suspense
              fallback={
                <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-3">
                  <div className="h-4 w-48 bg-slate-200 rounded" />
                  <div className="h-10 w-full bg-slate-100 rounded" />
                  <div className="h-10 w-full bg-slate-100 rounded" />
                </div>
              }
            >
              {activeTab === "overview" && (
                <OverviewMatrixView
                  rooms={rooms}
                  bookings={bookings}
                  tickets={tickets}
                  metrics={metrics}
                  scenario={scenario}
                  onScenarioChange={handleScenarioChange}
                  onCheckInBooking={handleCheckInBooking}
                  onReleaseNoShow={handleReleaseNoShow}
                  onJumpToAllocator={(hour, building) => {
                    setAllocatorStartHour(hour);
                    setAllocatorBuilding((building as BuildingName) || "Any");
                    setActiveTab("allocator");
                  }}
                  onNavigateTab={(tab) => setActiveTab(tab)}
                />
              )}

              {activeTab === "allocator" && (
                <SmartAllocatorView
                  rooms={rooms}
                  bookings={bookings}
                  initialStartHour={allocatorStartHour}
                  initialBuilding={allocatorBuilding}
                  onCreateBooking={handleCreateBooking}
                />
              )}

              {activeTab === "consolidator" && (
                <EnergyConsolidatorView
                  rooms={rooms}
                  bookings={bookings}
                  onReassignBooking={handleReassignBooking}
                  onReassignBatch={handleReassignBatch}
                />
              )}

              {activeTab === "maintenance" && (
                <MaintenanceTriageView
                  rooms={rooms}
                  bookings={bookings}
                  tickets={tickets}
                  onAddTicket={handleAddTicket}
                  onUpdateTicketStatus={handleUpdateTicketStatus}
                  onRelocateImpactedBookings={handleRelocateImpactedBookings}
                />
              )}

              {activeTab === "ledger" && (
                <LedgerRegistryView
                  rooms={rooms}
                  bookings={bookings}
                  onCheckInBooking={handleCheckInBooking}
                  onReleaseNoShow={handleReleaseNoShow}
                  onDeleteBooking={handleDeleteBooking}
                  onUpdateRoomStatus={handleUpdateRoomStatus}
                  onAddRoom={handleAddRoom}
                />
              )}
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
