/**
 * YYYY-MM-DD theo giờ ĐỊA PHƯƠNG của trình duyệt.
 * Không dùng toISOString().split('T')[0]: đó là ngày UTC → ở Việt Nam (UTC+7) từ 0h–7h sáng ra
 * NGÀY HÔM TRƯỚC, lệch với backend (đã chạy giờ VN) — bữa ăn/log/biểu đồ gán sai ngày.
 */
export const localDateKey = (date: Date = new Date()): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/**
 * Parse "YYYY-MM-DD" thành 0h GIỜ ĐỊA PHƯƠNG. `new Date('2026-11-28')` là 0h UTC (= 7h sáng ở VN)
 * nên phép tính "hôm nay là ngày thứ mấy của plan" lệch 1 ngày trong khung 0h–7h sáng.
 */
export const parseLocalDate = (value: string | Date): Date => {
  if (value instanceof Date) return new Date(value.getFullYear(), value.getMonth(), value.getDate());
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(value);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
};

/** Số ngày lịch từ `start` tới hôm nay (giờ địa phương): cùng ngày = 0. */
export const daysSinceLocal = (start: string | Date, now: Date = new Date()): number => {
  const a = parseLocalDate(start).getTime();
  const b = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((b - a) / 86400000);
};
