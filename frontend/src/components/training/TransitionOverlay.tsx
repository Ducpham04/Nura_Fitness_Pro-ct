import { Check, Flame, Timer } from 'lucide-react';
import { formatClock } from './trainingUtils';

export interface WorkoutTransition {
  type: 'next' | 'final';
  nextName?: string;
}

interface TransitionOverlayProps {
  transition: WorkoutTransition;
  /** Tổng thời gian (giây) đã tập trong buổi. */
  totalTime: number;
  totalCalories: number;
}

/** Overlay chuyển bài nhẹ giữa các bài trong buổi. */
export default function TransitionOverlay({ transition, totalTime, totalCalories }: TransitionOverlayProps) {
  return (
    <div className="fixed inset-0 z-[55] flex items-center justify-center bg-slate-900/45 backdrop-blur-sm animate-fade-in">
      <div className="mx-4 w-full max-w-xs rounded-3xl border border-teal-100 bg-white p-6 text-center shadow-2xl dark:border-teal-400/20 dark:bg-[#121821]">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-teal-50 text-teal-700">
          <Check className="h-7 w-7 stroke-[3]" />
        </div>
        <h3 className="font-grotesk text-lg font-bold text-slate-950">Hoàn thành bài tập!</h3>
        <p className="mt-1 text-sm text-slate-600">
          {transition.type === 'next' ? `Chuyển sang: ${transition.nextName}` : 'Đang tổng kết buổi tập…'}
        </p>
        <div className="mt-4 flex items-center justify-center gap-4 text-sm font-bold">
          <span className="inline-flex items-center gap-1 text-teal-700"><Timer className="h-4 w-4" />{formatClock(totalTime)}</span>
          <span className="inline-flex items-center gap-1 text-orange-600"><Flame className="h-4 w-4" />{totalCalories} kcal</span>
        </div>
      </div>
    </div>
  );
}
