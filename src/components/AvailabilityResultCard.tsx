import { CheckCircle2, XCircle, Sparkles, Loader2 } from "lucide-react";
import type { AvailabilityResult } from "@/lib/availability";

interface AvailabilityResultCardProps {
  result: AvailabilityResult;
  roomLabel: string;
  startTime: string;
  endTime: string;
  explanation: string | null;
  explanationLoading: boolean;
  explanationIsFallback: boolean;
  onExplain: () => void;
}

export default function AvailabilityResultCard({
  result,
  explanation,
  explanationLoading,
  explanationIsFallback,
  onExplain,
}: AvailabilityResultCardProps) {
  const isAvailable = result.status === "available";

  return (
    <div
      className={`relative rounded-2xl overflow-hidden border shadow-lg shadow-slate-200/50 ${
        isAvailable
          ? "bg-gradient-to-br from-emerald-50 via-emerald-50/70 to-white border-emerald-200"
          : "bg-gradient-to-br from-rose-50 via-rose-50/70 to-white border-rose-200"
      }`}
    >
      <div
        className={`h-1.5 w-full ${
          isAvailable
            ? "bg-gradient-to-r from-emerald-400 via-emerald-500 to-emerald-400"
            : "bg-gradient-to-r from-rose-400 via-rose-500 to-rose-400"
        }`}
      />
      <div className="flex items-start gap-5 p-5 sm:p-6">
        <div className="relative shrink-0">
          <div
            className={`flex items-center justify-center w-16 h-16 rounded-full ring-4 ${
              isAvailable
                ? "bg-emerald-500 ring-emerald-100"
                : "bg-rose-500 ring-rose-100"
            }`}
          >
            {isAvailable ? (
              <CheckCircle2 size={34} className="text-white" strokeWidth={2.5} />
            ) : (
              <XCircle size={34} className="text-white" strokeWidth={2.5} />
            )}
          </div>
        </div>
        <div className="min-w-0 flex-1 pt-1">
          <h3
            className={`font-extrabold text-2xl sm:text-3xl leading-tight tracking-tight ${
              isAvailable ? "text-emerald-900" : "text-rose-900"
            }`}
          >
            {result.status === "available" ? "Available" : result.status === "invalid" ? "Invalid time" : "Unavailable"}
          </h3>
          <p
            className={`text-sm font-medium mt-0.5 ${
              isAvailable ? "text-emerald-600" : "text-rose-600"
            }`}
          >
            {isAvailable ? "Room available" : result.status === "invalid" ? "Check the times" : "Room unavailable"}
          </p>
          <div
            className={`mt-3 pt-3 border-t ${
              isAvailable ? "border-emerald-200/60" : "border-rose-200/60"
            }`}
          >
            <p
              className={`text-sm leading-relaxed ${
                isAvailable ? "text-emerald-800/90" : "text-rose-800/90"
              }`}
            >
              {result.message}
            </p>
          </div>

          {/* Explain availability */}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onExplain}
              disabled={explanationLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold px-3 py-2 hover:border-slate-400 hover:bg-slate-50 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-150"
            >
              {explanationLoading ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Sparkles size={14} />
              )}
              Explain availability
            </button>
          </div>

          {/* Generated explanation — clearly separate from confirmed status */}
          {(explanation || explanationLoading) && (
            <div className="mt-3 rounded-xl border border-dashed border-slate-300 bg-white/70 px-4 py-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Generated explanation (not a confirmed booking status)
              </p>
              {explanationLoading ? (
                <p className="mt-1 text-sm text-slate-400">Generating…</p>
              ) : (
                <p
                  className={`mt-1 text-sm leading-relaxed ${
                    explanationIsFallback ? "text-slate-500 italic" : "text-slate-700"
                  }`}
                >
                  {explanation}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
