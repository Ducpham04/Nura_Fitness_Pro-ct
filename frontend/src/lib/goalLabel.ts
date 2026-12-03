// Nhãn tiếng Việt cho mục tiêu trong hồ sơ (body profile `goal`). Giá trị có thể là tên mục
// tiêu tiếng Việt (chọn từ bảng goals khi onboarding) hoặc enum kỹ thuật như "lose_weight" —
// enum thì dịch, còn lại giữ nguyên.
const GOAL_LABELS: Record<string, string> = {
  weight_loss: 'Giảm mỡ',
  lose_weight: 'Giảm cân',
  lose_fat: 'Giảm mỡ',
  muscle_gain: 'Tăng cơ',
  build_muscle: 'Tăng cơ',
  maintenance: 'Duy trì',
  maintain_fitness: 'Duy trì vóc dáng',
  maintain_health: 'Duy trì sức khỏe',
  endurance: 'Sức bền',
  strength: 'Sức mạnh',
  prepare_event: 'Chuẩn bị sự kiện',
  // Tên của danh sách dự phòng ở onboarding (khi bảng goals trống)
  'weight loss': 'Giảm mỡ',
  'muscle gain': 'Tăng cơ',
  'general fitness': 'Thể lực chung',
  flexibility: 'Dẻo dai',
};

export function goalLabel(raw?: string | null, fallback = '—'): string {
  if (!raw || !raw.trim()) return fallback;
  return GOAL_LABELS[raw.trim().toLowerCase()] || raw;
}
