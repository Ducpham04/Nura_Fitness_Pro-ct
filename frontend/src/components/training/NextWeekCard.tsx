import { CalendarDays, Loader2, RefreshCw, Sparkles } from 'lucide-react';

interface NextWeekCardProps {
  weekNumber: number;
  reachedPlanEnd: boolean;
  adaptingNextWeek: boolean;
  generatingNextWeek: boolean;
  autoRegulateNextWeek: () => void;
  generateNextWeek: () => void;
}

/** Thẻ sinh lịch tuần tiếp theo: AI thích ứng hoặc sinh theo lịch gốc. */
export default function NextWeekCard({ weekNumber, reachedPlanEnd, adaptingNextWeek, generatingNextWeek, autoRegulateNextWeek, generateNextWeek }: NextWeekCardProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <div className="flex items-center gap-2 mb-3">
        <div className="w-8 h-8 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center">
          <CalendarDays className="w-4 h-4 text-slate-600" />
        </div>
        <div>
          <p className="font-grotesk font-bold text-slate-900 text-sm leading-none">
            {reachedPlanEnd ? 'Bạn đã đi hết lịch hiện có 🎉' : `Sinh lịch tập tuần ${weekNumber + 1}`}
          </p>
        <p className="text-slate-700 text-[11px] mt-0.5">
          {reachedPlanEnd ? 'Sinh tuần tiếp theo để tiếp tục hành trình · 5 credit AI' : 'Mỗi lần sinh tốn 5 credit AI'}
        </p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {/* AI thích ứng — phân tích tuần trước, điều chỉnh cường độ */}
        <button
          onClick={autoRegulateNextWeek}
          disabled={adaptingNextWeek || generatingNextWeek}
          className="relative flex flex-col items-start gap-1.5 rounded-xl border border-[#0f766e] bg-[#0f766e] p-3 text-left text-white shadow-sm transition-colors hover:bg-[#115e59] disabled:cursor-not-allowed disabled:opacity-50 dark:border-lime/25 dark:bg-[linear-gradient(135deg,#162015_0%,#121821_56%,#0f2a28_100%)] dark:text-slate-50 dark:shadow-[0_16px_38px_-28px_rgba(204,255,0,0.55)] dark:hover:border-lime/40"
        >
          <span className="absolute right-2 top-2 rounded-full bg-white/20 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white dark:bg-lime dark:text-[#050505]">Khuyên dùng</span>
          <div className="flex items-center gap-1.5 text-xs font-bold text-white dark:text-lime">
            {adaptingNextWeek
              ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />Đang phân tích...</>
              : <><Sparkles className="w-3.5 h-3.5" />AI thích ứng</>}
          </div>
          <p className="text-teal-50 text-[10px] leading-relaxed dark:text-slate-300">
            AI xem xét RPE, độ mệt và số set đã làm tuần trước để điều chỉnh cường độ phù hợp.
          </p>
        </button>
        {/* Sinh theo template — không dùng AI, nhanh hơn */}
        <button
          onClick={generateNextWeek}
          disabled={generatingNextWeek || adaptingNextWeek}
          className="flex flex-col items-start gap-1.5 rounded-xl border border-slate-200 bg-white p-3 text-left hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          <div className="flex items-center gap-1.5 text-slate-700 text-xs font-bold">
            {generatingNextWeek
              ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />Đang tạo...</>
              : <><RefreshCw className="w-3.5 h-3.5" />Sinh theo lịch</>}
          </div>
          <p className="text-slate-700 text-[10px] leading-relaxed">
            Tạo lịch tuần tiếp theo theo chương trình gốc, không thay đổi cường độ.
          </p>
        </button>
      </div>
    </div>
  );
}
