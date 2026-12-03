import { CalendarDays, Check, Moon } from 'lucide-react';
import type { TrainingExercise } from './trainingUtils';

/** Một ô ngày trong lịch tháng (null = ô trống đầu tháng). */
export interface MonthCell {
  date: Date;
  /** Ngày thứ mấy của plan; null nếu ngày nằm ngoài plan. */
  dayNumber: number | null;
  dayExercises: TrainingExercise[];
  dayDone: number;
  isToday: boolean;
  isSelected: boolean;
}

interface MonthCalendarProps {
  selectedMonthLabel: string;
  monthWorkoutDays: number;
  monthCompletedDays: number;
  trainingAdherence: number;
  monthCells: (MonthCell | null)[];
  jumpToDay: (day: number) => void;
}

/** Lịch tập tháng: lưới 7 cột, mỗi ô là 1 ngày với trạng thái nghỉ / xong / tiến độ. */
export default function MonthCalendar({ selectedMonthLabel, monthWorkoutDays, monthCompletedDays, trainingAdherence, monthCells, jumpToDay }: MonthCalendarProps) {
  return (
    <div className="rounded-[18px] border border-slate-200 bg-white p-4 shadow-[0_12px_30px_rgba(15,23,42,0.06)] sm:p-5">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-teal-700 text-white">
            <CalendarDays className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="font-grotesk text-base font-bold leading-none text-slate-950">Lịch tập tháng</p>
            <p className="mt-1 truncate text-xs font-semibold text-slate-600">
              {selectedMonthLabel} · {monthWorkoutDays} ngày tập · {monthCompletedDays} ngày xong
            </p>
          </div>
        </div>
        <div className="shrink-0 rounded-xl bg-teal-50 px-3 py-2 text-right ring-1 ring-teal-100">
          <p className="font-grotesk text-xl font-bold leading-none text-teal-800">{trainingAdherence}%</p>
          <p className="mt-1 text-[11px] font-semibold text-slate-700">tuân thủ</p>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-bold text-slate-500">
        {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(day => (
          <div key={day} className="py-1">{day}</div>
        ))}
      </div>

      <div className="mt-1.5 grid grid-cols-7 gap-1.5 sm:gap-2">
        {monthCells.map((cell, index) => {
          if (!cell) {
            return <div key={`empty-${index}`} className="min-h-14 rounded-xl border border-transparent" />;
          }

          const isPlanDay = cell.dayNumber != null;
          const isRest = cell.dayExercises.length === 0;
          const allDone = !isRest && cell.dayDone === cell.dayExercises.length;
          const disabled = !isPlanDay;
          const dateNumber = cell.date.getDate();

          return (
            <button
              key={cell.date.toISOString()}
              type="button"
              onClick={() => cell.dayNumber && jumpToDay(cell.dayNumber)}
              disabled={disabled}
              className={`relative flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border px-1 py-2 text-center transition ${
                cell.isSelected
                  ? 'border-teal-300 bg-teal-50 text-teal-950 shadow-[0_8px_18px_rgba(13,148,136,0.12)]'
                  : cell.isToday
                    ? 'border-orange-200 bg-orange-50 text-orange-900'
                    : disabled
                      ? 'border-slate-100 bg-slate-50 text-slate-300'
                      : isRest
                        ? 'border-dashed border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100'
                        : 'border-slate-200 bg-white text-slate-900 hover:border-teal-200 hover:bg-white'
              } disabled:cursor-default`}
            >
              {cell.isToday && (
                <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-orange-500" />
              )}
              <span className="font-grotesk text-sm font-bold leading-none">{dateNumber}</span>
              <span className="flex h-4 items-center justify-center text-[10px] font-bold leading-none">
                {!isPlanDay ? (
                  ''
                ) : isRest ? (
                  <Moon className="h-3 w-3" />
                ) : allDone ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  `${cell.dayDone}/${cell.dayExercises.length}`
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
