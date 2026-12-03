/**
 * QA-24: nhãn tiếng Việt cho loại bài tập (`exercises.exercise_type`), thay cho chữ enum
 * tiếng Anh ("Strength", "strength") ở Tập luyện và Nhật ký.
 */
const EXERCISE_TYPE_VI: Record<string, string> = {
  STRENGTH: 'Sức mạnh',
  CARDIO: 'Cardio',
  HIIT: 'HIIT',
  MOBILITY: 'Linh hoạt',
  STRETCH: 'Giãn cơ',
  STRETCHING: 'Giãn cơ',
  FLEXIBILITY: 'Dẻo dai',
  BALANCE: 'Thăng bằng',
  CORE: 'Cơ lõi',
  PLYOMETRIC: 'Bật nhảy',
  ENDURANCE: 'Sức bền',
  RECOVERY: 'Phục hồi',
  WARMUP: 'Khởi động',
  WARM_UP: 'Khởi động',
  COOLDOWN: 'Thả lỏng',
  COOL_DOWN: 'Thả lỏng',
  // Loại do DataSeederServiceImpl ghi (DB chạy seeder qua trang Admin)
  PUSH_UP: 'Chống đẩy',
  SQUAT: 'Squat',
  DEADLIFT: 'Deadlift',
  LUNGE: 'Lunge',
  GLUTE_BRIDGE: 'Cầu mông',
  HIP_THRUST: 'Đẩy hông',
  CALF_RAISE: 'Nhón gót',
  ROW: 'Kéo',
  PULL: 'Kéo',
  PULL_UP: 'Hít xà',
  PRESS: 'Đẩy',
  EXTENSION: 'Duỗi',
  PLANK: 'Plank',
  CURL: 'Cuốn tay',
  JUMP: 'Bật nhảy',
  BURPEE: 'Burpee',
};

/** Trả nhãn tiếng Việt; loại chưa có trong bảng thì giữ chữ gốc dạng "Abc def" để không mất thông tin. */
export function exerciseTypeLabel(value?: string | null): string {
  if (!value) return '';
  const key = value.trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (EXERCISE_TYPE_VI[key]) return EXERCISE_TYPE_VI[key];
  const plain = value.trim().toLowerCase().replace(/_/g, ' ');
  return plain.charAt(0).toUpperCase() + plain.slice(1);
}
