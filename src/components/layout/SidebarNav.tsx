import { RefObject, useState } from "react";
import {
  Building2,
  CalendarClock,
  LayoutGrid,
  Leaf,
  SlidersHorizontal,
  Wrench,
  X,
} from "lucide-react";

export type WorkspaceTab =
  "overview" | "allocator" | "consolidator" | "maintenance" | "ledger";

export const NAV_ITEMS: {
  id: WorkspaceTab;
  label: string;
  icon: typeof LayoutGrid;
}[] = [
  { id: "overview", label: "Overview & Matrix", icon: LayoutGrid },
  { id: "allocator", label: "Smart Allocator", icon: SlidersHorizontal },
  { id: "consolidator", label: "Energy Consolidator", icon: Leaf },
  { id: "maintenance", label: "Maintenance Triage", icon: Wrench },
  { id: "ledger", label: "Rooms & Ledger", icon: CalendarClock },
];

interface SidebarNavProps {
  activeTab: WorkspaceTab;
  openTicketsCount: number;
  mobileMenuOpen: boolean;
  mobileDrawerRef: RefObject<HTMLDivElement | null>;
  mobileCloseButtonRef: RefObject<HTMLButtonElement | null>;
  onSelectTab: (tab: WorkspaceTab) => void;
  onCloseMobile: () => void;
}

export function SidebarNav({
  activeTab,
  openTicketsCount,
  mobileMenuOpen,
  mobileDrawerRef,
  mobileCloseButtonRef,
  onSelectTab,
  onCloseMobile,
}: SidebarNavProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);

  return (
    <>
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="h-16 px-6 flex items-center gap-2.5 border-b border-slate-200">
          <Building2 className="w-5 h-5 text-teal-700 shrink-0" aria-hidden="true" />
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            QuadLedger
          </span>
        </div>

        <nav
          aria-label="Primary Workspace Navigation"
          className="flex-1 px-3 py-5 space-y-1"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 text-sm rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? "bg-teal-50 text-teal-900 font-semibold"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? "text-teal-700" : "text-slate-400"
                    }`}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </span>
                {item.id === "maintenance" && openTicketsCount > 0 && (
                  <span className="text-xs font-mono tabular-nums text-slate-600">
                    {openTicketsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 flex items-center gap-3">
          {!avatarFailed ? (
            <img
              src="/src/assets/images/avatar_coordinator_1796706105846.jpg"
              alt="Dr. Claire Holloway, Campus Operations Director"
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
            />
          ) : (
            <div className="w-9 h-9 rounded-full bg-slate-200 text-slate-700 text-xs font-semibold flex items-center justify-center shrink-0">
              CH
            </div>
          )}
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 truncate">
              Dr. Claire Holloway
            </div>
            <div className="text-[11px] text-slate-500 truncate">Campus Operations</div>
          </div>
        </div>
      </aside>

      {mobileMenuOpen && (
        <dialog
          open
          aria-modal="true"
          aria-label="Mobile workspace navigation"
          className="fixed inset-0 z-50 lg:hidden flex w-full h-full max-w-none max-h-none m-0 p-0 bg-transparent border-0"
        >
          <button
            type="button"
            tabIndex={-1}
            aria-label="Close navigation backdrop"
            onClick={onCloseMobile}
            className="fixed inset-0 bg-slate-900/40 cursor-default"
          />
          <div
            ref={mobileDrawerRef}
            className="relative w-64 max-w-full bg-white h-full border-r border-slate-200 flex flex-col z-10"
          >
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
              <span className="text-base font-bold text-slate-900">QuadLedger</span>
              <button
                ref={mobileCloseButtonRef}
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="p-1.5 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav aria-label="Mobile navigation links" className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={active ? "page" : undefined}
                    onClick={() => {
                      onSelectTab(item.id);
                      onCloseMobile();
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm rounded-md cursor-pointer ${
                      active
                        ? "bg-teal-50 text-teal-900 font-semibold"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </dialog>
      )}
    </>
  );
}
