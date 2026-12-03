import type { Dispatch, SetStateAction } from 'react';
import { createPortal } from 'react-dom';
import { Check } from 'lucide-react';

export interface CheckInState {
  fatigue: number;
  rpe: number;
  sleep: string;
}

interface CheckInModalProps {
  checkIn: CheckInState;
  setCheckIn: Dispatch<SetStateAction<CheckInState>>;
  error: string | null;
  saving: boolean;
  onSubmit: () => void;
  onSkip: () => void;
}

/**
 * Modal check-in sau buổi tập (overlay toàn màn, độc lập với session).
 * Portal ra document.body để thoát stacking-context `isolate` của root
 * (nếu không, thanh nav dưới z-50 sẽ che modal).
 */
export default function CheckInModal({ checkIn, setCheckIn, error, saving, onSubmit, onSkip }: CheckInModalProps) {
  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 animate-fade-in">
        <div className="text-center mb-5">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 flex items-center justify-center mx-auto mb-3">
            <Check className="w-6 h-6 text-teal-600" />
          </div>
          <h3 className="font-grotesk font-bold text-slate-900 text-lg">Hoàn thành! Ghi nhận cảm nhận</h3>
          <p className="text-slate-500 text-xs mt-1">Giúp AI điều chỉnh kế hoạch & theo dõi phục hồi của bạn.</p>
        </div>

        {/* Độ mệt mỏi 1-5 */}
        <div className="mb-5">
          <label className="text-slate-500 text-xs font-medium uppercase tracking-wider mb-2 block">Độ mệt mỏi</label>
          <div className="grid grid-cols-5 gap-2">
            {['Rất khỏe', 'Khỏe', 'Bình thường', 'Mệt', 'Kiệt sức'].map((lbl, i) => {
              const val = i + 1;
              return (
                <button key={val} type="button" onClick={() => setCheckIn(c => ({ ...c, fatigue: val }))}
                  className={`py-2 rounded-xl border text-[10px] font-semibold leading-tight transition-all ${
                    checkIn.fatigue === val
                      ? 'bg-teal-50 border-teal-200 text-teal-800'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:text-slate-900'
                  }`}>
                  <span className="block text-sm">{val}</span>{lbl}
                </button>
              );
            })}
          </div>
        </div>

        {/* Độ khó RPE 1-10 */}
        <div className="mb-5">
          <label className="text-slate-500 text-xs font-medium uppercase tracking-wider mb-2 block">
            Độ khó buổi tập (RPE) {checkIn.rpe > 0 && <span className="text-teal-600 normal-case">· {checkIn.rpe}/10</span>}
          </label>
          <div className="grid grid-cols-10 gap-1">
            {Array.from({ length: 10 }, (_, i) => i + 1).map(val => (
              <button key={val} type="button" onClick={() => setCheckIn(c => ({ ...c, rpe: val }))}
                className={`py-2 rounded-lg border text-xs font-bold transition-all ${
                  checkIn.rpe === val
                    ? 'bg-blue-50 border-blue-300 text-blue-800'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:text-slate-900'
                }`}>
                {val}
              </button>
            ))}
          </div>
        </div>

        {/* Giấc ngủ đêm qua */}
        <div className="mb-6">
          <label className="text-slate-500 text-xs font-medium uppercase tracking-wider mb-2 block">Giấc ngủ đêm qua (tùy chọn)</label>
          <div className="relative">
            <input type="number" step={0.5} min={0} max={14} value={checkIn.sleep}
              onChange={e => setCheckIn(c => ({ ...c, sleep: e.target.value }))}
              placeholder="VD: 7.5"
              className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-4 pr-16 py-3 text-slate-900 focus:outline-none focus:border-teal-200" />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 text-sm">giờ</span>
          </div>
        </div>

        {error && (
          <div className="mb-3 px-4 py-3 rounded-2xl bg-red-50 border border-red-200 text-red-500 text-xs text-center">
            {error}
          </div>
        )}

        <button onClick={onSubmit} disabled={saving}
          className="w-full bg-teal-600 text-white hover:bg-teal-700 transition-colors py-3.5 rounded-2xl text-sm font-grotesk font-bold flex items-center justify-center gap-2 disabled:opacity-50">
          {saving ? 'Đang lưu...' : 'Lưu & hoàn thành'}
          {!saving && <Check className="w-4 h-4" />}
        </button>
        <button onClick={onSkip} disabled={saving}
          className="w-full py-2.5 mt-1 text-xs text-slate-400 hover:text-slate-500 transition-colors disabled:opacity-30">
          Bỏ qua bước này
        </button>
      </div>
    </div>,
    document.body,
  );
}
