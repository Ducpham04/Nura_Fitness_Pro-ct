import { Activity, Dumbbell, Flame, Target } from 'lucide-react';
import type { TrainingExercise } from './trainingUtils';

interface PlanStatsSectionProps {
  scheduleExercises: TrainingExercise[];
  visibleExercises: TrainingExercise[];
  mainPlanMuscle: string;
  monthCompletedDays: number;
  monthWorkoutDays: number;
  planCompletion: number;
  remainingExercises: number;
  remainingPlanPercent: number;
  topPlanMuscles: [string, number][];
  totalCalories: number;
  totalTargetReps: number;
  totalTargetSets: number;
  trainingAdherence: number;
}

/** Báo cáo tập luyện: chỉ số tổng của plan, phân bổ nhóm cơ, tiến độ còn lại. */
export default function PlanStatsSection({ scheduleExercises, visibleExercises, mainPlanMuscle, monthCompletedDays, monthWorkoutDays, planCompletion, remainingExercises, remainingPlanPercent, topPlanMuscles, totalCalories, totalTargetReps, totalTargetSets, trainingAdherence }: PlanStatsSectionProps) {
  return (
    <section className="rounded-[18px] border border-slate-200 bg-white p-5 shadow-[0_12px_30px_rgba(15,23,42,0.06)]">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-teal-700">Báo cáo tập luyện</p>
          <h3 className="mt-1 font-grotesk text-xl font-bold text-slate-950">Theo dõi kế hoạch và mục tiêu cải thiện</h3>
        </div>
        <div className="rounded-xl border border-teal-100 bg-teal-50 px-4 py-2 text-teal-950">
          <p className="text-[11px] font-semibold text-teal-700">Trọng tâm hiện tại</p>
          <p className="font-grotesk text-sm font-bold">{mainPlanMuscle}</p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            Icon: Activity,
            label: 'Tuân thủ tháng',
            value: `${trainingAdherence}%`,
            sub: `${monthCompletedDays}/${monthWorkoutDays || 0} ngày tập hoàn tất`,
            tone: 'text-teal-700 bg-teal-50 border-teal-100',
          },
          {
            Icon: Dumbbell,
            label: 'Khối lượng kế hoạch',
            value: `${totalTargetSets} set`,
            sub: `~${totalTargetReps} reps mục tiêu`,
            tone: 'text-slate-900 bg-slate-50 border-slate-200',
          },
          {
            Icon: Target,
            label: 'Mục tiêu còn lại',
            value: `${remainingPlanPercent}%`,
            sub: `${remainingExercises} bài chưa hoàn tất`,
            tone: 'text-blue-700 bg-blue-50 border-blue-100',
          },
          {
            Icon: Flame,
            label: 'Kcal buổi chọn',
            value: `${totalCalories}`,
            sub: `${visibleExercises.length} bài trong ngày`,
            tone: 'text-orange-700 bg-orange-50 border-orange-100',
          },
        ].map(({ Icon, label, value, sub, tone }) => (
          <div key={label} className={`rounded-2xl border p-4 ${tone}`}>
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.08em] opacity-75">{label}</p>
                <p className="mt-2 font-grotesk text-2xl font-bold leading-none">{value}</p>
              </div>
              <Icon className="h-5 w-5 shrink-0" />
            </div>
            <p className="text-xs font-semibold leading-relaxed text-slate-700">{sub}</p>
          </div>
        ))}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="mb-3 flex items-center justify-between text-xs">
            <span className="font-bold text-slate-950">Phân bổ nhóm cơ trong kế hoạch</span>
            <span className="font-bold text-teal-800">{topPlanMuscles.length} nhóm chính</span>
          </div>
          <div className="space-y-3">
            {topPlanMuscles.length > 0 ? topPlanMuscles.map(([muscle, count]) => {
              const pct = scheduleExercises.length ? Math.round((count / scheduleExercises.length) * 100) : 0;
              return (
                <div key={muscle}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900">{muscle}</span>
                    <span className="font-bold text-teal-800">{pct}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-white">
                    <div className="h-full rounded-full bg-teal-700" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            }) : (
              <p className="text-sm text-slate-700">Chưa đủ dữ liệu nhóm cơ để phân tích.</p>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-teal-100 bg-[linear-gradient(135deg,#f0fdfa,#ffffff_62%,#fff7ed)] p-4 text-slate-950 dark:border-teal-400/20 dark:bg-[linear-gradient(135deg,#0f2a28,#111827_62%,#1f1a12)] dark:text-slate-50">
          <p className="text-xs font-bold text-teal-700">Mục tiêu hoàn thành kế hoạch</p>
          <div className="mt-3 flex items-end justify-between gap-3">
            <span className="font-grotesk text-4xl font-bold">{planCompletion}%</span>
            <span className="pb-1 text-xs font-semibold text-slate-700">mục tiêu 100%</span>
          </div>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-teal-100">
            <div className="h-full rounded-full bg-teal-700" style={{ width: `${planCompletion}%` }} />
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-700">
            Cần thêm {remainingPlanPercent}% tiến độ để hoàn tất kế hoạch hiện tại.
          </p>
        </div>
      </div>
    </section>
  );
}
