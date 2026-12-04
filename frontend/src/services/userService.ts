// User Service - Java Backend API
import { apiClient } from './apiClient';
import { API_ENDPOINTS } from '../config/api';
import type { ApiResponse } from '../types';

/**
 * Lỗi khi lưu hồ sơ. Backend `/user/profile/body` và `/user/health-profile`
 * trả HTTP 200 kèm `{ success: false, message }` khi lỗi, nên phải kiểm tra cả
 * `response.success` (HTTP) lẫn `success` trong body.
 */
export class ProfileSaveError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProfileSaveError';
  }
}

/** Body chung của NotificationResponse phía backend. */
interface SaveEnvelope {
  success?: boolean;
  message?: string;
  data?: unknown;
}

function profileSaveErrorMessage(response: ApiResponse<SaveEnvelope>): string {
  const err = response.error;
  if (err?.code === 'NETWORK_ERROR') return 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.';
  if (err?.code === 'SESSION_EXPIRED') return err.message;
  const status = Number(/^HTTP_(\d{3})$/.exec(err?.code ?? '')?.[1]);
  if (status >= 500) return 'Máy chủ đang gặp sự cố, chưa lưu được hồ sơ. Vui lòng thử lại.';
  // Câu tiếng Việt từ backend thì giữ; câu kỹ thuật ("Error: ...", lỗi SQL,
  // câu tiếng Anh) thì thay, tránh lộ chi tiết nội bộ.
  const msg = (err?.message ?? response.data?.message ?? '').trim();
  if (msg && /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i.test(msg) && !/^error\b|exception|sql/i.test(msg)) return msg;
  if (status === 400) return 'Thông tin hồ sơ chưa hợp lệ, vui lòng kiểm tra lại.';
  return 'Chưa lưu được hồ sơ. Vui lòng thử lại.';
}

/**
 * Ném ProfileSaveError trừ khi backend xác nhận rõ `success: true`. HTTP 200
 * không phải JSON (proxy/SPA trả index.html) cũng tính là chưa lưu được.
 */
function ensureSaved(response: ApiResponse<SaveEnvelope>): SaveEnvelope | undefined {
  const body = response.data;
  if (!response.success || body?.success !== true) {
    throw new ProfileSaveError(profileSaveErrorMessage(response));
  }
  return body;
}

/** Kết quả tải hồ sơ cơ thể: có hồ sơ / chưa có (API trả lời thành công) / lỗi tải. */
export type BodyProfileLoadResult =
  | { status: 'ok'; profile: UserBodyProfile }
  | { status: 'empty' }
  | { status: 'error' };

export interface UserStats {
  totalWorkouts: number;
  completedChallenges: number;
  currentStreak: number;
  totalPoints: number;
  caloriesBurned: number;
  caloriesConsumed: number;
  dailyBudget: number;
  spentToday: number;
}
export interface UserBodyProfile {
  height: number;
  weight: number;
  bodyFat: number;
  muscleMass: number;
  age: number;
  gender: string;
  experienceLevel: string;
  goal: string;
  injuryNotes: string;
  /** STD-01 (H1): tự khai ở onboarding. */
  pregnantOrBreastfeeding?: boolean;
  chronicCondition?: boolean;
  /** Do backend tính: dưới 18 tuổi / mang thai, cho con bú / bệnh mạn tính → chỉ giữ cân. */
  medicalCaution?: boolean;
}

export interface BodyMetricPoint {
  weightKg?: number;
  bmi?: number;
  bodyFatPct?: number;
  recordedAt?: string;
}

