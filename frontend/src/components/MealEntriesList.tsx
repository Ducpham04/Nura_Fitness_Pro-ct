import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Loader2, PencilLine, RefreshCw, Trash2, Utensils } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '../services/apiClient';
import { addDaysYmd, localYmd } from '../utils/localDate';

/**
 * QA-23b / QA-20c: danh sách bữa đã ghi theo ngày, đọc từ `GET /daily-nutrition/entries?from=&to=`.
 * - Mọi nguồn: ghi tay, quét AI, ghi bằng chữ, tick trong thực đơn.
 * - Sửa/Xoá chỉ khi máy chủ cho (`editable`/`deletable`, hiện là bữa ghi tay):
 *   `PUT /daily-nutrition/manual/{id}` (thay toàn bộ tên/kcal/macro nên form gửi lại đủ),
 *   `DELETE /daily-nutrition/manual/{id}`.
 * - Tự tải lại khi có sự kiện `meal-logged` (ghi nhanh, quét AI, tick thực đơn…).
 * - `tone="dark"` cho Nhật ký (nền tối), `tone="light"` cho tab Dinh dưỡng (thẻ trắng).
 */

export interface MealEntry {
  id: number;
  date: string;
  mealName: string;
  mealType: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  source: string;
  editable: boolean;
  deletable: boolean;
}

interface EntriesDay {
  date: string;
  totals: { calories: number; protein: number; carbs: number; fat: number };
  entries: MealEntry[];
}

interface EntriesResponse {
  from?: string;
  to?: string;
  days?: EntriesDay[];
}

const MEAL_TYPES = [
  { type: 'BREAKFAST', label: 'Sáng' },
  { type: 'LUNCH', label: 'Trưa' },
  { type: 'DINNER', label: 'Tối' },
  { type: 'SNACK', label: 'Phụ' },
  { type: 'OTHER', label: 'Khác' },
] as const;

const MEAL_LABEL: Record<string, string> = { BREAKFAST: 'Bữa sáng', LUNCH: 'Bữa trưa', DINNER: 'Bữa tối', SNACK: 'Bữa phụ', OTHER: 'Khác' };

const SOURCE_LABEL: Record<string, string> = {
  MANUAL: 'Ghi tay',
  AI_SCAN: 'Quét AI',
  AI_TEXT: 'Ghi bằng chữ',
  PLAN: 'Thực đơn',
  UNKNOWN: 'Không rõ',
};

const nf = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 });
const fmt = (v: number) => nf.format(Number(v) || 0);

const MAX_KCAL = 3000; // = ManualNutritionLogService.MAX_KCAL_PER_ENTRY
const MAX_MACRO = 300; // = MAX_MACRO_G_PER_ENTRY
const MAX_NAME = 100;

function dayLabel(ymd: string): string {
  const today = localYmd();
  if (ymd === today) return 'Hôm nay';
  if (ymd === addDaysYmd(today, -1)) return 'Hôm qua';
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('vi-VN', { weekday: 'short', day: 'numeric', month: 'numeric' });
}

/** Đọc số kiểu Việt Nam ("450", "1.200", "12,5"). Ô trống → 0 khi allowEmpty. NaN nếu không hợp lệ. */
function parseViNumber(raw: string, allowEmpty = false): number {
  const s = raw.trim().replace(/\s/g, '');
  if (!s) return allowEmpty ? 0 : NaN;
  const normalized = /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(',', '.');
  return /^\d+(\.\d+)?$/.test(normalized) ? Number(normalized) : NaN;
}

const toInput = (v: number) => (Number(v) ? String(Math.round(Number(v) * 10) / 10).replace('.', ',') : '');

/**
 * Câu lỗi cho người dùng: 400/404/409 của máy chủ đã là tiếng Việt → hiện nguyên văn;
 * mất mạng/5xx/không có câu → dùng câu dự phòng (câu 500 của máy chủ là tiếng Anh).
 */
