import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronRight, Loader2, PencilLine, Search, Utensils } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '../services/apiClient';
import { nutritionService } from '../services/nutritionService';

/**
 * QA-20b: ghi bữa ăn KHÔNG cần AI.
 * - Chọn món có sẵn (`GET /daily-nutrition/presets`, số liệu ước tính, verified=false) × số khẩu phần,
 *   hoặc nhập nhanh tên món + kcal.
 * - Lưu `POST /daily-nutrition/manual`. Bữa hôm nay không gửi `date` để máy chủ tự gán ngày giống
 *   Tổng quan (đổi đồng loạt sang giờ VN ở DATA-10).
 * - Toast "Hoàn tác" 5 giây gọi `DELETE /daily-nutrition/manual/{id}`.
 * - Lỗi 400/429 hiện đúng câu tiếng Việt của máy chủ.
 */

interface MealPreset {
  code: string;
  name: string;
  category: string;
  portionLabel: string;
  portionGrams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

interface PresetsResponse {
  verified?: boolean;
  dataSource?: string;
  items?: MealPreset[];
}

interface ManualLogResponse {
  success?: boolean;
  message?: string;
  log?: { id: number; mealName: string; calories: number; date: string };
}

const MEAL_TYPES = [
  { type: 'BREAKFAST', label: 'Sáng' },
  { type: 'LUNCH', label: 'Trưa' },
  { type: 'DINNER', label: 'Tối' },
  { type: 'SNACK', label: 'Phụ' },
] as const;
type MealType = (typeof MEAL_TYPES)[number]['type'];

const SERVINGS = [0.5, 1, 1.5, 2] as const;

const CATEGORY_LABEL: Record<string, string> = {
  BREAKFAST_MAIN: 'Món nước, bánh, xôi',
  RICE: 'Cơm',
  SIDE: 'Món mặn, rau, canh',
  DRINK: 'Đồ uống',
  SNACK: 'Ăn vặt, trái cây',
};

const nf = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
const fmt = (v: number) => nf.format(v);

/** Bữa gợi ý theo giờ trên máy người dùng (chỉ là giá trị mặc định, người dùng đổi được). */
function defaultMealType(): MealType {
  const h = new Date().getHours();
  if (h >= 4 && h < 10) return 'BREAKFAST';
  if (h >= 10 && h < 14) return 'LUNCH';
  if (h >= 17 && h < 22) return 'DINNER';
  return 'SNACK';
}

/** Bỏ dấu tiếng Việt để tìm "pho" ra "Phở". */
function normalize(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim();
}

/** Đọc số kiểu Việt Nam ("450", "1.200", "12,5"). Trả NaN nếu không hợp lệ. */
function parseViNumber(raw: string): number {
  const s = raw.trim().replace(/\s/g, '');
  if (!s) return NaN;
  // "1.200" (dấu chấm ngăn nghìn) → 1200; "12,5" → 12.5
  const normalized = /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(',', '.');
  return /^\d+(\.\d+)?$/.test(normalized) ? Number(normalized) : NaN;
}

const MAX_KCAL = 3000;
const MAX_NAME = 100; // = ManualNutritionLogService.MAX_NAME_LENGTH

export default function QuickMealLogPanel({ userId }: { userId: number | string }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'preset' | 'custom'>('preset');
  const [mealType, setMealType] = useState<MealType>(defaultMealType);

  const [presets, setPresets] = useState<MealPreset[] | null>(null);
  const [presetsLoading, setPresetsLoading] = useState(false);
  const [presetsError, setPresetsError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<MealPreset | null>(null);
  const [servings, setServings] = useState<number>(1);

  const [customName, setCustomName] = useState('');
  const [customKcal, setCustomKcal] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSaved, setLastSaved] = useState<string | null>(null);
  /** Bữa ghi trong lần mở trang này (xoá được bất cứ lúc nào, không chỉ 5 giây của toast). */
  const [savedLogs, setSavedLogs] = useState<{ id: number; name: string; date: string; label: string; deleting?: boolean }[]>([]);
  /** Tổng kcal đã ghi trong ngày (mọi nguồn) theo ngày máy chủ đã gán cho bữa vừa lưu. */
  const [dayTotal, setDayTotal] = useState<{ date: string; calories: number } | null>(null);
  const savingRef = useRef(false);
  const mounted = useRef(true);
  // Đặt lại true khi mount (StrictMode ở dev chạy mount → cleanup → mount).
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const loadPresets = useCallback(async () => {
    setPresetsLoading(true);
    setPresetsError(null);
    const res = await apiClient.get<PresetsResponse>('/daily-nutrition/presets');
    if (!mounted.current) return;
    if (res.success && Array.isArray(res.data?.items)) {
      setPresets(res.data!.items!);
    } else {
      setPresetsError(res.error?.code === 'NETWORK_ERROR'
        ? 'Mất kết nối, chưa tải được danh sách món.'
        : 'Chưa tải được danh sách món.');
    }
    setPresetsLoading(false);
  }, []);

  useEffect(() => {
    if (open && presets === null && !presetsLoading && !presetsError) void loadPresets();
  }, [open, presets, presetsLoading, presetsError, loadPresets]);

  const grouped = useMemo(() => {
    const q = normalize(query);
    const list = (presets ?? []).filter(p => !q || normalize(p.name).includes(q));
    const groups = new Map<string, MealPreset[]>();
    for (const p of list) {
      const key = p.category in CATEGORY_LABEL ? p.category : 'OTHER';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(p);
    }
    return { groups: [...groups.entries()], count: list.length };
  }, [presets, query]);

  const kcalNum = parseViNumber(customKcal);
  const customKcalError = customKcal.trim() === ''
    ? null
    : !Number.isFinite(kcalNum) || Math.round(kcalNum) < 1
      ? 'Nhập số kcal từ 1 trở lên'
      : kcalNum > MAX_KCAL ? `Mỗi lần ghi tối đa ${fmt(MAX_KCAL)} kcal` : null;
  const canSaveCustom = customName.trim().length > 0 && Number.isFinite(kcalNum) && Math.round(kcalNum) >= 1 && kcalNum <= MAX_KCAL;
  const canSave = !saving && (mode === 'preset' ? !!selected : canSaveCustom);

  const totalReq = useRef(0);
  const refreshDayTotal = async (date: string) => {
    const req = ++totalReq.current;
    const days = await nutritionService.getDailyNutrition(Number(userId), date, date);
    // Chỉ nhận kết quả của lần tải mới nhất (lưu/xoá liên tiếp có thể trả về lệch thứ tự).
    if (!mounted.current || req !== totalReq.current) return;
    const d = days.find(x => (x as { date?: string }).date === date) as { calories?: number } | undefined;
    setDayTotal({ date, calories: Math.round(Number(d?.calories) || 0) });
  };

  const removeLog = async (id: number, name: string, date: string) => {
    if (mounted.current) setSavedLogs(prev => prev.map(l => l.id === id ? { ...l, deleting: true } : l));
    const res = await apiClient.delete<{ success?: boolean; message?: string }>(`/daily-nutrition/manual/${id}`);
    const ok = res.success && res.data?.success !== false;
    // 404 = đã xoá rồi (VD bấm Hoàn tác rồi bấm Xoá) → coi như xong.
    if (ok || res.error?.code === 'HTTP_404' || res.error?.code === 'NOT_FOUND') {
      window.dispatchEvent(new CustomEvent('meal-logged'));
      if (mounted.current) {
        setSavedLogs(prev => prev.filter(l => l.id !== id));
        setLastSaved(null);
        void refreshDayTotal(date);
      }
      toast.success(`Đã xoá "${name}"`, { description: 'Lượt ghi hôm nay không được hoàn lại.' });
    } else {
      if (mounted.current) setSavedLogs(prev => prev.map(l => l.id === id ? { ...l, deleting: false } : l));
      toast.error(res.error?.message || `Chưa xoá được "${name}". Bạn thử lại nhé.`, {
        action: { label: 'Thử lại', onClick: () => { void removeLog(id, name, date); } },
      });
    }
  };

  const save = async () => {
    if (!canSave || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);
    const body: Record<string, unknown> = { mealType };
    if (mode === 'preset' && selected) {
      body.presetCode = selected.code;
      body.servings = servings;
    } else {
      body.mealName = customName.trim();
      body.calories = Math.round(kcalNum);
    }
    const res = await apiClient.post<ManualLogResponse>('/daily-nutrition/manual', body, {
      headers: { userId: String(userId) },
    });
    savingRef.current = false;

    const log = res.data?.log;
    if (res.success && res.data?.success !== false && log) {
      // Bữa đã lưu: luôn báo các màn khác và luôn cho hoàn tác, kể cả khi khối này đã đóng/unmount.
      window.dispatchEvent(new CustomEvent('meal-logged'));
      const label = `${log.mealName} · ${fmt(log.calories)} kcal`;
      toast.success(`Đã ghi ${label}`, {
        duration: 5000,
        action: { label: 'Hoàn tác', onClick: () => { void removeLog(log.id, log.mealName, log.date); } },
      });
      if (!mounted.current) return;
      setSaving(false);
      setLastSaved(label);
      setSavedLogs(prev => [{ id: log.id, name: log.mealName, date: log.date, label }, ...prev]);
      void refreshDayTotal(log.date);
      setSelected(null);
      setServings(1);
      setCustomName('');
      setCustomKcal('');
      return;
    }
    if (!mounted.current) return;
    setSaving(false);
    const code = res.error?.code;
    if (code === 'NETWORK_ERROR') setError('Mất kết nối, bữa ăn chưa được lưu. Kiểm tra mạng rồi thử lại.');
    else if (code === 'SESSION_EXPIRED') setError('Phiên đăng nhập đã hết hạn. Bữa ăn chưa được lưu, bạn đăng nhập lại rồi thử nhé.');
    else setError(res.error?.message || 'Chưa lưu được bữa ăn, bạn thử lại nhé.');
  };

  const chipBase = 'min-h-[44px] rounded-xl border px-3 text-sm font-semibold transition-colors';
  const chipOn = 'border-teal-600 bg-teal-600 text-white';
  const tabOn = 'border-teal-600 bg-teal-50 text-teal-700';
  const chipOff = 'border-slate-200 bg-slate-100 text-slate-700 hover:border-teal-300';

  return (
    <section className="rounded-2xl bg-white p-3 shadow-[0_10px_24px_rgba(15,23,42,0.05)]" aria-label="Ghi bữa nhanh">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        aria-controls="quick-meal-body"
        className="flex min-h-[44px] w-full items-center gap-2.5 text-left"
      >
        <div className="w-8 h-8 rounded-xl bg-teal-50 border border-teal-100 flex items-center justify-center shrink-0">
          <Utensils className="w-4 h-4 text-teal-600" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="font-grotesk font-bold text-slate-900 text-sm">Ghi bữa nhanh</h3>
          <p className="text-slate-500 text-[11px]">Chọn món quen hoặc nhập kcal — không cần AI.</p>
        </div>
        <ChevronRight className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${open ? 'rotate-90' : ''}`} />
      </button>

      {!open && lastSaved && (
        <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-teal-700" role="status">
          <Check className="w-3.5 h-3.5" /> Vừa ghi: {lastSaved}
        </p>
      )}

      {open && (
        <div id="quick-meal-body" className="mt-3 flex flex-col gap-3">
          <fieldset>
            <legend className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">Bữa</legend>
            <div className="grid grid-cols-4 gap-2">
              {MEAL_TYPES.map(m => (
                <button
                  key={m.type}
                  type="button"
                  aria-pressed={mealType === m.type}
                  onClick={() => setMealType(m.type)}
                  className={`${chipBase} ${mealType === m.type ? chipOn : chipOff}`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="grid grid-cols-2 gap-2" role="group" aria-label="Cách ghi">
            <button
              type="button" aria-pressed={mode === 'preset'}
              onClick={() => { setMode('preset'); setError(null); }}
              className={`${chipBase} flex items-center justify-center gap-1.5 ${mode === 'preset' ? tabOn : chipOff}`}
            >
              <Search className="w-3.5 h-3.5" /> Món có sẵn
            </button>
            <button
              type="button" aria-pressed={mode === 'custom'}
              onClick={() => { setMode('custom'); setError(null); }}
              className={`${chipBase} flex items-center justify-center gap-1.5 ${mode === 'custom' ? tabOn : chipOff}`}
            >
              <PencilLine className="w-3.5 h-3.5" /> Nhập kcal
            </button>
          </div>

          {mode === 'preset' ? (
            <div className="flex flex-col gap-2">
              <label className="sr-only" htmlFor="quick-meal-search">Tìm món</label>
              <input
                id="quick-meal-search"
                type="search"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Tìm món: phở, cơm tấm, cà phê…"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-100 px-3 text-base text-slate-900 placeholder:text-slate-500 outline-none focus:border-teal-400 sm:text-sm"
              />

              {presetsLoading && (
                <div className="flex items-center gap-2 py-4 text-sm text-slate-500" role="status">
                  <Loader2 className="w-4 h-4 animate-spin" /> Đang tải danh sách món…
                </div>
              )}
              {presetsError && (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600" role="alert">
                  <span className="flex-1">{presetsError}</span>
                  <button type="button" onClick={() => void loadPresets()} className="min-h-[44px] rounded-lg px-3 font-bold underline">
                    Thử lại
                  </button>
                </div>
              )}
              {presets && presets.length === 0 && (
                <p className="py-3 text-sm text-slate-500">
                  Chưa có món có sẵn. Dùng <button type="button" className="inline-flex min-h-[44px] items-center font-bold text-teal-700 underline" onClick={() => setMode('custom')}>Nhập kcal</button> để tự ghi.
                </p>
              )}
              {presets && presets.length > 0 && grouped.count === 0 && (
                <p className="py-3 text-sm text-slate-500">
                  Không có món "{query.trim()}". Chuyển sang <button type="button" className="inline-flex min-h-[44px] items-center font-bold text-teal-700 underline" onClick={() => { setMode('custom'); setCustomName(query.trim().slice(0, MAX_NAME)); }}>Nhập kcal</button> để tự ghi.
                </p>
              )}
              {presets && grouped.count > 0 && (
                <div className="max-h-72 overflow-y-auto pr-1 -mr-1 flex flex-col gap-3">
                  {grouped.groups.map(([cat, items]) => (
                    <div key={cat}>
                      <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500">{CATEGORY_LABEL[cat] ?? 'Khác'}</p>
                      <div className="flex flex-col gap-1.5">
                        {items.map(p => {
                          const on = selected?.code === p.code;
                          return (
                            <button
                              key={p.code}
                              type="button"
                              aria-pressed={on}
                              onClick={() => { setSelected(on ? null : p); setServings(1); setError(null); }}
                              className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition-colors ${on ? 'border-teal-600 bg-teal-50' : 'border-slate-200 bg-slate-50 hover:border-teal-300'}`}
                            >
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-semibold text-slate-900">{p.name}</span>
                                <span className="block truncate text-[11px] text-slate-500">{p.portionLabel}</span>
                              </span>
                              <span className="shrink-0 text-sm font-bold text-slate-800">{fmt(p.calories)} kcal</span>
                              {on && <Check className="w-4 h-4 shrink-0 text-teal-600" aria-hidden="true" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {selected && (
                <fieldset className="rounded-xl border border-teal-200 bg-teal-50/60 p-3">
                  <legend className="sr-only">Số khẩu phần</legend>
                  <p className="mb-2 text-xs font-bold text-slate-700" aria-hidden="true">Khẩu phần ({selected.portionLabel})</p>
                  <div className="grid grid-cols-4 gap-2">
                    {SERVINGS.map(s => (
                      <button
                        key={s}
                        type="button"
                        aria-pressed={servings === s}
                        onClick={() => setServings(s)}
                        className={`${chipBase} ${servings === s ? chipOn : chipOff}`}
                      >
                        × {fmt(s)}
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 text-sm text-slate-700">
                    <span className="font-bold text-slate-900">{fmt(Math.round(selected.calories * servings))} kcal</span>
                    {' · '}Đạm {fmt(Math.round(selected.protein * servings * 10) / 10)} g
                    {' · '}Carb {fmt(Math.round(selected.carbs * servings * 10) / 10)} g
                    {' · '}Béo {fmt(Math.round(selected.fat * servings * 10) / 10)} g
                  </p>
                </fieldset>
              )}
              {presets && (
                <p className="text-[11px] leading-snug text-slate-500">
                  Số liệu là <strong>ước tính</strong> theo khẩu phần phổ biến, chưa đối chiếu Bảng thành phần thực phẩm Việt Nam.
                </p>
              )}
            </div>
          ) : (
            <div className="grid gap-2 sm:grid-cols-[1fr_9rem]">
              <div>
                <label htmlFor="quick-meal-name" className="mb-1 block text-xs font-bold text-slate-700">Tên món</label>
                <input
                  id="quick-meal-name"
                  value={customName}
                  maxLength={MAX_NAME}
                  onChange={e => setCustomName(e.target.value)}
                  placeholder="VD: Bánh xèo"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-100 px-3 text-base text-slate-900 placeholder:text-slate-500 outline-none focus:border-teal-400 sm:text-sm"
                />
              </div>
              <div>
                <label htmlFor="quick-meal-kcal" className="mb-1 block text-xs font-bold text-slate-700">Kcal</label>
                <input
                  id="quick-meal-kcal"
                  inputMode="decimal"
                  value={customKcal}
                  onChange={e => setCustomKcal(e.target.value)}
                  placeholder="VD: 450 (số nguyên)"
                  aria-invalid={!!customKcalError}
                  aria-describedby={customKcalError ? 'quick-meal-kcal-err' : undefined}
                  className={`h-11 w-full rounded-xl border bg-slate-100 px-3 text-base text-slate-900 placeholder:text-slate-500 outline-none sm:text-sm ${customKcalError ? 'border-red-300' : 'border-slate-200 focus:border-teal-400'}`}
                />
              </div>
              {customKcalError && (
                <p id="quick-meal-kcal-err" className="text-xs text-red-600 sm:col-span-2">{customKcalError}</p>
              )}
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600" role="alert">{error}</div>
          )}

          {(savedLogs.length > 0 || dayTotal) && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3" aria-live="polite">
              {dayTotal && (
                <p className="text-sm text-slate-700">
                  Tổng đã ghi trong ngày: <span className="font-bold text-slate-900">{fmt(dayTotal.calories)} kcal</span>
                  <span className="block text-[11px] text-slate-500">Gồm bữa ghi nhanh, quét AI và bữa đã tick trong thực đơn có ghi log. Xem chi tiết ở Tổng quan.</span>
                </p>
              )}
              {savedLogs.length > 0 && (
                <ul className="mt-2 flex flex-col gap-1.5">
                  {savedLogs.map(l => (
                    <li key={l.id} className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate text-sm text-slate-800">{l.label}</span>
                      <button
                        type="button"
                        disabled={l.deleting}
                        onClick={() => void removeLog(l.id, l.name, l.date)}
                        aria-label={`Xoá ${l.label}`}
                        className="min-h-[44px] shrink-0 rounded-lg px-3 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-40"
                      >
                        {l.deleting ? 'Đang xoá…' : 'Xoá'}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => void save()}
            disabled={!canSave}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 text-sm font-bold uppercase tracking-wider text-white transition-colors hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            {saving ? 'Đang lưu…' : 'Lưu bữa ăn'}
          </button>
        </div>
      )}
    </section>
  );
}