export interface DashboardData {
  userSummary: {
    id: number;
    fullName: string;
    avatarUrl?: string;
    level: number;
    currentExp: number;
    nextLevelExp: number;
    streakDays: number;
    /** Số ngày (giờ VN) có tập xong, ghi bữa hoặc hoàn thành thử thách — QA-25 */
    totalActiveDays?: number;
  };
  stats: {
    caloriesConsumed: number;
    caloriesGoal: number;
    caloriesBurned: number;
    proteinConsumed: number;
    proteinGoal: number;
    carbsConsumed: number;
    carbsGoal: number;
    fatConsumed: number;
    fatGoal: number;
    waterConsumed: number;
    waterGoal: number;
    budgetRemaining: number;
    budgetLimit: number;
    // ── Mới ──
    completedWorkoutsToday: number;
    scheduledWorkoutsToday: number;
    workoutsThisWeek: number;
    workoutsWeeklyGoal: number;
    activePlanProgress: number;
  };
  todayWorkouts: WorkoutItem[];
  recentActivities: {
    type: string;
    title: string;
    value: string;
    date: string;
  }[];
  recovery: {
    sleepHours: number;
    sleepGoal: number;
    hrv: number;
    restingHR: number;
    energyLevel: number;
    recommendation: string;
  };
  budgetBreakdown: {
    category: string;
    amount: number;
    color: string;
  }[];
  aiSuggestion: string | null;
  weeklyTrend: { label: string; date: string; calories: number }[];
  mealsLogged: {
    total: number;
    goal: number;
    byType: { type: string; done: number; goal: number }[];
  } | null;
  achievements: { title: string; desc: string; icon: string }[];
  weeklyGoals: { label: string; progress: string; done: boolean }[];
}

export interface WorkoutItem {
  id: number;
  name: string;
  sets: string;
  done: boolean;
  imageUrl?: string;
  muscle?: string;
  equipment?: string;
  estimatedCalories?: number;
}

// BE response shapes
interface FullProfileResponse {
  profile: {
    id: number;
    username: string;
    email: string;
    avatar?: string;
    joinDate: string;
    currentStreak: number;
  };
  stats: {
    aiScore: number;
    challengesCompleted: number;
    totalWorkouts: number;
    currentStreak: number;
  };
  activity: {
    totalCaloriesBurned: number;
    totalMinutes: number;
    favoriteWorkout: string;
  };
  weeklyStats?: {
    totalCaloriesBurned?: number;
    totalMinutes?: number;
  };
  achievements?: {
    name?: string;
    icon?: string;
    color?: string;
  }[];
  goals?: {
    dailyCalories?: number;
    protein?: number;
    carbs?: number;
    fat?: number;
    weeklyWorkouts?: number;
    water?: number;
    [key: string]: unknown;
  };
}

interface BudgetHistoryItem {
  btId: number;
  trackingDate: string;
  dailyBudget: number;
  totalSpent: number;
  weeklyBudget: number;
  weeklySpent: number;
  aiEstimatedCost: number;
  actualSpend: number;
}

interface TrainingLogItem {
  dtlId: number;
  trainingDate: string;
  dayNumber: number;
  status: string;
  exerciseId?: number;
  exerciseName?: string;
  /** QA-24: tên tiếng Việt của bài tập (null nếu chưa có) */
  exerciseNameVi?: string | null;
  exerciseType?: string;
  challengeName?: string;
  challengeTitle?: string;
  videoUrl?: string;
  targetSets?: number;
  targetReps?: number;
  actualDurationMinutes: number;
  caloriesBurned: number;
  setsCompleted: number;
  repsCompleted: number;
  score: number;
  challenge?: {
    id: number;
    title: string;
    exerciseType: string;
    minReps: number;
    maxReps: number;
  };
}

interface NotificationResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
}

function unwrapNotificationResponse<T>(response: ApiResponse<NotificationResponse<T>>): ApiResponse<T> {
  if (!response.success) {
    return {
      success: false,
      error: response.error,
      message: response.message,
    };
  }

  const payload = response.data;
  if (!payload || typeof payload.success !== 'boolean') {
    return { success: true, data: payload as T };
  }

  if (!payload.success) {
    return {
      success: false,
      message: payload.message,
      error: {
        code: 'BACKEND_ERROR',
        message: payload.message || 'Request failed',
        timestamp: new Date().toISOString(),
      },
    };
  }

  return {
    success: true,
    data: payload.data,
    message: payload.message,
  };
}

