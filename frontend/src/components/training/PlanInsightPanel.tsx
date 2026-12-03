import { Check, Lightbulb, ShieldAlert, X } from 'lucide-react';

interface PlanInsightPanelProps {
  planInsight: { rationale: string; disclaimer: string; notes: string[] };
  onDismiss: () => void;
}

/** Kiến thức buổi tập ("Vì sao kế hoạch này") + cảnh báo sức khỏe sau khi tạo plan. */
export default function PlanInsightPanel({ planInsight, onDismiss }: PlanInsightPanelProps) {
  return (
    <div className="space-y-3">
      {planInsight.disclaimer && (
        <div className="rounded-2xl border border-orange-200 bg-orange-50 p-4 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-orange-500 shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-orange-600 font-semibold text-sm">Lưu ý sức khỏe</p>
            <p className="text-slate-600 text-xs mt-1 leading-relaxed">{planInsight.disclaimer}</p>
          </div>
          <button onClick={onDismiss} className="text-slate-500 hover:text-slate-900 shrink-0"><X className="w-4 h-4" /></button>
        </div>
      )}
      {(planInsight.rationale || planInsight.notes.length > 0) && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-start justify-between gap-3 mb-2">
            <div className="flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-orange-500" />
              <span className="font-grotesk font-bold uppercase text-slate-900 text-sm tracking-wide">Vì sao kế hoạch này</span>
            </div>
            <button onClick={onDismiss} className="text-slate-500 hover:text-slate-900 shrink-0"><X className="w-4 h-4" /></button>
          </div>
          {planInsight.rationale && <p className="text-slate-600 text-xs leading-relaxed mb-2">{planInsight.rationale}</p>}
          {planInsight.notes.length > 0 && (
            <ul className="space-y-1.5">
              {planInsight.notes.slice(0, 6).map((n, i) => (
                <li key={i} className="flex items-start gap-2 text-slate-600 text-xs">
                  <Check className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                  <span>{n}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
