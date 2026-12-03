import { Activity, Check, ChevronRight, Dumbbell, Flame, Loader2, Timer, X } from 'lucide-react';
import { healthScoreLabel } from '../../lib/healthScore';
import { displayPlanName, formatClock, handleExerciseImgError } from './trainingUtils';

export interface SessionTotals {
  time: number;
  calories: number;
  reps: number;
  /** Tổng số giây giữ tư thế (bài time-based) — tách riêng khỏi reps. */
  holdSeconds: number;
  exercises: number;
}

interface SessionReportProps {
  planName?: string;
  imageUrl?: string;
  sessionTotals: SessionTotals;
  /** Tổng số bài trong ngày tập đang chạy. */
  dayExerciseCount: number;
  reportScore: number;
  /** Chuỗi duy trì SAU buổi này. */
  reportStreak: number;
  /** Buổi này có nối thêm 1 ngày vào chuỗi không (hôm nay chưa có hoạt động trước đó). */
  streakGained: boolean;
  saving: boolean;
  onClose: () => void;
  onCheckIn: () => void;
}

/** Màn tổng kết sau khi hoàn thành buổi tập (overlay toàn màn). */
export default function SessionReport({
  planName, imageUrl, sessionTotals, dayExerciseCount, reportScore, reportStreak, streakGained, saving, onClose, onCheckIn,
}: SessionReportProps) {
  return (
    <div className="fixed inset-0 z-[80] overflow-y-auto bg-[#f7faf8] animate-fade-in dark:bg-[#080b10]">
      <div className="mx-auto flex min-h-full w-full max-w-[430px] lg:max-w-3xl flex-col px-4 pb-6 pt-4">
        <div className="mb-4 flex items-center justify-between">
          <button
            onClick={onClose}
            disabled={saving}
            className="flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-700 shadow-sm dark:border-white/10 dark:bg-[#121821] dark:text-slate-100"
            title="Lưu và đóng báo cáo"
          >
            {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : <X className="h-5 w-5" />}
          </button>
          <div className="text-center">
            <h2 className="font-grotesk text-lg font-bold text-slate-950">Hoàn thành buổi tập</h2>
            <p className="mt-0.5 text-xs font-medium text-slate-600">{planName ? displayPlanName(planName) : 'Kế hoạch tập cá nhân'}</p>
          </div>
          <div className="h-11 w-11" />
        </div>

        <div className="relative overflow-hidden rounded-[22px] border border-teal-100 bg-white dark:border-teal-400/20 dark:bg-[#121821]">
          <div className="relative h-64 overflow-hidden bg-slate-100 dark:bg-[#0d1118]">
            {imageUrl ? (
              <img src={imageUrl} alt="" className="h-full w-full object-cover" onError={handleExerciseImgError} />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-[linear-gradient(135deg,#ccfbf1,#fff7ed)] dark:bg-[linear-gradient(135deg,#0f2a28,#1f1a12)]">
                <Dumbbell className="h-16 w-16 text-teal-700" />
              </div>
            )}
            <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.08)_0%,rgba(255,255,255,0.22)_44%,rgba(255,255,255,0.96)_100%)] dark:bg-[linear-gradient(180deg,rgba(2,6,23,0.05)_0%,rgba(2,6,23,0.16)_44%,rgba(2,6,23,0.94)_100%)]" />
            {Array.from({ length: 16 }).map((_, index) => (
              <span
                key={index}
                className={`absolute h-2 w-2 rounded-[2px] ${index % 3 === 0 ? 'bg-orange-400' : index % 3 === 1 ? 'bg-teal-500' : 'bg-slate-300'}`}
                style={{
                  left: `${8 + (index * 17) % 82}%`,
                  top: `${14 + (index * 23) % 46}%`,
                  transform: `rotate(${index * 21}deg)`,
                }}
              />
            ))}
          </div>

          <div className="relative -mt-16 px-4 pb-4">
            <div className="rounded-[20px] border border-white/70 bg-white/82 p-4 shadow-[0_18px_40px_rgba(15,23,42,0.12)] backdrop-blur-md dark:border-white/10 dark:bg-[#121821]/90">
              <div className="flex items-center gap-3">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-700 shadow-sm">
                  <Check className="h-7 w-7 stroke-[3]" />
                </div>
                <div>
                  <h3 className="font-grotesk text-xl font-bold leading-tight text-slate-950">Bạn đã hoàn thành buổi tập!</h3>
                  <p className="mt-1 text-sm text-slate-600">Tổng kết {sessionTotals.exercises} bài trong buổi hôm nay.</p>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-4 divide-x divide-slate-100 rounded-2xl border border-slate-100 bg-white dark:divide-white/10 dark:border-white/10 dark:bg-[#0d1118]">
                {[
                  { Icon: Timer, label: 'Thời gian', value: formatClock(sessionTotals.time), sub: 'phút', tone: 'text-teal-700' },
                  { Icon: Flame, label: 'Calories', value: sessionTotals.calories, sub: 'kcal', tone: 'text-orange-600' },
                  { Icon: Dumbbell, label: 'Bài tập', value: `${sessionTotals.exercises}/${dayExerciseCount}`, sub: 'bài', tone: 'text-teal-700' },
                  { Icon: Activity, label: 'Tổng rep', value: sessionTotals.reps, sub: sessionTotals.holdSeconds > 0 ? `lần · giữ ${sessionTotals.holdSeconds}s` : 'lần', tone: 'text-blue-600' },
                ].map(({ Icon, label, value, sub, tone }) => (
                  <div key={label} className="px-2 py-3 text-center">
                    <Icon className={`mx-auto mb-1 h-4 w-4 ${tone}`} />
                    <p className="text-[10px] font-medium text-slate-600">{label}</p>
                    <p className={`mt-1 font-grotesk text-lg font-bold ${tone}`}>{value}</p>
                    <p className="text-[10px] text-slate-600">{sub}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <section className="mt-4 rounded-[20px] border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#121821]">
          <h3 className="font-grotesk text-base font-bold text-slate-950">Báo cáo tuần đã cập nhật</h3>
          <div className="mt-3 grid grid-cols-2 divide-x divide-slate-100 rounded-2xl border border-slate-100 dark:divide-white/10 dark:border-white/10">
            <div className="p-4">
              <p className="text-xs font-semibold text-slate-700">Điểm sức khỏe</p>
              <div className="mt-3 flex items-center gap-3">
                <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-teal-50">
                  <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 80 80">
                    <circle cx="40" cy="40" r="34" fill="none" stroke="#d1fae5" strokeWidth="8" />
                    <circle cx="40" cy="40" r="34" fill="none" stroke="#0f766e" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${2 * Math.PI * 34}`} strokeDashoffset={`${2 * Math.PI * 34 * (1 - reportScore / 100)}`} />
                  </svg>
                  <span className="font-grotesk text-2xl font-bold text-slate-950">{reportScore}</span>
                </div>
                <div className="min-w-0">
                  <p className="font-grotesk text-lg font-bold text-teal-700">{healthScoreLabel(reportScore)}</p>
                  <p className="mt-1 text-xs text-slate-600">theo tập luyện &amp; dinh dưỡng tuần này</p>
                </div>
              </div>
            </div>
            <div className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-slate-700">Chuỗi duy trì</p>
                  <p className="mt-2 font-grotesk text-2xl font-bold text-slate-950">{reportStreak} ngày</p>
                  {streakGained && <p className="text-xs font-semibold text-teal-700">+1 ngày</p>}
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
                  <Flame className="h-5 w-5" />
                </div>
              </div>
              <div className="mt-4 flex gap-1">
                {Array.from({ length: 14 }).map((_, index) => (
                  <div key={index} className={`h-2 flex-1 rounded-full ${index < Math.min(14, reportStreak || 1) ? 'bg-teal-600' : 'bg-slate-200'}`} />
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="mt-4">
          <p className="mb-2 text-sm font-bold text-slate-900">Bạn nhận được</p>
          <div className="grid grid-cols-3 gap-2">
            {[
              // Chỉ số THẬT của buổi. Trước đây có "+25 điểm" gán cứng — buổi tập thường không cộng
              // điểm ví (điểm chỉ có khi hoàn thành thử thách) → hứa sai với người dùng.
              { Icon: Flame, value: `${reportStreak}`, label: 'ngày duy trì', tone: 'text-orange-600 bg-orange-50 border-orange-100' },
              { Icon: Flame, value: `+${sessionTotals.calories}`, label: 'kcal', tone: 'text-orange-600 bg-orange-50 border-orange-100' },
              { Icon: Dumbbell, value: `${sessionTotals.exercises}`, label: 'bài hoàn thành', tone: 'text-teal-700 bg-teal-50 border-teal-100' },
            ].map(({ Icon, value, label, tone }) => (
              <div key={label} className={`rounded-2xl border p-3 text-center ${tone}`}>
                <Icon className="mx-auto mb-1 h-5 w-5" />
                <p className="font-grotesk text-lg font-bold">{value}</p>
                <p className="text-xs font-medium text-slate-700">{label}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="mt-auto space-y-3 pt-5">
          <button
            onClick={onCheckIn}
            disabled={saving}
            className="flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-teal-700 px-5 py-4 font-grotesk text-base font-bold text-white transition hover:bg-teal-800 disabled:opacity-60"
          >
            Lưu & đánh giá phục hồi
            <ChevronRight className="h-5 w-5" />
          </button>
          <button
            onClick={onClose}
            disabled={saving}
            className="min-h-12 w-full rounded-2xl border border-teal-600 bg-white px-5 py-3 font-grotesk text-sm font-bold text-teal-700 transition hover:bg-teal-50 disabled:opacity-60"
          >
            {saving ? 'Đang lưu...' : 'Bỏ qua đánh giá & lưu buổi'}
          </button>
        </div>
      </div>
    </div>
  );
}
