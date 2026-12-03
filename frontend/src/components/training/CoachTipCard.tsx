import { Activity } from 'lucide-react';
import { translateMuscle } from './trainingUtils';

interface CoachTipCardProps {
  /** Mô tả động tác; rỗng → dùng câu nhắc mặc định. */
  description?: string;
  muscles: string[];
  recommendedWeight?: string;
}

/** Thẻ "Viway Coach" — mô tả động tác + nhóm cơ trong màn đang tập. */
export default function CoachTipCard({ description, muscles, recommendedWeight }: CoachTipCardProps) {
  return (
    <section className="mt-4 rounded-[20px] border border-teal-100 bg-[linear-gradient(135deg,#ecfdf5,#ffffff_58%,#fff7ed)] p-4 shadow-sm dark:border-teal-400/20 dark:bg-[linear-gradient(135deg,#0f2a28,#121821_58%,#1f1a12)]">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-white text-teal-700 shadow-sm dark:bg-[#0d1118] dark:text-teal-300">
          <Activity className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-grotesk text-sm font-bold text-slate-950">Viway Coach</p>
          <p className="mt-2 text-sm leading-relaxed text-slate-700">
            {description || 'Giữ nhịp ổn định, kiểm soát biên độ và ưu tiên kỹ thuật sạch trong từng lần lặp.'}
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {muscles.slice(0, 4).map(m => (
              <span key={m} className="rounded-full bg-white px-2 py-1 text-[10px] font-semibold text-teal-800 ring-1 ring-teal-100 dark:bg-[#0d1118] dark:text-teal-200 dark:ring-teal-400/20">
                {translateMuscle(m)}
              </span>
            ))}
            {recommendedWeight && (
              <span className="rounded-full bg-orange-50 px-2 py-1 text-[10px] font-semibold text-orange-700 ring-1 ring-orange-100">
                {recommendedWeight}
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