class UserService {
  // Get full profile from BE
  async getFullProfile(userId: number): Promise<FullProfileResponse | null> {
    const response = await apiClient.get<FullProfileResponse>(API_ENDPOINTS.USER.FULL_PROFILE(userId));
    return response.success ? response.data || null : null;
  }

  // Get all fitness goals from BE
  async getGoals(): Promise<ApiResponse<any>> {
    return await apiClient.get<any>('/goals');
  }

  // ── Tự quản lý tài khoản ──────────────────────────────────────────────────
  /** Đổi tên hiển thị / email. Trả { ok, message }. */
  updateMyProfile = async (payload: { fullName?: string; email?: string }): Promise<{ ok: boolean; message?: string }> => {
    const res = await apiClient.put<any>('/user/account/profile', payload);
    return { ok: res.success, message: res.success ? 'Cập nhật thành công' : res.error?.message };
  };

  /** Đổi mật khẩu — yêu cầu mật khẩu hiện tại. Trả { ok, message }. */
  changePassword = async (currentPassword: string, newPassword: string): Promise<{ ok: boolean; message?: string }> => {
    const res = await apiClient.put<any>('/user/account/password', { currentPassword, newPassword });
    const body = res.data as any;
    return { ok: res.success, message: res.success ? (body?.message || 'Đổi mật khẩu thành công') : res.error?.message };
  };

  /** Tự vô hiệu hoá tài khoản (xoá mềm). Trả { ok, message }. */
  deactivateMyAccount = async (): Promise<{ ok: boolean; message?: string }> => {
    const res = await apiClient.delete<any>('/user/account');
    const body = res.data as any;
    return { ok: res.success, message: res.success ? (body?.message || 'Đã vô hiệu hoá tài khoản') : res.error?.message };
  };

  /**
   * DEC-02b: xoá vĩnh viễn tài khoản và dữ liệu cá nhân. `confirmation` là "XOÁ" hoặc email tài khoản.
   * 400 trả `message` của máy chủ (VD: xác nhận sai, tài khoản quản trị). Trả { ok, message }.
   */
  eraseMyAccount = async (confirmation: string): Promise<{ ok: boolean; message?: string }> => {
    const res = await apiClient.post<{ success?: boolean; message?: string }>('/user/account/erase', { confirmation });
    if (res.success) return { ok: true, message: res.data?.message || 'Đã xoá vĩnh viễn tài khoản' };
    const code = res.error?.code ?? '';
    // Chỉ hiện nguyên văn câu của máy chủ cho 400 (xác nhận sai, tài khoản quản trị) và hết phiên;
    // mất mạng/403/404/5xx thì câu tiếng Việt chung để không lộ chữ tiếng Anh.
    if ((code === 'HTTP_400' || code === 'SESSION_EXPIRED') && res.error?.message) {
      return { ok: false, message: res.error.message };
    }
    return { ok: false, message: 'Chưa xoá được tài khoản do lỗi mạng hoặc máy chủ. Hãy thử lại sau.' };
  };


  postBodyProfile = async (bodyProfile: UserBodyProfile): Promise<UserBodyProfile | null> => {
    const response = await apiClient.post<UserBodyProfile>(API_ENDPOINTS.USER.BODY_PROFILE, bodyProfile);
    return response.success ? response.data || null : null;
  };

  /**
   * Lưu hồ sơ cơ thể và ném ProfileSaveError khi thất bại (khác postBodyProfile
   * vốn trả null). Dùng cho luồng cần báo lỗi thật: onboarding, sửa hồ sơ.
   * Chỉ gửi trường có giá trị — không gửi 0 thay cho số đo chưa có.
   */
  saveBodyProfile = async (payload: Partial<UserBodyProfile> & { activityLevel?: string; targetBudgetPerDay?: number }): Promise<SaveEnvelope | undefined> => {
    const response = await apiClient.post<SaveEnvelope>(API_ENDPOINTS.USER.BODY_PROFILE, payload);
    return ensureSaved(response);
  };

