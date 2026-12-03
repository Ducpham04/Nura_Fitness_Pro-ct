import type { PersonalizedWorkoutExercise } from '../../services/trainingService';

// Placeholder hiển thị khi ảnh bài tập lỗi/thiếu (inline SVG — không phụ thuộc mạng, không vỡ icon).
export const EXERCISE_IMG_FALLBACK =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' fill='%231a2230'/%3E%3Cg fill='none' stroke='%234b5a74' stroke-width='3' stroke-linecap='round'%3E%3Cpath d='M16 26v12M48 26v12M10 30v4M54 30v4M16 32h32'/%3E%3C/g%3E%3C/svg%3E";
export const handleExerciseImgError = (e: { currentTarget: HTMLImageElement }) => {
  const img = e.currentTarget;
  if (img.getAttribute('src') === EXERCISE_IMG_FALLBACK) return;
  img.onerror = null;
  img.src = EXERCISE_IMG_FALLBACK;
  img.classList.remove('object-cover');
  img.classList.add('object-contain', 'opacity-70');
};

export interface TrainingExercise {
  id: number;
  name: string;
  sets: string;
  muscle: string;
  secondaryMuscles?: string[];   // parsed from comma-separated string
  videoUrl?: string;
  done: boolean;
  trainingPlanId?: number;
  dayNumber?: number;
  exerciseId?: number;
  targetSets?: number;
  targetReps?: number;
  restTime?: number;
  difficulty?: string;
  equipment?: string;
  exerciseType?: string;
  estimatedCalories?: number;
  imageUrl?: string;
  /** Ghi chú hướng dẫn (phase, goal, tempo). */
  notes?: string;
  /** Số tạ gợi ý, e.g. "~15kg dumbbell". Null = bodyweight. */
  recommendedWeight?: string;
  /** true = bài giữ tư thế (plank...) — targetReps là SỐ GIÂY giữ, không phải số lần. */
  timeBased?: boolean;
}

export const mapPersonalizedExercise = (
  exercise: PersonalizedWorkoutExercise,
  trainingPlanId?: number,
  completedExerciseKeys = new Set<string>(),
  lang = 'en'
): TrainingExercise => {
  const targetSets = exercise.sets;
  const targetReps = exercise.reps;
  // Hiển thị tên tiếng Việt nếu ngôn ngữ là vi và có bản dịch
  const displayName = lang === 'vi' && exercise.exerciseNameVi
    ? exercise.exerciseNameVi
    : exercise.exerciseName;

  return {
    id: exercise.id,
    name: displayName,
    // Bài giữ tư thế: reps là số GIÂY — hiển thị "3x30 giây" (giữ 'x' ASCII để
    // các chỗ fallback parse split('x') vẫn hoạt động).
    sets: exercise.timeBased ? `${targetSets}x${targetReps} giây` : `${targetSets}x${targetReps}`,
    muscle: exercise.targetMuscle || exercise.exercise?.primaryMuscle || exercise.difficulty || 'Training',
    videoUrl: exercise.videoUrl || exercise.exercise?.videoUrl,
    done: completedExerciseKeys.has(`${exercise.dayNumber}:${exercise.exerciseId}`),
    trainingPlanId,
    dayNumber: exercise.dayNumber,
    exerciseId: exercise.exerciseId,
    targetSets: exercise.sets,
    targetReps: exercise.reps,
    restTime: exercise.restTime,
    difficulty: exercise.difficulty || exercise.exercise?.difficultyLevel,
    equipment: exercise.exercise?.requiredEquipment,
    exerciseType: exercise.exercise?.exerciseType,
    estimatedCalories: exercise.estimatedCalories,
    timeBased: exercise.timeBased,
    imageUrl: exercise.exercise?.imageUrl,
    secondaryMuscles: exercise.exercise?.secondaryMuscles
      ? exercise.exercise.secondaryMuscles.split(',').map(s => s.trim()).filter(Boolean)
      : undefined,
    notes: exercise.notes,
    recommendedWeight: exercise.recommendedWeight,
  };
};

export const formatDuration = (seconds?: number) => {
  if (!seconds) return '60s';
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remain = seconds % 60;
  return remain ? `${minutes}m ${remain}s` : `${minutes}m`;
};

/** Đồng hồ m:ss cho màn đang tập / tổng kết. */
export const formatClock = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

/** YYYY-MM-DD theo giờ ĐỊA PHƯƠNG (formatDateKey dùng UTC nên lệch 1 ngày ở UTC+7 trước 7h sáng). */
export const localDateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export const formatDateKey = (date: Date) => date.toISOString().split('T')[0];

