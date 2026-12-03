import { Sparkles, X } from 'lucide-react';

interface AdaptationBannerProps {
  weekNumber: number;
  adaptationNote: string;
  onDismiss: () => void;
}

/** Banner nổi sau khi AI thích ứng tuần tới hoặc sau check-in. */
export default function AdaptationBanner({ weekNumber, adaptationNote, onDismiss }: AdaptationBannerProps) {
  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[70] w-full max-w-md px-4 animate-fade-in">
      <div className="rounded-2xl border border-teal-200 bg-white/95 backdrop-blur-md p-4 shadow-xl">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center shrink-0 mt-0.5">
            <Sparkles className="w-4 h-4 text-teal-600" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-teal-600 text-xs font-bold uppercase tracking-wider mb-1.5">
              AI đã phân tích & điều chỉnh tuần {weekNumber + 1}
            </p>
            <p className="text-slate-600 text-sm leading-relaxed">{adaptationNote}</p>
            <p className="text-slate-400 text-[10px] mt-2">
              Cuộn xuống lịch tập tháng để xem lịch tập mới.
            </p>
          </div>
          <button onClick={onDismiss} className="text-slate-500 hover:text-slate-900 transition-colors shrink-0 mt-0.5">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
