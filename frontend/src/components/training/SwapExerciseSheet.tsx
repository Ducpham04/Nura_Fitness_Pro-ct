import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Dumbbell, Loader2, RefreshCw, X } from 'lucide-react';
import { toast } from 'sonner';
import { trainingService, type AlternativeExercise } from '../../services/trainingService';
import { formatEnumLabel, handleExerciseImgError, translateMuscle, type TrainingExercise } from './trainingUtils';

interface SwapExerciseSheetProps {
  /** Bài trong lịch cần đổi (id = personalized_plan_detail id). */
  exercise: TrainingExercise;
  lang: string;
  onClose: () => void;
  /** Gọi sau khi đổi thành công để TrainingView tải lại lịch. */
  onSwapped: () => void;
}

/**
 * Bảng chọn bài thay thế ("Không thích? Đổi bài khác"). UI cũ nằm trong panel chi tiết bài và bị
 * xoá trong đợt redesign 8/7 → từ đó user không dùng được lượt "Đổi bài tập" của gói dù backend
 * và quota vẫn chạy. Portal ra body (z-[90]) để không bị thanh điều hướng dưới che.
 */
export default function SwapExerciseSheet({ exercise, lang, onClose, onSwapped }: SwapExerciseSheetProps) {
  const [alternatives, setAlternatives] = useState<AlternativeExercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [swappingId, setSwappingId] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    trainingService.getAlternativeExercises(exercise.id)
      .then(list => { if (alive) setAlternatives(list); })
      .catch(() => { if (alive) toast.error('Không tải được danh sách bài thay thế'); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [exercise.id]);

  const nameOf = (alt: AlternativeExercise) => (lang === 'vi' && alt.nameVi ? alt.nameVi : alt.name);

  const confirmSwap = async (alt: AlternativeExercise) => {
    if (swappingId) return;
    setSwappingId(alt.id);
    try {
      const res = await trainingService.swapExercise(exercise.id, alt.id);
      if (res?.success === false) {
        toast.error(res?.message || res?.error?.message || 'Đổi bài thất bại');
        return;
      }
      toast.success(`Đã đổi sang "${nameOf(alt)}"`);
      onSwapped();
      onClose();
    } catch (e: any) {
      toast.error(e?.message || 'Không đổi được bài, thử lại nhé');
    } finally {
      setSwappingId(null);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-slate-900/50 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}>
      <div className="flex max-h-[85vh] w-full max-w-lg flex-col rounded-t-3xl border border-slate-200 bg-white p-5 pb-[max(env(safe-area-inset-bottom),20px)] shadow-2xl sm:rounded-3xl"
        role="dialog" aria-modal="true" aria-labelledby="swap-title" onClick={e => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-teal-700">Đổi bài tập</p>
            <h3 id="swap-title" className="mt-1 truncate font-grotesk text-lg font-bold text-slate-950">
              Thay cho “{exercise.name}”
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Cùng nhóm cơ {translateMuscle(exercise.muscle || '')} · giữ nguyên số hiệp & lần lặp
            </p>
          </div>
          <button onClick={onClose} aria-label="Đóng"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="-mx-1 flex-1 overflow-y-auto px-1">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin text-teal-600" /> Đang tìm bài phù hợp…
            </div>
          ) : alternatives.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              Chưa có bài thay thế phù hợp cho nhóm cơ này.
            </div>
          ) : (
            <ul className="space-y-2">
              {alternatives.map(alt => (
                <li key={alt.id}>
                  <button onClick={() => confirmSwap(alt)} disabled={swappingId !== null}
                    className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 text-left transition hover:border-teal-200 hover:bg-teal-50 disabled:opacity-60">
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                      {alt.imageUrl
                        ? <img src={alt.imageUrl} alt="" className="h-full w-full object-cover" onError={handleExerciseImgError} />
                        : <div className="flex h-full w-full items-center justify-center"><Dumbbell className="h-5 w-5 text-slate-500" /></div>}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-slate-900">{nameOf(alt)}</p>
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {[alt.primaryMuscle && translateMuscle(alt.primaryMuscle),
                          alt.requiredEquipment && formatEnumLabel(alt.requiredEquipment),
                          alt.difficultyLevel && formatEnumLabel(alt.difficultyLevel)].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white">
                      {swappingId === alt.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-500">
          <RefreshCw className="h-3 w-3" /> Mỗi lần đổi dùng 1 lượt “Đổi bài tập” của gói.
        </p>
      </div>
    </div>,
    document.body,
  );
}
