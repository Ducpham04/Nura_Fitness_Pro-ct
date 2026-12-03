import { Check, ChevronRight, Dumbbell, Play, RefreshCw, RotateCcw, Shield } from 'lucide-react';
import { difficultyTone, formatDuration, formatEnumLabel, handleExerciseImgError, translateMuscle, type TrainingExercise } from './trainingUtils';

interface WorkoutQueueProps {
  selectedDayLabel: string;
  selectedDayIsRest: boolean;
  selectedDayMinutes: number;
  selectedDayMuscles: string[];
  visibleExercises: TrainingExercise[];
  visibleProgressPercent: number;
  activeExerciseId: number | undefined;
  startSession: (ex: TrainingExercise) => void;
  replayExercise: (ex: TrainingExercise) => void;
  /** Mở bảng đổi bài (chỉ cho bài chưa tập). */
  onSwapRequest: (ex: TrainingExercise) => void;
}

/** Danh sách bài của ngày đang chọn: tiến độ ngày + thẻ từng bài (bắt đầu / làm lại). */
export default function WorkoutQueue({ selectedDayLabel, selectedDayIsRest, selectedDayMinutes, selectedDayMuscles, visibleExercises, visibleProgressPercent, activeExerciseId, startSession, replayExercise, onSwapRequest }: WorkoutQueueProps) {
  return (
    <div className="grid gap-4">
      <div className="overflow-hidden rounded-[18px] border border-slate-200 bg-white shadow-[0_12px_30px_rgba(15,23,42,0.08)]">
        <div className="border-b border-slate-200 bg-white px-5 py-4">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-teal-700">Thứ tự bài tập</p>
              <h3 className="mt-1 font-grotesk text-base font-bold leading-tight text-slate-950">
                {selectedDayLabel}
                {selectedDayIsRest && <span className="ml-2 font-normal text-slate-700">· Nghỉ</span>}
              </h3>
            </div>
            {!selectedDayIsRest && (
              <div className="shrink-0 text-right">
                <div className="font-grotesk text-2xl font-bold leading-none text-teal-700">{visibleProgressPercent}%</div>
                <p className="mt-1 text-[11px] font-semibold text-slate-700">hoàn thành</p>
              </div>
            )}
          </div>

          {!selectedDayIsRest && (
            <div className="mt-4 grid gap-2 text-xs sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                <span className="font-semibold text-slate-950">{visibleExercises.length} bài</span>
                <span className="text-slate-700"> trong buổi</span>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                <span className="font-semibold text-slate-950">~{selectedDayMinutes || visibleExercises.length * 6} phút</span>
                <span className="text-slate-700"> ước tính</span>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 truncate">
                <span className="font-semibold text-slate-950">Trọng tâm </span>
                <span className="text-slate-700">{selectedDayMuscles.slice(0, 2).join(', ') || 'Toàn thân'}</span>
              </div>
            </div>
          )}
        </div>

        {selectedDayIsRest ? (
          <div className="p-5">
            <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4">
              <Shield className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-semibold text-blue-950">Ngày nghỉ phục hồi</h4>
                <p className="mt-1 text-xs leading-relaxed text-blue-800">
                  Không có bài chính. Ưu tiên đi bộ nhẹ, mobility hoặc stretching 10–20 phút.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {visibleExercises.map((ex, index) => (
              <div
                key={ex.id}
                role="button"
                tabIndex={0}
                onClick={() => ex.done ? replayExercise(ex) : startSession(ex)}
                onKeyDown={e => e.key === 'Enter' && (ex.done ? replayExercise(ex) : startSession(ex))}
                className={`group relative w-full cursor-pointer px-4 py-4 text-left transition-colors sm:px-5 ${
                  activeExerciseId === ex.id
                    ? 'bg-teal-50 ring-1 ring-teal-200'
                    : 'bg-white hover:bg-slate-50'
                }`}
              >
                <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
                  <div className="relative">
                    <div className="h-12 w-12 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                      {ex.imageUrl ? (
                        <img src={ex.imageUrl} alt="" className="h-full w-full object-cover" onError={handleExerciseImgError} />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center">
                          <Dumbbell className="h-5 w-5 text-slate-600" />
                        </div>
                      )}
                    </div>
                    <div className={`absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-lg text-[10px] font-bold ring-2 ring-white ${
                      ex.done
                        ? 'bg-emerald-600 text-white'
                        : activeExerciseId === ex.id
                          ? 'bg-teal-700 text-white'
                          : 'bg-slate-900 text-white'
                    }`}>
                      {ex.done ? <Check className="h-3.5 w-3.5" /> : index + 1}
                    </div>
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`text-sm font-bold ${ex.done ? 'text-slate-700 line-through' : 'text-slate-950'}`}>
                        {ex.name}
                      </span>
                      {ex.difficulty && (
                        <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${difficultyTone(ex.difficulty)}`}>
                          {ex.difficulty}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {ex.muscle && (
                        <span className="inline-flex items-center gap-1 rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-800 ring-1 ring-teal-200">
                          <Dumbbell className="h-2.5 w-2.5" /> {translateMuscle(ex.muscle)}
                        </span>
                      )}
                      {ex.secondaryMuscles?.slice(0, 2).map(m => (
                        <span key={m} className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                          {translateMuscle(m)}
                        </span>
                      ))}
                      {ex.exerciseType && (
                        <span className="text-[10px] font-medium text-slate-700">{formatEnumLabel(ex.exerciseType)}</span>
                      )}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-medium text-slate-700">
                      <span className="font-bold text-slate-950">{ex.sets}</span>
                      <span>·</span>
                      <span>Nghỉ {formatDuration(ex.restTime)}</span>
                      <span>·</span>
                      <span>{ex.estimatedCalories || 0} kcal</span>
                      {ex.recommendedWeight && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-teal-800"><Dumbbell className="h-2.5 w-2.5" /> {ex.recommendedWeight}</span>
                        </>
                      )}
                    </div>
                  </div>

                  {ex.done ? (
                    <button
                      onClick={e => { e.stopPropagation(); replayExercise(ex); }}
                      title="Làm lại bài này"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-teal-800 transition hover:border-teal-200 hover:bg-teal-50"
                    >
                      <RotateCcw className="h-4 w-4" />
                    </button>
                  ) : (
                    <div className="flex shrink-0 items-center gap-2">
                    <button
                      onClick={e => { e.stopPropagation(); onSwapRequest(ex); }}
                      title="Đổi bài khác"
                      aria-label={`Đổi bài ${ex.name}`}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:border-orange-200 hover:bg-orange-50 hover:text-orange-600"
                    >
                      <RefreshCw className="h-4 w-4" />
                    </button>
                  {activeExerciseId === ex.id ? (
                    <button
                      onClick={e => { e.stopPropagation(); startSession(ex); }}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white transition hover:bg-teal-800"
                      title="Bắt đầu bài này"
                    >
                      <Play className="h-4 w-4" fill="currentColor" />
                    </button>
                  ) : (
                    <button
                      onClick={e => { e.stopPropagation(); startSession(ex); }}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-teal-800 transition hover:border-teal-200 hover:bg-teal-50"
                      title="Bắt đầu bài này"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  )}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
}
