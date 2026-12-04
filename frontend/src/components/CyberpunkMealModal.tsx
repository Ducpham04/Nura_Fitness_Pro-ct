import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Brain, Zap, X, Package } from 'lucide-react';
import { useAuthContext } from '../context/AuthContext';
import { apiClient } from '../services/apiClient';
import { inventoryService, InventoryItem } from '../services/inventoryService';
import { trackEvent } from '../analytics';
import FoodInventoryPicker, { SelectedFoodInventoryItem } from './FoodInventoryPicker';
import { friendlyError } from '../lib/friendlyError';

const MIN_BUDGET = 10_000;
const MAX_BUDGET = 2_000_000;
const formatVnd = (n: number) => n.toLocaleString('vi-VN');

interface Props {
  onClose: () => void;
  onSuccess: (data: any) => void;
  defaultBudget: number;
  onQuotaExceeded?: () => void;
}

/**
 * QA-07: modal này KHÔNG được ghi đè Tủ lạnh.
 * - Tủ lạnh hiện có được tải sẵn để người dùng thấy (backend tự đọc tủ lạnh từ DB khi tạo thực đơn).
 * - Món chọn thêm trong modal chỉ được CỘNG vào tủ lạnh (POST /inventory/{id}/add, giống SetupWizard),
 *   không dùng /replace. Thêm xong món nào thì bỏ món đó khỏi danh sách chọn để bấm "Thử lại" không cộng 2 lần.
 * - Thêm món lỗi thì dừng, không gọi AI (không mất lượt). Tạo thực đơn lỗi thì tủ lạnh giữ nguyên.
 */