function userMessage(err: { code?: string; message?: string } | undefined, fallback: string): string {
  if (err?.code === 'NETWORK_ERROR') return 'Mất kết nối mạng. Kiểm tra mạng rồi thử lại.';
  const m = err?.message?.trim();
  const clientError = /^HTTP_4\d\d$/.test(err?.code ?? '') || (!!err?.code && !/^HTTP_/.test(err.code));
  if (clientError && m && m !== 'An error occurred' && !/^HTTP \d+/.test(m)) return m;
  return fallback;
}

const entryName = (e: MealEntry) => e.mealName?.trim() || 'Bữa ăn';

function recomputeTotals(entries: MealEntry[]): EntriesDay['totals'] {
  const sum = (k: 'calories' | 'protein' | 'carbs' | 'fat') => entries.reduce((a, e) => a + (Number(e[k]) || 0), 0);
  return {
    calories: Math.round(sum('calories')),
    protein: Math.round(sum('protein') * 10) / 10,
    carbs: Math.round(sum('carbs') * 10) / 10,
    fat: Math.round(sum('fat') * 10) / 10,
  };
}

type Tone = 'dark' | 'light';
const TONES: Record<Tone, Record<string, string>> = {
  dark: {
    card: 'rounded-2xl border border-white/[0.07] bg-white/[0.03] divide-y divide-white/[0.04] overflow-hidden',
    title: 'text-white',
    text: 'text-neutral-300',
    muted: 'text-neutral-500',
    dayHead: 'text-neutral-500',
    rule: 'bg-white/[0.05]',
    badge: 'border-white/[0.08] bg-white/[0.04] text-neutral-400',
    btn: 'text-neutral-300 hover:bg-white/[0.06] hover:text-white',
    danger: 'text-red-400 hover:bg-red-400/10',
    input: 'border-white/[0.1] bg-white/[0.04] text-white placeholder:text-neutral-600 focus:border-lime/50',
    chipOn: 'border-lime/40 bg-lime/15 text-lime',
    chipOff: 'border-white/[0.08] bg-white/[0.03] text-neutral-400 hover:text-white',
    save: 'btn-lime',
    errorBox: 'border-red-400/20 bg-red-400/[0.06] text-red-300',
    empty: 'rounded-2xl border border-white/[0.07] bg-white/[0.03]',
    icon: 'text-neutral-700',
    kcal: 'text-orange-400',
  },
  light: {
    card: 'rounded-xl border border-slate-200 bg-slate-50 divide-y divide-slate-200 overflow-hidden',
    title: 'text-slate-900',
    text: 'text-slate-700',
    muted: 'text-slate-500',
    dayHead: 'text-slate-500',
    rule: 'bg-slate-200',
    badge: 'border-slate-200 bg-white text-slate-600',
    btn: 'text-slate-700 hover:bg-slate-100',
    danger: 'text-red-600 hover:bg-red-50',
    input: 'border-slate-200 bg-white text-slate-900 placeholder:text-slate-400 focus:border-teal-400',
    chipOn: 'border-teal-600 bg-teal-600 text-white',
    chipOff: 'border-slate-200 bg-slate-100 text-slate-700 hover:border-teal-300',
    save: 'bg-teal-600 text-white hover:bg-teal-700',
    errorBox: 'border-red-200 bg-red-50 text-red-600',
    empty: 'rounded-xl border border-slate-200 bg-slate-50',
    icon: 'text-slate-400',
    kcal: 'text-slate-900',
  },
};

interface Props {
  /** yyyy-MM-dd (giờ máy người dùng). */
  from: string;
  to: string;
  tone?: Tone;
  /** Câu hiển thị khi không có bữa nào trong khoảng ngày. */
  emptyText?: string;
  /** Hiện nút sang tab Dinh dưỡng ở trạng thái rỗng (dùng ở Nhật ký). */
  showDietLink?: boolean;
}

