/** yyyy-MM-dd theo giờ trên máy người dùng (không dùng toISOString vì đó là giờ UTC). */
export function localYmd(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Cộng/trừ ngày cho chuỗi yyyy-MM-dd (theo lịch, không lệch múi giờ). */
export function addDaysYmd(ymd: string, delta: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  return localYmd(new Date(y, m - 1, d + delta));
}
