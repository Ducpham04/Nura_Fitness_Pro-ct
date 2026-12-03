import type { Dispatch, SetStateAction } from 'react';

interface RepInputCardProps {
  /** Số hiệp đã xong (0-based → hiển thị Set n+1). */
  currentSet: number;
  /** Mục tiêu: số rep, hoặc số GIÂY với bài giữ tư thế. */
  targetReps: number;
  isHold: boolean;
  isHolding: boolean;
  holdCountdown: number;
  isResting: boolean;
  currentRepInput: number;
  setCurrentRepInput: Dispatch<SetStateAction<number>>;
  onStopHoldEarly: () => void;
  onStartHold: () => void;
}

/** Ô nhập số rep (hoặc đồng hồ giữ tư thế) cho hiệp hiện tại. */
export default function RepInputCard({
  currentSet, targetReps, isHold, isHolding, holdCountdown, isResting,
  currentRepInput, setCurrentRepInput, onStopHoldEarly, onStartHold,
}: RepInputCardProps) {
  return (
    <section className="mt-4 rounded-[20px] border border-slate-200 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-[#121821]">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.08em] text-slate-600">Set {currentSet + 1}</p>
          <h4 className="font-grotesk text-lg font-bold text-slate-950">{isHold ? 'Thời gian giữ tư thế' : 'Số rep thực hiện'}</h4>
        </div>
        <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-700 ring-1 ring-teal-100">
          Mục tiêu {targetReps}{isHold ? ' giây' : ''}
        </span>
      </div>
      {isHold && isHolding ? (
        // Đang giữ tư thế: đồng hồ đếm ngược to, hết giờ tự điền số giây
        <div className="flex flex-col items-center gap-3">
          <p className="font-grotesk text-7xl font-bold leading-none tabular-nums text-teal-700">{holdCountdown}</p>
          <p className="text-xs font-bold uppercase tracking-[0.08em] text-slate-500">giây còn lại — giữ vững!</p>
          <button
            onClick={onStopHoldEarly}
            className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-bold text-slate-700"
          >
            Dừng sớm
          </button>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-center gap-5">
            <button
              onClick={() => setCurrentRepInput(r => Math.max(0, r - (isHold ? 5 : 1)))}
              className="flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-2xl font-bold text-slate-900 transition active:scale-95"
            >
              -
            </button>
            <div className="min-w-24 text-center">
              <p className="font-grotesk text-6xl font-bold leading-none text-slate-950">{currentRepInput}</p>
              <p className="mt-1 text-xs font-bold uppercase tracking-[0.08em] text-slate-500">{isHold ? 'giây' : 'rep'}</p>
            </div>
            <button
              onClick={() => setCurrentRepInput(r => r + (isHold ? 5 : 1))}
              className="flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-2xl font-bold text-slate-900 transition active:scale-95"
            >
              +
            </button>
          </div>
          <div className="mt-4 flex justify-center gap-2">
            {(isHold ? [targetReps - 10, targetReps, targetReps + 10] : [targetReps - 2, targetReps, targetReps + 2]).filter(n => n > 0).map(n => (
              <button
                key={n}
                onClick={() => setCurrentRepInput(n)}
                className={`rounded-xl border px-4 py-2 text-xs font-bold ${
                  currentRepInput === n
                    ? 'border-teal-200 bg-teal-50 text-teal-700'
                    : 'border-slate-200 bg-slate-50 text-slate-700'
                }`}
              >
                {n}{isHold ? 's' : ''}
              </button>
            ))}
          </div>
          {isHold && !isResting && (
            <button
              onClick={onStartHold}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl border border-teal-200 bg-teal-50 py-3 text-sm font-bold text-teal-800 transition active:scale-[0.99]"
            >
              ⏱ Bấm giờ giữ {targetReps} giây
            </button>
          )}
        </>
      )}
    </section>
  );
}
