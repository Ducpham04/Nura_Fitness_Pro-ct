import { useCallback, useEffect, useRef, useState } from 'react';
import { apiClient } from '../services/apiClient';
import { addDaysYmd, localYmd } from '../utils/localDate';

/**
 * QA-20c: tổng kcal/macro các bữa HÔM NAY ghi ngoài thực đơn (ghi tay, quét AI, ghi bằng chữ),
 * đọc từ `GET /daily-nutrition/entries` (không kèm tham số).
 * - "Hôm nay" lấy theo ngày MÁY CHỦ (máy chủ trả `to` = hôm nay + 1), vì bữa ghi hôm nay và
 *   "KCAL NẠP" ở Tổng quan đều theo ngày máy chủ. Khi làm DATA-10 thì đổi đồng loạt sang giờ VN.
 * - Bỏ dòng `PLAN` vì bữa tick trong thực đơn đã được cộng từ `isEaten` ở màn thực đơn.
 * - Tự tải lại khi có sự kiện `meal-logged` và khi quay lại tab (qua nửa đêm không giữ số cũ).
 * - Lỗi thì giữ số cũ và báo `error` để màn hình ghi chú + Thử lại.
 */

export interface OffPlanTotals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  count: number;
}

interface EntriesResponse {
  to?: string;
  days?: { date: string; entries?: { calories?: number; protein?: number; carbs?: number; fat?: number; source?: string }[] }[];
}

const EMPTY: OffPlanTotals = { calories: 0, protein: 0, carbs: 0, fat: 0, count: 0 };

export function useOffPlanNutritionToday(userId: number | string | null | undefined) {
  const enabled = userId != null;
  const [totals, setTotals] = useState<OffPlanTotals>(EMPTY);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState(false);
  const reqRef = useRef(0);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const load = useCallback(async () => {
    if (!enabled) return;
    const req = ++reqRef.current;
    setLoading(true);
    const res = await apiClient.get<EntriesResponse>('/daily-nutrition/entries');
    if (!mounted.current || req !== reqRef.current) return;
    if (res.success && Array.isArray(res.data?.days)) {
      const to = res.data!.to;
      const serverToday = to && /^\d{4}-\d{2}-\d{2}$/.test(to) ? addDaysYmd(to, -1) : localYmd();
      const entries = res.data!.days!
        .filter(d => d.date === serverToday)
        .flatMap(d => d.entries ?? [])
        .filter(e => (e.source ?? '').toUpperCase() !== 'PLAN');
      const sum = (k: 'calories' | 'protein' | 'carbs' | 'fat') => entries.reduce((a, e) => a + (Number(e[k]) || 0), 0);
      setTotals({ calories: sum('calories'), protein: sum('protein'), carbs: sum('carbs'), fat: sum('fat'), count: entries.length });
      setError(false);
    } else {
      setError(true);
    }
    setLoading(false);
  }, [enabled]);

  // Đổi tài khoản: xoá số của người trước rồi tải lại.
  useEffect(() => {
    reqRef.current++;
    setTotals(EMPTY);
    setError(false);
    setLoading(enabled);
    void load();
  }, [userId, enabled, load]);

  useEffect(() => {
    if (!enabled) return;
    const onLogged = () => { void load(); };
    const onVisible = () => { if (document.visibilityState === 'visible') void load(); };
    window.addEventListener('meal-logged', onLogged);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('meal-logged', onLogged);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [enabled, load]);

  return { totals, loading, error, reload: load };
}
