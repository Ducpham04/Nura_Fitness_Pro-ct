import { Activity, Flame } from 'lucide-react';
import type { BodyMetricPoint } from '../../services/userService';
import { formatShortDate, sparklinePoints } from './trainingUtils';

interface BodyReportSectionProps {
  recentWeights: BodyMetricPoint[];
  currentWeight: number | undefined;
  weightDelta: number | null;
  weightPoints: string;
  nutritionSeries: { date: string; label: string; calories: number }[];
  caloriePoints: string;
  calorieAverage: number;
  caloriesConsumedToday: number;
  caloriesGoalToday: number;
  caloriesBurnedToday: number;
  burnTargetToday: number;
  burnDelta: number;
  burnPct: number;
}

/** Báo cáo thể trạng: biểu đồ cân nặng + kcal 7 ngày, cân bằng nạp/đốt hôm nay. */
export default function BodyReportSection({ recentWeights, currentWeight, weightDelta, weightPoints, nutritionSeries, caloriePoints, calorieAverage, caloriesConsumedToday, caloriesGoalToday, caloriesBurnedToday, burnTargetToday, burnDelta, burnPct }: BodyReportSectionProps) {
  return (
    <section className="rounded-[18px] border border-slate-200 bg-white p-5">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-teal-700">Báo cáo thể trạng</p>
          <h3 className="mt-1 font-grotesk text-lg font-bold text-slate-950">Cân nặng và kcal hằng ngày</h3>
        </div>
        <div className="rounded-xl bg-slate-100 px-3 py-2 text-right">
          <p className="text-[11px] font-semibold text-slate-700">Cân nặng hiện tại</p>
          <p className="font-grotesk text-xl font-bold text-slate-950">
            {currentWeight != null ? `${currentWeight.toFixed(1)} kg` : '--'}
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-slate-950">Xu hướng cân nặng</p>
                <p className="mt-0.5 text-xs text-slate-700">
                  {weightDelta == null
                    ? 'Cần ít nhất 2 lần đo để thấy xu hướng'
                    : `${weightDelta > 0 ? '+' : ''}${weightDelta} kg so với mốc đầu`}
                </p>
              </div>
              <Activity className="h-5 w-5 text-teal-700" />
            </div>

            <div className="h-28 rounded-xl bg-white p-3">
              {recentWeights.length >= 2 ? (
                <svg viewBox="0 0 260 88" className="h-full w-full" role="img" aria-label="Biểu đồ cân nặng">
                  <polyline
                    points={weightPoints}
                    fill="none"
                    stroke="#0f766e"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {recentWeights.map((point, index) => {
                    const coords = sparklinePoints(recentWeights.map(item => Number(item.weightKg || 0))).split(' ')[index]?.split(',') || ['0', '0'];
                    return <circle key={`${point.recordedAt}-${index}`} cx={coords[0]} cy={coords[1]} r="3.5" fill="#0f766e" />;
                  })}
                </svg>
              ) : (
                <div className="flex h-full items-center justify-center text-center text-xs font-semibold text-slate-600">
                  Chưa đủ dữ liệu cân nặng
                </div>
              )}
            </div>

            <div className="mt-3 flex justify-between text-[11px] font-semibold text-slate-700">
              <span>{formatShortDate(recentWeights[0]?.recordedAt)}</span>
              <span>{formatShortDate(recentWeights[recentWeights.length - 1]?.recordedAt)}</span>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-slate-950">Kcal tiêu thụ 7 ngày</p>
                <p className="mt-0.5 text-xs text-slate-700">
                  Trung bình {calorieAverage.toLocaleString('vi-VN')} kcal/ngày
                </p>
              </div>
              <Flame className="h-5 w-5 text-orange-600" />
            </div>

            <div className="h-28 rounded-xl bg-white p-3">
              {nutritionSeries.some(point => point.calories > 0) ? (
                <svg viewBox="0 0 260 88" className="h-full w-full" role="img" aria-label="Biểu đồ kcal tiêu thụ">
                  <polyline
                    points={caloriePoints}
                    fill="none"
                    stroke="#ea580c"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {nutritionSeries.map((point, index) => {
                    const coords = caloriePoints.split(' ')[index]?.split(',') || ['0', '0'];
                    return <circle key={point.date} cx={coords[0]} cy={coords[1]} r="3.5" fill="#ea580c" />;
                  })}
                </svg>
              ) : (
                <div className="flex h-full items-center justify-center text-center text-xs font-semibold text-slate-600">
                  Chưa có log kcal dinh dưỡng
                </div>
              )}
            </div>

            <div className="mt-3 flex justify-between text-[11px] font-semibold text-slate-700">
              <span>{nutritionSeries[0]?.label}</span>
              <span>{nutritionSeries[nutritionSeries.length - 1]?.label}</span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-orange-100 bg-[linear-gradient(135deg,#fff7ed_0%,#ffffff_54%,#ecfdf5_100%)] p-4 dark:border-orange-400/20 dark:bg-[linear-gradient(135deg,#271b10_0%,#111827_54%,#0f2a28_100%)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-orange-700">Hôm nay</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-orange-100 bg-white/72 px-3 py-2">
              <p className="text-[11px] font-semibold text-slate-700">Kcal nạp</p>
              <p className="mt-1 font-grotesk text-xl font-bold text-slate-950">{caloriesConsumedToday.toLocaleString('vi-VN')}</p>
            </div>
            <div className="rounded-xl border border-teal-100 bg-white/72 px-3 py-2">
              <p className="text-[11px] font-semibold text-slate-700">Kcal đốt</p>
              <p className="mt-1 font-grotesk text-xl font-bold text-slate-950">
                {caloriesBurnedToday.toLocaleString('vi-VN')}
                {burnTargetToday > 0 && (
                  <span className="ml-1 text-xs font-semibold text-slate-500">/ {burnTargetToday.toLocaleString('vi-VN')}</span>
                )}
              </p>
            </div>
          </div>

          {/* Chênh lệch kcal đốt: mục tiêu buổi tập vs thực tế đã đốt */}
          {burnTargetToday > 0 && (
            <div className="mt-4">
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">Kcal đốt vs mục tiêu</span>
                <span className="font-bold text-slate-950">{burnPct}%</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-teal-100">
                <div className="h-full rounded-full bg-teal-500" style={{ width: `${burnPct}%` }} />
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-700">
                {burnDelta >= 0
                  ? burnDelta === 0
                    ? `Đã đạt mục tiêu đốt ${burnTargetToday.toLocaleString('vi-VN')} kcal hôm nay. 🎯`
                    : `Vượt mục tiêu ${burnDelta.toLocaleString('vi-VN')} kcal. 🔥`
                  : `Còn thiếu ${Math.abs(burnDelta).toLocaleString('vi-VN')} kcal so với mục tiêu ${burnTargetToday.toLocaleString('vi-VN')} kcal.`}
              </p>
            </div>
          )}

          <div className="mt-4">
            <div className="mb-1 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-700">So với mục tiêu kcal</span>
              <span className="font-bold text-slate-950">
                {caloriesGoalToday > 0 ? `${Math.min(100, Math.round((caloriesConsumedToday / caloriesGoalToday) * 100))}%` : '--'}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-orange-100">
              <div
                className="h-full rounded-full bg-orange-400"
                style={{ width: `${caloriesGoalToday > 0 ? Math.min(100, Math.round((caloriesConsumedToday / caloriesGoalToday) * 100)) : 0}%` }}
              />
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-700">
              {caloriesGoalToday > 0
                ? `Mục tiêu ngày: ${caloriesGoalToday.toLocaleString('vi-VN')} kcal.`
                : 'Chưa có mục tiêu kcal ngày từ hồ sơ dinh dưỡng.'}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
