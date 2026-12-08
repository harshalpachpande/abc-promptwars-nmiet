import { AlertTriangle, X } from "lucide-react";

export interface BriefingData {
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

interface AiBriefingPanelProps {
  scenarioLabel: string;
  briefing: BriefingData | null;
  error: string | null;
  onDismissError: () => void;
  onDismissBriefing: () => void;
}

export function AiBriefingPanel({
  scenarioLabel,
  briefing,
  error,
  onDismissError,
  onDismissBriefing,
}: AiBriefingPanelProps) {
  return (
    <>
      {error && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle
              className="w-4 h-4 text-red-700 mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <div className="text-xs text-red-900 space-y-1">
              <div className="font-semibold">AI Briefing Unavailable</div>
              <p>{error}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismissError}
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
                AI Operations Briefing · {scenarioLabel}
              </div>
              <h3 className="text-base font-semibold text-slate-900 mt-0.5">
                {briefing.headline}
              </h3>
            </div>
            <button
              type="button"
              onClick={onDismissBriefing}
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
                    <div className="text-xs text-slate-600 mt-0.5">{act.rationale}</div>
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
    </>
  );
}