  /** Lưu hồ sơ sức khoẻ, ném ProfileSaveError khi thất bại. */
  saveHealthProfile = async (payload: Record<string, unknown>): Promise<SaveEnvelope | undefined> => {
    const response = await apiClient.post<SaveEnvelope>(API_ENDPOINTS.HEALTH.PROFILE, payload);
    return ensureSaved(response);
  };

  /**
   * Tải hồ sơ cơ thể và phân biệt rõ "chưa có hồ sơ" với "không tải được".
   * Backend trả HTTP 200 + `{success:false, message:"Body profile not found"}` khi
   * người dùng chưa onboarding, và cũng HTTP 200 + `{success:false, message:"Error…"}`
   * khi lỗi phía máy chủ — chỉ trường hợp đầu (hoặc HTTP 404) mới là `empty`.
   * Lỗi mạng, 5xx, timeout, phản hồi lạ → `error`, để màn hình không đẩy người
   * dùng cũ về onboarding và ghi đè hồ sơ thật (QA-02).
   */
  loadBodyProfile = async (): Promise<BodyProfileLoadResult> => {
    const response = await apiClient.get<unknown>(API_ENDPOINTS.USER.BODY_PROFILE);
    if (!response.success) {
      if (response.error?.code === 'HTTP_404') return { status: 'empty' };
      return { status: 'error' };
    }
    const body = response.data;
    if (!body || typeof body !== 'object') return { status: 'error' };
    const env = body as { success?: unknown; message?: unknown; data?: unknown };
    if (env.success === false) {
      const msg = typeof env.message === 'string' ? env.message : '';
      return msg.trim().toLowerCase() === 'body profile not found' ? { status: 'empty' } : { status: 'error' };
    }
    const profile = env.success === true ? env.data : body;
    if (!profile || typeof profile !== 'object') {
      // success:true mà không có data: API đã trả lời thành công → coi là chưa có hồ sơ.
      return env.success === true ? { status: 'empty' } : { status: 'error' };
    }
    return { status: 'ok', profile: profile as UserBodyProfile };
  };

  getBodyProfile = async (): Promise<UserBodyProfile | null> => {
    const response = await apiClient.get<any>(API_ENDPOINTS.USER.BODY_PROFILE);
    if (!response.success) return null;
    const body = response.data as any;
    // Backend bọc trong NotificationResponse { success, message, data } → lấy inner data
    return (body?.data ?? body) || null;
  };

  postHealthProfile = async (healthProfile: any): Promise<any | null> => {
    const response = await apiClient.post<any>(API_ENDPOINTS.HEALTH.PROFILE, healthProfile);
    return response.success ? response.data || null : null;
  };

  getHealthProfile = async (): Promise<any | null> => {
    const response = await apiClient.get<any>(API_ENDPOINTS.HEALTH.PROFILE);
    return response.success ? response.data || null : null;
  };

  postBudgetTrack = async (userId: number, payload: { date: string; actualSpent: number; dailyBudget?: number; itemsJson?: string; notes?: string }): Promise<any | null> => {
    const response = await apiClient.post<any>(API_ENDPOINTS.BUDGET.TRACK(userId), payload);
    return response.success ? response.data || null : null;
  };

  updateBudgetLimit = async (_userId: number, limit: number): Promise<boolean> => {
    // Persist budget limit in the user's body profile
    const response = await apiClient.post<SaveEnvelope>(API_ENDPOINTS.USER.BODY_PROFILE, { targetBudgetPerDay: limit });
    // Backend trả HTTP 200 + { success: false } khi lỗi → kiểm tra cả body
    return response.success && response.data?.success === true;
  };

  postInventoryAdd = async (userId: number, payload: { foodName: string; quantityGrams: number; unit: string; expiryDate?: string; foodId?: number }): Promise<any | null> => {
    const response = await apiClient.post<any>(`/inventory/${userId}/add`, payload);
    return response.success ? response.data || null : null;
  };

  postInventoryReplace = async (userId: number, items: { foodName: string; quantityGrams: number; unit: string; expiryDate?: string; foodId?: number }[]): Promise<any | null> => {
    const response = await apiClient.post<any>(`/inventory/${userId}/replace`, { items });
    return response.success ? response.data || null : null;
  };

