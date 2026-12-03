// Điểm sức khỏe tuần — CÙNG công thức cho Home và màn tổng kết buổi tập (trước đây màn tổng kết
// bịa số: luôn ≥72, luôn "Rất tốt", "tăng từ X−2 so với tuần trước").
export interface HealthScoreStats {
  workoutsThisWeek?: number;
  workoutsWeeklyGoal?: number;
  proteinConsumed?: number;
  proteinGoal?: number;
  caloriesConsumed?: number;
  caloriesGoal?: number;
}

const pct = (v = 0, goal = 0) => (goal ? Math.min(100, Math.round((v / goal) * 100)) : 0);

export function computeHealthScore(s: HealthScoreStats): number {
  const weekly = pct(s.workoutsThisWeek, s.workoutsWeeklyGoal || 6);
  const protein = pct(s.proteinConsumed, s.proteinGoal);
  const intake = pct(s.caloriesConsumed, s.caloriesGoal);
  return Math.min(98, Math.round((weekly + protein + intake) / 3));
}

export function healthScoreLabel(score: number): string {
  return score >= 80 ? 'Rất tốt' : score >= 60 ? 'Khá' : score >= 40 ? 'Trung bình' : 'Cần cải thiện';
}