export default function MealEntriesList({ from, to, tone = 'dark', emptyText, showDietLink }: Props) {
  const t = TONES[tone];
  const [days, setDays] = useState<EntriesDay[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const reqRef = useRef(0);
  const load = useCallback(async (silent = false) => {
    const req = ++reqRef.current;
    if (!silent) setLoading(true);
    if (!silent) setError(null);
    const res = await apiClient.get<EntriesResponse>(`/daily-nutrition/entries?from=${from}&to=${to}`);
    // Chỉ nhận kết quả của lần tải mới nhất.
    if (!mounted.current || req !== reqRef.current) return;
    if (res.success && Array.isArray(res.data?.days)) {
      setDays(res.data!.days!);
      setError(null);
    } else {
      // Tải lại ngầm lỗi mà đã có danh sách: giữ danh sách, chỉ báo một dòng nhỏ.
      setError(res.error?.code === 'NETWORK_ERROR'
        ? 'Mất kết nối, chưa tải được bữa đã ghi.'
        : userMessage(res.error, 'Chưa tải được bữa đã ghi.'));
    }
    setLoading(false);
  }, [from, to]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    const onLogged = () => { void load(true); };
    window.addEventListener('meal-logged', onLogged);
    return () => window.removeEventListener('meal-logged', onLogged);
  }, [load]);

  /** Cập nhật ngay danh sách + tổng ngày (không chờ tải lại), rồi tải ngầm để khớp máy chủ. */
  const patchEntry = (id: number, next: MealEntry | null) => {
    setDays(prev => prev?.map(d => {
      if (!d.entries.some(e => e.id === id)) return d;
      const entries = next
        ? d.entries.map(e => (e.id === id ? { ...e, ...next } : e))
        : d.entries.filter(e => e.id !== id);
      return { ...d, entries, totals: recomputeTotals(entries) };
    }) ?? prev);
  };

  const remove = async (entry: MealEntry) => {
    setBusyId(entry.id);
    const res = await apiClient.delete<{ success?: boolean; message?: string }>(`/daily-nutrition/manual/${entry.id}`);
    const ok = (res.success && res.data?.success !== false) || res.error?.code === 'HTTP_404';
    if (!mounted.current) return;
    setBusyId(null);
    setConfirmDelete(null);
    if (ok) {
      patchEntry(entry.id, null);
      toast.success(`Đã xoá "${entryName(entry)}"`, { description: 'Lượt ghi trong ngày không được hoàn lại.' });
      window.dispatchEvent(new CustomEvent('meal-logged'));
    } else {
      toast.error(res.error?.code === 'NETWORK_ERROR'
        ? 'Mất kết nối, chưa xoá được. Bạn thử lại nhé.'
        : userMessage(res.error, `Chưa xoá được "${entryName(entry)}". Bạn thử lại nhé.`));
    }
  };

  if (loading && days === null) {
    return (
      <div className={`flex items-center justify-center gap-2 py-8 text-sm ${t.muted}`} role="status">
        <Loader2 className="w-4 h-4 animate-spin" /> Đang tải bữa đã ghi…
      </div>
    );
  }

  if (error && days === null) {
    return (
      <div role="alert" className={`flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2 text-sm ${t.errorBox}`}>
        <span className="flex-1">{error}</span>
        <button type="button" onClick={() => void load()} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 font-bold underline">
          <RefreshCw className="w-3.5 h-3.5" /> Thử lại
        </button>
      </div>
    );
  }

  const list = (days ?? []).filter(d => d.entries.length > 0);
  if (list.length === 0) {
    return (
      <div className={`${t.empty} p-6 text-center`}>
        <Utensils className={`w-8 h-8 mx-auto mb-3 ${t.icon}`} aria-hidden="true" />
        <p className={`text-sm ${t.muted}`}>{emptyText ?? 'Chưa ghi bữa nào trong những ngày này.'}</p>
        {showDietLink && (
          <Link to="/dashboard/diet" className="btn-lime mt-4 inline-flex min-h-11 items-center gap-2 px-5 py-2.5 text-sm font-bold">
            <Utensils className="w-4 h-4" /> Ghi bữa ăn
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4" aria-busy={loading}>
      {error && (
        <div role="alert" className={`flex flex-wrap items-center gap-2 rounded-xl border px-3 py-1 text-xs ${t.errorBox}`}>
          <span className="flex-1">{error} Danh sách bên dưới có thể chưa mới nhất.</span>
          <button type="button" onClick={() => void load()} className="min-h-[44px] rounded-lg px-3 font-bold underline">Thử lại</button>
        </div>
      )}
      {list.map(day => (
        <div key={day.date}>
          <div className="mb-2 flex items-center gap-2">
            <Calendar className={`w-3.5 h-3.5 ${t.icon}`} aria-hidden="true" />
            <h3 className={`text-xs font-bold uppercase tracking-wider ${t.dayHead}`}>{dayLabel(day.date)}</h3>
            <div className={`h-px flex-1 ${t.rule}`} />
            <span className={`text-xs font-bold ${t.text}`}>{fmt(day.totals.calories)} kcal</span>
          </div>
          <p className={`mb-2 text-[11px] ${t.muted}`}>
            Tổng ngày · Đạm {fmt(day.totals.protein)} g · Carb {fmt(day.totals.carbs)} g · Béo {fmt(day.totals.fat)} g
          </p>
          <ul className={t.card}>
            {day.entries.map(entry => (
              <li key={entry.id} className="px-3 py-3 sm:px-4">
                {editing === entry.id ? (
                  <EditForm
                    entry={entry}
                    tone={tone}
                    onCancel={() => setEditing(null)}
                    onSaved={(saved) => {
                      setEditing(null);
                      if (saved) patchEntry(entry.id, saved);
                      window.dispatchEvent(new CustomEvent('meal-logged'));
                    }}
                  />
                ) : (
                  <EntryRow
                    entry={entry}
                    tone={tone}
                    inDiet={tone === 'light'}
                    busy={busyId === entry.id}
                    confirming={confirmDelete === entry.id}
                    onEdit={() => { setConfirmDelete(null); setEditing(entry.id); }}
                    onAskDelete={() => setConfirmDelete(entry.id)}
                    onCancelDelete={() => setConfirmDelete(null)}
                    onDelete={() => void remove(entry)}
                  />
                )}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function EntryRow({ entry, tone, inDiet, busy, confirming, onEdit, onAskDelete, onCancelDelete, onDelete }: {
  entry: MealEntry; tone: Tone; inDiet: boolean; busy: boolean; confirming: boolean;
  onEdit: () => void; onAskDelete: () => void; onCancelDelete: () => void; onDelete: () => void;
}) {
  const t = TONES[tone];
  const source = SOURCE_LABEL[entry.source] ?? SOURCE_LABEL.UNKNOWN;
  const name = entryName(entry);
  const hasMacro = Number(entry.protein) > 0 || Number(entry.carbs) > 0 || Number(entry.fat) > 0;
  return (
    <div>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className={`break-words text-sm font-semibold ${t.title}`}>{name}</p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <span className={`text-[11px] ${t.muted}`}>{MEAL_LABEL[entry.mealType] ?? 'Khác'}</span>
            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${t.badge}`}>{source}</span>
          </div>
          <p className={`mt-1 text-[11px] ${t.muted}`}>
            {hasMacro
              ? <>Đạm {fmt(entry.protein)} g · Carb {fmt(entry.carbs)} g · Béo {fmt(entry.fat)} g</>
              : 'Chưa có đạm/carb/béo'}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <div className={`text-sm font-bold ${t.kcal}`}>{fmt(entry.calories)}</div>
          <div className={`text-[11px] ${t.muted}`}>kcal</div>
        </div>
      </div>

      {entry.editable || entry.deletable ? (
        confirming ? (
          <div className="mt-2 flex flex-wrap items-center gap-2" role="group" aria-label={`Xác nhận xoá ${name}`}>
            <span className={`flex-1 text-xs ${t.text}`}>Xoá bữa này? Lượt ghi trong ngày không được hoàn lại.</span>
            <button type="button" onClick={onCancelDelete} disabled={busy} className={`min-h-[44px] rounded-lg px-3 text-xs font-bold ${t.btn}`}>
              Giữ lại
            </button>
            <button type="button" onClick={onDelete} disabled={busy} className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 text-xs font-bold ${t.danger} disabled:opacity-50`}>
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
              {busy ? 'Đang xoá…' : 'Xoá'}
            </button>
          </div>
        ) : (
          <div className="mt-1 flex justify-end gap-1">
            {entry.editable && (
              <button type="button" onClick={onEdit} aria-label={`Sửa ${name}`}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 text-xs font-bold ${t.btn}`}>
                <PencilLine className="w-3.5 h-3.5" /> Sửa
              </button>
            )}
            {entry.deletable && (
              <button type="button" onClick={onAskDelete} aria-label={`Xoá ${name}`}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 text-xs font-bold ${t.danger}`}>
                <Trash2 className="w-3.5 h-3.5" /> Xoá
              </button>
            )}
          </div>
        )
      ) : entry.source === 'PLAN' ? (
        inDiet ? (
          <p className={`mt-1.5 text-[11px] ${t.muted}`}>Bữa tick trong thực đơn — muốn gỡ thì bỏ tick ở thực đơn bên trên.</p>
        ) : (
          <p className={`mt-1.5 text-[11px] ${t.muted}`}>
            Bữa tick trong thực đơn — muốn gỡ thì bỏ tick ở{' '}
            <Link to="/dashboard/diet" className="inline-flex min-h-[44px] items-center font-semibold underline">Thực đơn</Link>.
          </p>
        )
      ) : entry.source === 'AI_SCAN' || entry.source === 'AI_TEXT' ? (
        <p className={`mt-1.5 text-[11px] ${t.muted}`}>Bữa ghi bằng AI chưa sửa/xoá được ở đây.</p>
      ) : (
        <p className={`mt-1.5 text-[11px] ${t.muted}`}>Bữa ghi từ trước, chưa sửa/xoá được ở đây.</p>
      )}
    </div>
  );
}

function EditForm({ entry, tone, onCancel, onSaved }: {
  entry: MealEntry; tone: Tone; onCancel: () => void; onSaved: (saved: MealEntry | null) => void;
}) {
  const t = TONES[tone];
  const [name, setName] = useState(entry.mealName ?? '');
  // Bữa "Khác" (OTHER) giữ nguyên nếu người dùng không chọn lại.
  const [mealType, setMealType] = useState<string>(entry.mealType || 'OTHER');
  const [kcal, setKcal] = useState(toInput(entry.calories));
  const [protein, setProtein] = useState(toInput(entry.protein));
  const [carbs, setCarbs] = useState(toInput(entry.carbs));
  const [fat, setFat] = useState(toInput(entry.fat));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const firstInput = useRef<HTMLInputElement>(null);
  useEffect(() => { firstInput.current?.focus(); }, []);

  const k = parseViNumber(kcal);
  const p = parseViNumber(protein, true);
  const c = parseViNumber(carbs, true);
  const f = parseViNumber(fat, true);
  const kcalError = kcal.trim() === '' ? 'Nhập số kcal'
    : !Number.isFinite(k) || Math.round(k) < 1 ? 'Nhập số kcal từ 1 trở lên'
      : k > MAX_KCAL ? `Mỗi lần ghi tối đa ${fmt(MAX_KCAL)} kcal` : null;
  const macroBad = [p, c, f].some(v => !Number.isFinite(v) || v < 0 || v > MAX_MACRO);
  // F4: cùng ngưỡng với ManualNutritionLogService.validate (lệch 10% + 20 kcal làm tròn).
  const macroKcal = 4 * p + 4 * c + 9 * f;
  const macroError = macroBad
    ? `Đạm/carb/béo là số từ 0 đến ${MAX_MACRO} g (để trống = 0)`
    : !kcalError && macroKcal > k * 1.1 + 20
      ? `Đạm/carb/béo tương đương khoảng ${fmt(Math.round(macroKcal))} kcal, nhiều hơn số kcal của món. Kiểm tra lại số liệu.`
      : null;
  const nameError = name.trim() === '' ? 'Nhập tên món' : null;
  const canSave = !saving && !kcalError && !macroError && !nameError;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    setSaving(true);
    setError(null);
    // PUT thay toàn bộ tên/kcal/macro → luôn gửi đủ. Không gửi `date` để giữ ngày cũ.
    const res = await apiClient.put<{ success?: boolean; message?: string; log?: MealEntry }>(`/daily-nutrition/manual/${entry.id}`, {
      mealName: name.trim(),
      mealType,
      calories: Math.round(k),
      protein: Math.round(p * 10) / 10,
      carbs: Math.round(c * 10) / 10,
      fat: Math.round(f * 10) / 10,
    });
    setSaving(false);
    if (res.success && res.data?.success !== false) {
      toast.success(`Đã sửa "${name.trim()}"`);
      onSaved(res.data?.log ?? null);
      return;
    }
    const code = res.error?.code;
    if (code === 'NETWORK_ERROR') setError('Mất kết nối, chưa lưu được. Kiểm tra mạng rồi thử lại.');
    else if (code === 'HTTP_404') setError('Không tìm thấy bữa này nữa (có thể đã bị xoá). Tải lại để cập nhật.');
    else setError(userMessage(res.error, 'Chưa lưu được, bạn thử lại nhé.'));
  };

  const inputCls = `h-11 w-full rounded-xl border px-3 text-base outline-none sm:text-sm ${t.input}`;
  const idp = `meal-edit-${entry.id}`;
  const errId = `${idp}-err`;
  const fieldError = nameError ?? kcalError ?? macroError;
  return (
    <form onSubmit={submit} className="flex flex-col gap-3" aria-label={`Sửa ${entryName(entry)}`}>
      <div>
        <label htmlFor={`${idp}-name`} className={`mb-1 block text-xs font-bold ${t.text}`}>Tên món</label>
        <input id={`${idp}-name`} ref={firstInput} aria-invalid={!!nameError} aria-describedby={nameError ? errId : undefined} value={name} maxLength={MAX_NAME} onChange={e => setName(e.target.value)} className={inputCls} />
      </div>
      <fieldset>
        <legend className={`mb-1 text-xs font-bold ${t.text}`}>Bữa</legend>
        <div className="grid grid-cols-5 gap-1.5">
          {MEAL_TYPES.map(m => (
            <button key={m.type} type="button" aria-pressed={mealType === m.type} onClick={() => setMealType(m.type)}
              className={`min-h-[44px] rounded-xl border px-1 text-sm font-semibold ${mealType === m.type ? t.chipOn : t.chipOff}`}>
              {m.label}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {([
          ['kcal', 'Kcal', kcal, setKcal],
          ['protein', 'Đạm (g)', protein, setProtein],
          ['carbs', 'Carb (g)', carbs, setCarbs],
          ['fat', 'Béo (g)', fat, setFat],
        ] as const).map(([key, label, value, set]) => (
          <div key={key}>
            <label htmlFor={`${idp}-${key}`} className={`mb-1 block text-xs font-bold ${t.text}`}>{label}</label>
            <input id={`${idp}-${key}`} inputMode="decimal" value={value} onChange={e => set(e.target.value)}
              aria-invalid={key === 'kcal' ? !!kcalError : !!macroError}
              aria-describedby={fieldError ? errId : undefined} className={inputCls} />
          </div>
        ))}
      </div>
      {fieldError && <p id={errId} role="alert" className="text-xs text-red-500">{fieldError}</p>}
      {error && <p role="alert" className={`rounded-xl border px-3 py-2 text-sm ${t.errorBox}`}>{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} disabled={saving} className={`min-h-[44px] rounded-xl px-4 text-sm font-bold ${t.btn}`}>
          Huỷ
        </button>
        <button type="submit" disabled={!canSave}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-40 ${t.save}`}>
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}
          {saving ? 'Đang lưu…' : 'Lưu'}
        </button>
      </div>
    </form>
  );
}