  // Fetch today's budget data
  async getTodayBudget(userId: number): Promise<{ dailyBudget: number; spentToday: number } | null> {
    try {
      const today = new Date().toISOString().split('T')[0];
      const startDate = today;
      const endDate = today;
      const response = await apiClient.get<BudgetHistoryItem[]>(
        `${API_ENDPOINTS.BUDGET.HISTORY(userId)}?startDate=${startDate}&endDate=${endDate}`
      );
      if (response.success && response.data && response.data.length > 0) {
        const todayBudget = response.data[0];
        return {
          dailyBudget: todayBudget.dailyBudget || todayBudget.aiEstimatedCost || 80000,
          spentToday: todayBudget.totalSpent || todayBudget.actualSpend || 0,
        };
      }
    } catch (e) {
      console.warn('[UserService] Budget fetch failed:', e);
    }
    return null;
  }

  // AI Generation
  async generateAiMealPlan(userId: number, request: any): Promise<ApiResponse<any>> {
    const response = await apiClient.post<NotificationResponse<any>>(API_ENDPOINTS.AI.GENERATE_MEAL, request, {
      headers: { 'userId': userId.toString() }
    });
    return unwrapNotificationResponse(response);
  }

  async generateAiWorkoutPlan(userId: number, request: any = {}): Promise<ApiResponse<any>> {
    const response = await apiClient.post<NotificationResponse<any>>(API_ENDPOINTS.AI.GENERATE_WORKOUT, request, {
      headers: { 'userId': userId.toString() }
    });
    return unwrapNotificationResponse(response);
  }

  // Fetch today's training logs  
  async getTodayWorkouts(userId: number): Promise<WorkoutItem[]> {
    try {
      // Try to get user's active training plan first
      const trainingResp = await apiClient.get<{ success?: boolean; data?: unknown[] }>(
        API_ENDPOINTS.TRAINING.USER_TRAINING(userId)
      );

      if (trainingResp.success && trainingResp.data) {
        // Find active user training
        const trainings = Array.isArray(trainingResp.data) ? trainingResp.data :
          (trainingResp.data as { data?: unknown[] })?.data || [];

        if (Array.isArray(trainings) && trainings.length > 0) {
          const activeTraining = trainings.find(
            (t: Record<string, unknown>) => t.status === 'ACTIVE' || t.status === 'active' || t.status === 'IN_PROGRESS'
          ) || trainings[0];

          const planId = (activeTraining as Record<string, unknown>).trainingPlanId ||
            ((activeTraining as Record<string, unknown>).trainingPlan as Record<string, unknown>)?.id;

          if (planId) {
            const logsResp = await apiClient.get<{ success?: boolean; data?: TrainingLogItem[] }>(
              API_ENDPOINTS.TRAINING.DAILY_LOGS_BY_PLAN(Number(planId))
            );

            if (logsResp.success && logsResp.data) {
              const logs: TrainingLogItem[] = Array.isArray(logsResp.data) ? logsResp.data :
                (logsResp.data as { data?: TrainingLogItem[] })?.data || [];

              // Filter for today or upcoming exercises
              const today = new Date().toISOString().split('T')[0];
              const todayLogs = logs.filter((l: TrainingLogItem) =>
                l.trainingDate === today || l.status === 'NOT_STARTED' || l.status === 'not_started' || l.status === 'IN_PROGRESS' || l.status === 'in_progress'
              ).slice(0, 6);

              if (todayLogs.length > 0) {
                return todayLogs.map((log: TrainingLogItem) => ({
                  id: log.dtlId,
                  name: log.exerciseNameVi || log.exerciseName || log.challengeTitle || log.challengeName || log.challenge?.title || `Day ${log.dayNumber} Exercise`,
                  sets: log.setsCompleted
                    ? `${log.setsCompleted}x${log.repsCompleted || 0}`
                    : log.targetSets && log.targetReps
                      ? `${log.targetSets}x${log.targetReps}`
                      : `${log.challenge?.minReps || 10}-${log.challenge?.maxReps || 15} reps`,
                  done: log.status === 'COMPLETED' || log.status === 'completed',
                  imageUrl: log.videoUrl,
                }));
              }
            }
          }
        }
      }
    } catch (e) {
      console.warn('[UserService] Training logs fetch failed:', e);
    }
    return [];
  }

