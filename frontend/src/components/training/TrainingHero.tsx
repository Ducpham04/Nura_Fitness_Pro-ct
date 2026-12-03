import { Dumbbell, Play, RotateCcw, Sparkles } from 'lucide-react';
import { AiUsageBadge } from '../AiUsageBadge';
import type { AiUsageInfo } from '../../services/aiUsageService';
import { displayPlanName, formatDuration, handleExerciseImgError, type TrainingExercise } from './trainingUtils';

interface TrainingHeroProps {
  planName: string | undefined;
  hasPlan: boolean;
  weekNumber: number;
  totalWeeks: number;
  canShowAiUsage: boolean;
  usage: AiUsageInfo | null;
  onUpgradeClick: () => void;
  onRegeneratePlan: () => void;
  onReload: () => void;
  selectedDay: number;
  selectedDayIsRest: boolean;
  focusExercise: TrainingExercise | null;
  focusMuscle: string;
  readinessSummary: string;
  topPlanMuscles: [string, number][];
  hasSchedule: boolean;
  nextExercise: TrainingExercise | null;
  guidePrimaryLabel: string;
  guidePrimaryAction: () => void;
  planCompletion: number;
  remainingExercises: number;
  totalCalories: number;
}

/** Hero "Báo cáo luyện tập": bài tiếp theo + nút hành động chính + số liệu nhanh của plan. */
export default function TrainingHero({ planName, hasPlan, weekNumber, totalWeeks, canShowAiUsage, usage, onUpgradeClick, onRegeneratePlan, onReload, selectedDay, selectedDayIsRest, focusExercise, focusMuscle, readinessSummary, topPlanMuscles, hasSchedule, nextExercise, guidePrimaryLabel, guidePrimaryAction, planCompletion, remainingExercises, totalCalories }: TrainingHeroProps) {
  return (
    <div className="overflow-hidden rounded-[18px] border border-teal-100 bg-[linear-gradient(135deg,#ffffff_0%,#f5fffb_52%,#fff7ed_100%)] dark:border-teal-400/20 dark:bg-[linear-gradient(135deg,#111827_0%,#0f1f24_52%,#17140f_100%)]">
      <div className="flex items-center justify-between gap-3 border-b border-teal-100/80 px-5 py-4">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-teal-700">Báo cáo luyện tập</p>
          <h2 className="mt-1 truncate font-grotesk text-xl font-bold text-slate-950">
            {planName ? displayPlanName(planName) : 'Kế hoạch tập cá nhân'}
          </h2>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {canShowAiUsage && (
            <AiUsageBadge usage={usage} actionCost={5} onUpgradeClick={onUpgradeClick} />
          )}
          {hasPlan && (
            <button
              onClick={() => {
                if (window.confirm('Tạo lại kế hoạch sẽ thay thế kế hoạch tập hiện tại bằng kế hoạch AI mới. Tiến độ của kế hoạch cũ sẽ không còn hiển thị. Bạn chắc chắn?')) {
                  onRegeneratePlan();
                }
              }}
              title="Tạo lại kế hoạch bằng AI"
              className="flex h-9 items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50 px-3 text-xs font-bold text-teal-800 transition-colors hover:border-teal-300 hover:bg-teal-100"
            >
              <Sparkles className="h-3.5 w-3.5" /> Tạo lại
            </button>
          )}
          <button
            onClick={onReload}
            title="Tải lại lịch tập"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-teal-800 transition-colors hover:border-teal-200 hover:bg-teal-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="grid gap-0 lg:grid-cols-[minmax(0,1.15fr)_minmax(280px,0.85fr)]">
        <div className="p-5 sm:p-6">
          <p className="mb-2 text-xs font-bold text-slate-700">
            {selectedDayIsRest ? 'Ngày phục hồi' : focusExercise?.done ? 'Bài đã hoàn thành' : 'Bài tiếp theo'}
          </p>
          <div className="flex items-start gap-4">
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
              {focusExercise?.imageUrl ? (
                <img src={focusExercise.imageUrl} alt="" className="h-full w-full object-cover" onError={handleExerciseImgError} />
              ) : (
                <div className="flex h-full w-full items-center justify-center">
                  <Dumbbell className="h-6 w-6 text-slate-600" />
                </div>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="font-grotesk text-2xl font-bold leading-tight text-slate-950 sm:text-3xl">
                {focusExercise?.name || 'Tạo lịch tập hôm nay'}
              </h3>
              <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-800">{readinessSummary}</span>
                {focusExercise && <span className="rounded-full bg-teal-50 px-2.5 py-1 text-teal-800 ring-1 ring-teal-200">{focusExercise.sets}</span>}
                {focusExercise?.restTime && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-800">Nghỉ {formatDuration(focusExercise.restTime)}</span>}
                {focusMuscle && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-800">{focusMuscle}</span>}
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm text-slate-700">
              <span className="font-bold text-slate-950">Đang tập:</span>{' '}
              {topPlanMuscles.length ? topPlanMuscles.map(([name]) => name).slice(0, 3).join(' · ') : 'Toàn thân'}
            </div>
            <button
              type="button"
              onClick={guidePrimaryAction}
              disabled={hasPlan && hasSchedule && !nextExercise}
              className="flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 text-sm font-bold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {hasSchedule && nextExercise?.done ? <RotateCcw className="h-4 w-4" /> : <Play className="h-4 w-4" fill="currentColor" />}
              {guidePrimaryLabel}
            </button>
          </div>
        </div>

        <div className="border-t border-teal-100/80 bg-white/70 p-5 dark:border-teal-400/15 dark:bg-[#0f141c] lg:border-l lg:border-t-0">
          <div className="mb-3 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
            <div className="relative h-28">
              {focusExercise?.imageUrl ? (
                <img src={focusExercise.imageUrl} alt="" className="h-full w-full object-cover" onError={handleExerciseImgError} />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-[linear-gradient(135deg,#ccfbf1,#fff7ed)] dark:bg-[linear-gradient(135deg,#0f2a28,#1f1a12)]">
                  <Dumbbell className="h-10 w-10 text-teal-700" />
                </div>
              )}
              <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(15,118,110,0.82)_0%,rgba(15,118,110,0.45)_60%,rgba(15,118,110,0.12)_100%)]" />
              <div className="absolute left-3 top-3 rounded-full bg-white px-3 py-1 text-[11px] font-bold text-slate-900 shadow-sm">
                {selectedDayIsRest ? 'Recovery' : `Ngày ${selectedDay}`}
              </div>
              <div className="absolute bottom-3 left-3 max-w-[72%]">
                <p className="font-grotesk text-lg font-bold leading-tight text-white drop-shadow-sm">
                  {selectedDayIsRest ? 'Giữ nhịp phục hồi' : 'Sẵn sàng cho buổi tập'}
                </p>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2">
            {[
              { label: 'Tuần', value: `${weekNumber}/${totalWeeks}` },
              { label: 'Tiến độ', value: `${planCompletion}%` },
              { label: 'Còn lại', value: `${remainingExercises} bài` },
              { label: 'Kcal hôm nay', value: `${totalCalories}` },
            ].map(({ label, value }) => (
              <div key={label} className="rounded-xl border border-slate-200 bg-white px-3 py-2">
                <p className="text-[11px] font-semibold text-slate-700">{label}</p>
                <p className="mt-1 font-grotesk text-lg font-bold text-slate-950">{value}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