export default function CyberpunkMealModal({ onClose, onSuccess, defaultBudget, onQuotaExceeded }: Props) {
  const { user } = useAuthContext();
  // Lưu số nguyên (đồng); ô nhập hiển thị dạng 80.000.
  const [budget, setBudget] = useState<number>(Math.max(0, Math.round(defaultBudget || 0)));
  const [inventoryItems, setInventoryItems] = useState<SelectedFoodInventoryItem[]>([]);
  const [fridge, setFridge] = useState<InventoryItem[]>([]);
  const [fridgeState, setFridgeState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [budgetError, setBudgetError] = useState('');
  const [budgetFocused, setBudgetFocused] = useState(false);

  const loadFridge = useCallback(async () => {
    if (!user) { setFridgeState('error'); return; }
    setFridgeState('loading');
    const response = await inventoryService.getInventory(user.id);
    if (response.success && Array.isArray(response.data)) {
      // Backend chỉ dùng món AVAILABLE (= 'keep') khi tạo thực đơn.
      setFridge(response.data.filter((item) => item.status === 'keep'));
      setFridgeState('ready');
    } else {
      setFridgeState('error');
    }
  }, [user]);

  useEffect(() => {
    loadFridge();
  }, [loadFridge]);

  // Khoá cuộn trang phía sau khi modal mở (mobile).
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, []);

  // Esc để đóng (trừ lúc đang tạo, tránh đóng nhầm giữa chừng).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !loading) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [loading, onClose]);

  const handleGenerate = async () => {
    if (!user || loading) return;
    if (!Number.isFinite(budget) || budget < MIN_BUDGET || budget > MAX_BUDGET) {
      setBudgetError(`Ngân sách mỗi ngày từ ${formatVnd(MIN_BUDGET)} ₫ đến ${formatVnd(MAX_BUDGET)} ₫.`);
      return;
    }
    setLoading(true);
    setError('');

    try {
      // 1) Chỉ cộng thêm món người dùng vừa chọn; không bao giờ xoá/ghi đè tủ lạnh.
      const pending = [...inventoryItems];
      // Lượng đang có theo tên món, để nhận ra trường hợp mất mạng nhưng máy chủ đã lưu (tránh cộng 2 lần khi "Thử lại").
      const quantityByName = async (): Promise<Map<string, number> | null> => {
        const res = await inventoryService.getInventory(user.id);
        if (!res.success || !Array.isArray(res.data)) return null;
        const map = new Map<string, number>();
        res.data
          .filter((row) => row.status === 'keep')
          .forEach((row) => {
            const key = row.name.trim().toLowerCase();
            map.set(key, (map.get(key) || 0) + (Number(row.quantity) || 0));
          });
        return map;
      };
      const before = pending.length > 0 ? await quantityByName() : null;
      for (const item of pending) {
        const key = item.name.trim().toLowerCase();
        const added = await apiClient.post<any>(`/inventory/${user.id}/add`, {
          foodId: item.foodId,
          foodName: item.name,
          quantityGrams: item.quantity,
          unit: item.unit || 'g',
        });
        let saved = added.success;
        if (!saved && before) {
          // Lỗi mạng/timeout có thể xảy ra sau khi máy chủ đã lưu → kiểm tra lại trước khi báo lỗi.
          const after = await quantityByName();
          const prev = before.get(key) || 0;
          if (after && (after.get(key) || 0) >= prev + item.quantity) saved = true;
        }
        if (!saved) {
          setError(`Chưa thêm được "${item.name}" vào tủ lạnh. Tủ lạnh hiện có vẫn giữ nguyên, bạn thử lại nhé.`);
          await loadFridge();
          return;
        }
        if (before) before.set(key, (before.get(key) || 0) + item.quantity);
        // Đã lưu → bỏ khỏi danh sách chọn để lần thử lại không cộng trùng.
        setInventoryItems((current) => current.filter((selected) => selected.foodId !== item.foodId));
      }
      if (pending.length > 0) await loadFridge();

      // 2) Tạo thực đơn. Backend tự đọc tủ lạnh (món AVAILABLE) từ DB; trường `inventory` hiện backend không đọc, chỉ để tham khảo.
      const response = await apiClient.post<any>('/ai-plans/generate-meal-hybrid', {
        days: 7,
        budget,
        inventory: [...fridge.map((item) => item.name), ...pending.map((item) => item.name)],
      }, {
        headers: {
          'userId': user.id.toString()
        }
      });

      if (response.success) {
        const notif = response.data as any;
        if (notif && typeof notif.success === 'boolean' && !notif.success) {
          setError(`Chưa tạo được thực đơn. ${friendlyError(notif.message)}`);
          return;
        }
        const clientPayload = notif?.data ?? notif ?? {};
        trackEvent('PlanGenerated', { type: 'meal' }); // activation aha-moment
        onSuccess(clientPayload);
      } else {
        // 429 → mở upgrade modal
        if (response.error?.code === 'QUOTA_EXCEEDED') {
          onClose();
          onQuotaExceeded?.();
          return;
        }
        setError(`Chưa tạo được thực đơn. ${friendlyError(response.error?.message)}`);
      }
    } catch (err: any) {
      console.error('Meal plan generation failed:', err);
      setError(`Chưa tạo được thực đơn. ${friendlyError(err?.message)}`);
    } finally {
      setLoading(false);
    }
  };

  // Portal ra <body>: nếu render trong trang, modal nằm dưới thanh điều hướng (z-50) và bị che đầu (QA-12).
  return createPortal(
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[60] flex items-center justify-center overflow-y-auto p-4 animate-fade-in"
      onClick={(e) => { if (e.target === e.currentTarget && !loading) onClose(); }}
    >
      <div role="dialog" aria-modal="true" aria-labelledby="meal-plan-modal-title"
        className="relative w-full max-w-2xl max-h-[90vh] bg-white rounded-[2.5rem] border border-slate-200 overflow-y-auto shadow-2xl animate-slide-up">

        <div className="p-6 sm:p-8 border-b border-slate-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-12 h-12 shrink-0 rounded-2xl bg-teal-600/10 flex items-center justify-center">
              <Brain className="w-6 h-6 text-teal-600" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 id="meal-plan-modal-title" className="text-xl font-grotesk font-bold text-slate-900 tracking-tight">Tạo thực đơn 7 ngày bằng AI</h2>
              <p className="text-sm text-slate-500">AI chọn món từ danh mục thực phẩm; calo và chi phí do hệ thống tính.</p>
            </div>
          </div>
          <button type="button" onClick={onClose} disabled={loading} aria-label="Đóng"
            className="flex h-11 w-11 shrink-0 items-center justify-center hover:bg-slate-50 rounded-full transition-colors text-slate-500 hover:text-slate-900 disabled:opacity-40 disabled:cursor-not-allowed">
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-6 sm:p-8 space-y-8">
          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-8">
              <div className="relative w-20 h-20">
                <div className="absolute inset-0 border-2 border-teal-300 rounded-full"></div>
                <div className="absolute inset-0 border-2 border-teal-300 rounded-full border-t-transparent animate-spin"></div>
                <div className="absolute inset-0 flex items-center justify-center">
                  <Zap className="w-8 h-8 text-teal-600" fill="currentColor" />
                </div>
              </div>
              <div className="text-center space-y-3" role="status">
                <p className="text-slate-900 text-xl font-grotesk font-bold">Đang tạo kế hoạch dinh dưỡng</p>
                <p className="text-slate-500 text-sm animate-pulse">Đang ghép khẩu phần từ danh mục thực phẩm…</p>
              </div>
            </div>
          ) : (
            <>
              <div className="space-y-6">
                {/* Lỗi đặt đầu form: sau khi tạo hỏng, modal quay về đầu nên thấy ngay, không bị danh sách thực phẩm đẩy xuống dưới */}
                {error && (
                  <div role="alert" className="p-4 bg-red-50 border border-red-200 rounded-2xl text-red-600 text-sm font-medium flex items-start gap-3">
                    <AlertTriangle className="mt-0.5 w-4 h-4 flex-shrink-0" aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                )}
                <div>
                  <label htmlFor="meal-plan-budget" className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em] mb-3 block">
                    Ngân sách mỗi ngày (₫)
                  </label>
                  <div className="relative">
                    <input
                      id="meal-plan-budget"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      // Đang gõ thì hiện số trơn (con trỏ không nhảy); rời ô thì định dạng 80.000.
                      value={budget > 0 ? (budgetFocused ? String(budget) : formatVnd(budget)) : ''}
                      onFocus={() => setBudgetFocused(true)}
                      onBlur={() => setBudgetFocused(false)}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, '').slice(0, 9);
                        setBudget(digits ? parseInt(digits, 10) : 0);
                        setBudgetError('');
                      }}
                      aria-invalid={budgetError ? true : undefined}
                      aria-describedby={budgetError ? 'meal-plan-budget-error' : undefined}
                      className="w-full bg-slate-50 border border-slate-200 rounded-2xl pl-4 pr-12 py-4 text-slate-900 font-grotesk font-bold text-lg focus:outline-none focus:border-teal-300 focus:bg-slate-50 transition-all"
                      placeholder="80.000"
                    />
                    <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 font-bold" aria-hidden="true">₫</span>
                  </div>
                  {budgetError && (
                    <p id="meal-plan-budget-error" className="mt-2 text-sm text-red-600">{budgetError}</p>
                  )}
                </div>

                <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50 space-y-2" aria-live="polite">
                  <div className="flex items-center gap-2 text-slate-900 text-sm font-bold">
                    <Package className="w-4 h-4 text-teal-600" aria-hidden="true" />
                    Tủ lạnh hiện có
                  </div>
                  {fridgeState === 'loading' && (
                    <p role="status" className="text-xs text-slate-500">Đang tải tủ lạnh…</p>
                  )}
                  {fridgeState === 'error' && (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs text-red-500">Chưa tải được tủ lạnh. Kế hoạch vẫn tạo được; tủ lạnh của bạn không bị thay đổi.</p>
                      <button type="button" onClick={loadFridge} className="min-h-[44px] px-3 text-xs font-bold text-teal-700 underline">
                        Thử lại
                      </button>
                    </div>
                  )}
                  {fridgeState === 'ready' && (
                    fridge.length === 0 ? (
                      <p className="text-xs text-slate-500">Tủ lạnh đang trống. Chọn thêm món bên dưới nếu bạn có sẵn ở nhà.</p>
                    ) : (
                      <p className="text-xs text-slate-600">
                        {fridge.length} món, kế hoạch sẽ ưu tiên dùng:{' '}
                        {fridge.slice(0, 6).map((item) => item.name).join(', ')}
                        {fridge.length > 6 ? `, +${fridge.length - 6} món khác` : ''}
                      </p>
                    )
                  )}
                  <p className="text-xs text-slate-500">Món bạn chọn bên dưới sẽ được thêm vào tủ lạnh, không thay thế món đang có.</p>
                </div>

                <FoodInventoryPicker items={inventoryItems} onChange={setInventoryItems} surface="theme" />

              </div>

              <button
                type="button"
                onClick={handleGenerate}
                disabled={loading}
                className="rounded-2xl bg-teal-600 text-white hover:bg-teal-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors w-full py-5 text-sm font-grotesk font-bold uppercase tracking-widest shadow-[0_14px_30px_-10px_rgba(13,148,136,0.6)] group"
              >
                <div className="flex items-center justify-center gap-3 relative z-10 group-active:scale-95 transition-transform">
                  <Zap className="w-5 h-5" fill="currentColor" aria-hidden="true" />
                  {error ? 'Thử lại' : 'Tạo thực đơn 7 ngày'}
                </div>
              </button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
