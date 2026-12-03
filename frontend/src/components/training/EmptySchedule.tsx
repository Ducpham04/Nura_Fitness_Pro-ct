import { useState } from 'react';
import { Dumbbell, RefreshCw, RotateCcw, Sparkles } from 'lucide-react';

/** Hiển thị khi schedule rỗng — tự động thử regenerate nếu có plan ID */
export default function EmptySchedule({ activePlanId, onRetry, onCreatePlan }: { activePlanId?: number; onRetry: () => void; onCreatePlan: () => void }) {
  const [regenerating, setRegenerating] = useState(false);
  const [msg, setMsg] = useState('');

  const tryRegenerate = async () => {
    if (!activePlanId) { onRetry(); return; }
    setRegenerating(true);
    setMsg('Đang tạo lịch tập cá nhân...');
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('authToken') || '';
      const res = await fetch(`/api/user/training/${activePlanId}/regenerate-personalized`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
      });
      const data = await res.json();
      if (data?.success) {
        setMsg('Đã tạo lịch tập! Đang tải...');
        setTimeout(onRetry, 800);
      } else {
        setMsg(data?.message || 'Không tạo được lịch. Thử lại sau.');
      }
    } catch {
      setMsg('Lỗi kết nối. Vui lòng thử lại.');
    } finally {
      setRegenerating(false);
    }
  };

  return (
    <div className="rounded-2xl bg-white p-10 text-center shadow-[0_14px_34px_rgba(15,23,42,0.06)]">
      <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-100 flex items-center justify-center mx-auto mb-4">
        <Dumbbell className="w-6 h-6 text-teal-600" />
      </div>
      <h3 className="font-grotesk font-bold text-slate-900 text-lg mb-2">Chưa có lịch tập</h3>
      <p className="text-slate-500 text-sm mb-6 max-w-md mx-auto">
        {activePlanId
          ? 'Plan của bạn đã được tạo nhưng lịch tập cá nhân chưa được sinh. Nhấn bên dưới để tạo.'
          : 'Bạn chưa có chương trình tập. Tạo kế hoạch AI cá nhân hóa theo mục tiêu, thể trạng & thiết bị của bạn để bắt đầu.'}
      </p>
      {msg && <p className="text-teal-600 text-xs mb-4 animate-pulse">{msg}</p>}
      <div className="flex flex-wrap gap-3 justify-center">
        {activePlanId ? (
          <button
            onClick={tryRegenerate}
            disabled={regenerating}
            className="bg-teal-600 text-white hover:bg-teal-700 transition-colors rounded-xl px-5 py-2.5 text-sm font-bold inline-flex items-center gap-2 disabled:opacity-60"
          >
            {regenerating
              ? <><div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />Đang tạo...</>
              : <><RefreshCw className="w-4 h-4" />Tạo lịch tập ngay</>
            }
          </button>
        ) : (
          <button onClick={onCreatePlan} className="bg-teal-600 text-white hover:bg-teal-700 transition-colors rounded-xl px-5 py-2.5 text-sm font-bold inline-flex items-center gap-2">
            <Sparkles className="w-4 h-4" />Tạo kế hoạch AI
          </button>
        )}
        <button onClick={onRetry} className="px-5 py-2.5 text-sm border border-slate-200 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-50 inline-flex items-center gap-2 transition-colors">
          <RotateCcw className="w-4 h-4" />Tải lại
        </button>
      </div>
    </div>
  );
}