  // Get full dashboard data - calls the specialized customer dashboard endpoint
  async getDashboardData(userId: number): Promise<ApiResponse<DashboardData>> {
    try {
      const response = await apiClient.get<any>(API_ENDPOINTS.USER.DASHBOARD(userId));
      
      if (response.success && response.data) {
        // Map the backend structure to our FE structure
        const data = response.data;
        return {
          success: true,
          data: {
            userSummary: data.user,
            stats: {
              caloriesConsumed: Number(data.stats?.caloriesConsumed ?? 0),
              caloriesGoal: Number(data.stats?.caloriesGoal ?? 2000),
              caloriesBurned: Number(data.stats?.caloriesBurned ?? 0),
              proteinConsumed: Number(data.stats?.proteinConsumed ?? 0),
              proteinGoal: Number(data.stats?.proteinGoal ?? 150),
              carbsConsumed: Number(data.stats?.carbsConsumed ?? 0),
              carbsGoal: Number(data.stats?.carbsGoal ?? 250),
              fatConsumed: Number(data.stats?.fatConsumed ?? 0),
              fatGoal: Number(data.stats?.fatGoal ?? 70),
              waterConsumed: Number(data.stats?.waterConsumed ?? 0),
              waterGoal: Number(data.stats?.waterGoal ?? 2.5),
              budgetRemaining: Number(data.stats?.budgetRemaining ?? 80000),
              budgetLimit: Number(data.stats?.budgetLimit ?? 80000),
              completedWorkoutsToday: Number(data.stats?.completedWorkoutsToday ?? 0),
              scheduledWorkoutsToday: Number(data.stats?.scheduledWorkoutsToday ?? 0),
              workoutsThisWeek: Number(data.stats?.workoutsThisWeek ?? 0),
              workoutsWeeklyGoal: Number(data.stats?.workoutsWeeklyGoal ?? 0), // 0 = chưa có lịch tập (QA-30)
              activePlanProgress: Number(data.stats?.activePlanProgress ?? 0),
            },
            todayWorkouts: (Array.isArray(data.todayWorkouts) ? data.todayWorkouts : []).map((w: any) => ({
              id: w.id,
              name: w.title || w.name || 'Bài tập',
              sets: w.sets || '—',
              done: w.isCompleted || w.done || false,
              imageUrl: w.imageUrl,
              muscle: w.muscle,
              equipment: w.equipment,
              estimatedCalories: w.estimatedCalories,
            })),
            recentActivities: Array.isArray(data.recentActivities) ? data.recentActivities : [],
            recovery: {
              // Không bịa số: backend trả null khi chưa có dữ liệu thật → 0/'' để UI hiện "—"
              sleepHours: Number(data.recovery?.sleepHours ?? 0),
              sleepGoal: Number(data.recovery?.sleepGoal ?? 8),
              hrv: data.recovery?.hrv ?? 0,
              restingHR: data.recovery?.restingHR ?? 0,
              energyLevel: data.recovery?.energyLevel ?? 0,
              recommendation: data.recovery?.recommendation ?? '',
            },
            budgetBreakdown: data.budgetBreakdown || [],
            aiSuggestion: data.aiSuggestion || null,
            weeklyTrend: Array.isArray(data.weeklyTrend)
              ? data.weeklyTrend.map((p: any) => ({
                  label: String(p.label ?? ''),
                  date: String(p.date ?? ''),
                  calories: Number(p.calories ?? 0),
                }))
              : [],
            mealsLogged: data.mealsLogged
              ? {
                  total: Number(data.mealsLogged.total ?? 0),
                  goal: Number(data.mealsLogged.goal ?? 0),
                  byType: Array.isArray(data.mealsLogged.byType)
                    ? data.mealsLogged.byType.map((m: any) => ({
                        type: String(m.type ?? ''),
                        done: Number(m.done ?? 0),
                        goal: Number(m.goal ?? 0),
                      }))
                    : [],
                }
              : null,
            achievements: Array.isArray(data.achievements)
              ? data.achievements.map((a: any) => ({
                  title: String(a.title ?? ''),
                  desc: String(a.desc ?? ''),
                  icon: String(a.icon ?? ''),
                }))
              : [],
            weeklyGoals: Array.isArray(data.weeklyGoals)
              ? data.weeklyGoals.map((g: any) => ({
                  label: String(g.label ?? ''),
                  progress: String(g.progress ?? ''),
                  done: Boolean(g.done),
                }))
              : [],
          }
        };
      }

      return {
        success: false,
        error: response.error || {
          code: 'FETCH_ERROR',
          message: 'Failed to load dashboard data',
          timestamp: new Date().toISOString(),
        }
      };
    } catch (err) {
      return {
        success: false,
        error: {
          code: 'NETWORK_ERROR',
          message: err instanceof Error ? err.message : 'Failed to load dashboard',
          timestamp: new Date().toISOString(),
        },
      };
    }
  }