export const formatShortDate = (value?: string) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getDate()}/${date.getMonth() + 1}`;
};

export const sparklinePoints = (values: number[], width = 260, height = 88, pad = 10) => {
  if (!values.length) return '';
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  return values.map((value, index) => {
    const x = values.length === 1
      ? width / 2
      : pad + (index * (width - pad * 2)) / (values.length - 1);
    const y = height - pad - ((value - min) / span) * (height - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
};

export const difficultyTone = (difficulty?: string) => {
  const value = (difficulty || '').toLowerCase();
  if (value.includes('hard') || value.includes('advanced')) return 'text-orange-600 bg-orange-50 border-orange-200';
  if (value.includes('medium') || value.includes('intermediate')) return 'text-blue-600 bg-blue-50 border-blue-200';
  return 'text-emerald-600 bg-emerald-50 border-emerald-200';
};

/** Convert SNAKE_CASE enum values to Title Case for display. */
export const formatEnumLabel = (value?: string | null): string => {
  if (!value) return '';
  return value
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());
};

/** Dịch tên nhóm cơ sang tiếng Việt */
export const translateMuscle = (muscle: string): string => {
  const map: Record<string, string> = {
    'chest': 'Ngực', 'back': 'Lưng', 'shoulders': 'Vai', 'biceps': 'Tay trước (Biceps)',
    'triceps': 'Tay sau (Triceps)', 'core': 'Cơ bụng/lõi', 'quadriceps': 'Đùi trước',
    'hamstrings': 'Đùi sau', 'glutes': 'Mông', 'calves': 'Bắp chân',
    'full body': 'Toàn thân', 'obliques': 'Cơ chéo bụng', 'hip flexors': 'Cơ gấp hông',
    'lower back': 'Lưng dưới', 'upper back': 'Lưng trên', 'forearms': 'Cẳng tay',
    'rear delts': 'Vai sau', 'front deltoid': 'Vai trước', 'deltoid': 'Vai',
    'adductors': 'Cơ khép đùi', 'hip abductors': 'Cơ dạng hông', 'latissimus dorsi': 'Cơ lưng rộng',
    'thoracic spine': 'Cột sống ngực', 'mobility': 'Linh hoạt khớp',
  };
  return map[muscle.toLowerCase()] || muscle;
};

/** Dịch movement pattern sang tiếng Việt */
export const translateMovement = (pattern?: string): { label: string; desc: string } => {
  const map: Record<string, { label: string; desc: string }> = {
    'PUSH':  { label: 'Đẩy',        desc: 'Vận động đẩy — kích hoạt ngực, vai, tay sau' },
    'PULL':  { label: 'Kéo',        desc: 'Vận động kéo — kích hoạt lưng, tay trước' },
    'SQUAT': { label: 'Ngồi xổm',   desc: 'Vận động squat — kích hoạt đùi, mông' },
    'HINGE': { label: 'Gập hông',   desc: 'Vận động gập hông — kích hoạt mông, đùi sau' },
    'LUNGE': { label: 'Bước chân',  desc: 'Vận động đơn chân — cân bằng & sức mạnh' },
    'CORE':  { label: 'Cơ lõi',     desc: 'Tăng cường ổn định cột sống và cơ bụng' },
    'CARDIO':{ label: 'Tim mạch',   desc: 'Tăng nhịp tim, đốt calo, sức bền' },
    'MOBILITY':{ label: 'Linh hoạt', desc: 'Cải thiện tầm vận động khớp và dẻo dai' },
    'LOWER_ACCESSORY': { label: 'Hỗ trợ chi dưới', desc: 'Tăng cường cơ vùng chân' },
  };
  const key = (pattern || '').toUpperCase();
  return map[key] || { label: formatEnumLabel(pattern), desc: '' };
};

/** Tên plan hiển thị thân thiện — ẩn tên kỹ thuật/khóa định danh "... - User {id}". */
export const displayPlanName = (name?: string): string => {
  if (!name) return 'Kế hoạch tập cá nhân hóa';
  if (/neural protocol/i.test(name)) return 'Kế hoạch tập cá nhân hóa';
  const cleaned = name.replace(/\s*[-–]\s*User\s*\d+\s*$/i, '').trim();
  return cleaned || 'Kế hoạch tập cá nhân hóa';
};

/**
 * Trích YouTube video ID từ mọi dạng URL (embed / watch?v= / youtu.be).
 * Trả null nếu không phải link YouTube hợp lệ.
 */
export const youtubeId = (url?: string): string | null => {
  if (!url) return null;
  const m = url.match(/(?:youtube\.com\/(?:embed\/|watch\?v=)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : null;
};

/**
 * URL embed để dùng làm "ảnh động" minh họa động tác trong màn hình đang tập:
 * tự chạy, tắt tiếng, lặp lại, ẩn control — thay cho ảnh tĩnh.
 */
export const loopingDemoEmbed = (url?: string): string | null => {
  const id = youtubeId(url);
  if (!id) return null;
  return `https://www.youtube.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&controls=0&modestbranding=1&rel=0&playsinline=1&disablekb=1`;
};

/** Parse notes thô từ backend → { phase, benefit, tempo } */
export const parseNotes = (notes?: string): { muscle: string; phase: string; benefit: string; tempo: string; raw: string } => {
  if (!notes) return { muscle: '', phase: '', benefit: '', tempo: '', raw: '' };
  const muscleMatch = notes.match(/^\[([^\]]+)\]/);
  const tempoMatch = notes.match(/Tempo:\s*([\S]+)/i);
  const phasePatterns = ['Foundation phase', 'Strength phase', 'Endurance phase', 'Hypertrophy phase', 'Power phase', 'Recovery phase'];
  const phase = phasePatterns.find(p => notes.includes(p)) || '';
  const noMuscle = notes.replace(/^\[[^\]]+\]\s*/, '');
  const noPhase = noMuscle.replace(phase + '.', '').replace(phase, '').trim();
  const noTempo = noPhase.replace(/Tempo:\s*[\S]+\.?/i, '').trim();
  const benefit = noTempo.replace(/^Trains\s+/i, '').replace(/\.\s*$/, '').trim();
  return {
    muscle: muscleMatch ? muscleMatch[1] : '',
    phase: phase.replace(' phase', ''),
    benefit,
    tempo: tempoMatch ? tempoMatch[1] : '',
    raw: notes,
  };
};

export const planDurationDays = (plan: any, exercises: TrainingExercise[]) => {
  if (plan?.startDate && plan?.endDate) {
    const start = new Date(plan.startDate).getTime();
    const end = new Date(plan.endDate).getTime();
    if (!Number.isNaN(start) && !Number.isNaN(end) && end >= start) {
      return Math.floor((end - start) / 86400000) + 1;
    }
  }
  if (plan?.totalWeeks) return Number(plan.totalWeeks) * 7;
  return Math.max(...exercises.map(ex => ex.dayNumber || 1), 1);
};