  /**
   * Lịch sử chỉ số cơ thể (cân nặng, BMI, % mỡ) theo thời gian.
   * Dùng cho biểu đồ xu hướng trên Dashboard. Trả mảng rỗng nếu chưa có dữ liệu.
   */
  async getBodyMetricHistory(): Promise<BodyMetricPoint[]> {
    try {
      const res = await apiClient.get<any>(API_ENDPOINTS.HEALTH.BODY_METRIC);
      const raw = res.data;
      const list = Array.isArray(raw) ? raw : (raw?.data ?? raw?.content ?? []);
      if (!Array.isArray(list)) return [];
      return list
        .map((m: any): BodyMetricPoint => ({
          weightKg: m.weightKg != null ? Number(m.weightKg) : undefined,
          bmi: m.bmi != null ? Number(m.bmi) : undefined,
          bodyFatPct: m.bodyFatPct != null ? Number(m.bodyFatPct) : undefined,
          recordedAt: m.recordedAt || m.createdAt || '',
        }))
        .filter((m: BodyMetricPoint) => m.recordedAt && m.weightKg != null)
        .sort((a: BodyMetricPoint, b: BodyMetricPoint) =>
          (a.recordedAt || '').localeCompare(b.recordedAt || ''));
    } catch {
      return [];
    }
  }

  /**
   * Ghi 1 bản đo thể trạng mới (check-in). Backend tự tính BMI/BMR/TDEE và set recordedAt.
   * Chỉ `weightKg` là bắt buộc; chiều cao/tuổi/giới lấy từ hồ sơ.
   */
  async createBodyMetric(payload: {
    weightKg: number; bodyFatPct?: number; waistCm?: number; hipCm?: number; heightCm?: number;
  }): Promise<boolean> {
    try {
      const res = await apiClient.post<any>(API_ENDPOINTS.HEALTH.BODY_METRIC, payload);
      const body = res.data as any;
      return res.success && body?.success !== false;
    } catch {
      return false;
    }
  }

  async applyReferralCode(code: string): Promise<{
    success: boolean;
    message: string;
    bonusCredits: number;
    referrerName: string;
  } | null> {
    try {
      const res = await apiClient.post<any>(API_ENDPOINTS.REFERRAL.APPLY, { referralCode: code });
      return res.success ? res.data || null : null;
    } catch {
      return null;
    }
  }

  async getReferralInfo(): Promise<{
    referralCode: string;
    referralCount: number;
    creditsEarned: number;
    currentPackage: string;
    referralsUntilPlus: number;
    referralsUntilPro: number;
    plusUnlocked: boolean;
    proUnlocked: boolean;
  } | null> {
    try {
      const res = await apiClient.get<any>(API_ENDPOINTS.REFERRAL.MY_INFO);
      return res.success ? res.data || null : null;
    } catch {
      return null;
    }
  }
}

export const userService = new UserService();
