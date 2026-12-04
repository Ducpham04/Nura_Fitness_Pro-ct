import { apiClient } from './apiClient';
import { API_ENDPOINTS } from '../config/api';

export interface AiUsageInfo {
  packageCode: string;
  packageName: string;
  quota: number;       // -1 = unlimited
  used: number;
  remaining: number;   // -1 = unlimited
  isUnlimited: boolean;
  resetAt: string | null;
  packageExpiresAt: string | null;
  // Swap limits
  exerciseSwapUsed: number;
  exerciseSwapLimit: number;    // -1 = unlimited
  exerciseSwapRemaining: number;
  mealSwapUsed: number;
  mealSwapLimit: number;        // -1 = unlimited
  mealSwapRemaining: number;
}

export interface AiPackage {
  id: number;
  code: string;
  name: string;
  aiQuota: number;
  priceVnd: number;
  durationDays: number;
  isActive: boolean;
  sortOrder: number;
  /** Số lần ghi bữa ăn mỗi ngày; -1 = không giới hạn (DEC-03: gói miễn phí 6) */
  maxNutritionLogPerDay?: number;
}

export interface AiTransaction {
  id: number;
  userId: number;
  userName?: string;
  type: string;
  amount: number;
  points?: number | null;
  reference?: string | null;
  status: string;
  description?: string | null;
  createdAt: string;
}

export interface PromoValidation {
  valid: boolean;
  discountPercent: number;
  bonusCredits: number;
  description: string;
}

export const aiUsageService = {
  /** Lấy thông tin lượt AI của user hiện tại */
  getMyUsage: (userId: number) =>
    apiClient.get<AiUsageInfo>(API_ENDPOINTS.AI_USAGE.ME, {
      headers: { userId: userId.toString() },
    }),

  /** Danh sách gói AI (public, không cần auth) */
  listPackages: () =>
    apiClient.get<AiPackage[]>(API_ENDPOINTS.AI_PACKAGES.LIST, { skipAuth: true }),

  /** Bắt đầu thanh toán VNPay để nâng cấp gói */
  subscribe: (userId: number, packageId: number, promoCode?: string, returnUrl?: string) =>
    apiClient.post<{ paymentUrl?: string; method: string; packageCode: string; txnRef?: string; message?: string; amount?: number }>(
      API_ENDPOINTS.AI_PACKAGES.SUBSCRIBE(packageId),
      { promoCode, returnUrl },
      { headers: { userId: userId.toString() } }
    ),

  /** Validate mã khuyến mãi */
  validatePromo: (userId: number, code: string, packageId?: number) =>
    apiClient.post<PromoValidation>(
      API_ENDPOINTS.AI_PACKAGES.VALIDATE_PROMO,
      { code, packageId },
      { headers: { userId: userId.toString() } }
    ),

  /** Lịch sử giao dịch của user hiện tại, mới nhất trước */
  getMyTransactions: async (userId: number) => {
    const res = await apiClient.get<{ success: boolean; data?: AiTransaction[]; message?: string }>(
      '/my/transactions',
      { headers: { userId: userId.toString() } }
    );
    if (!res.success) return { success: false, data: [] as AiTransaction[], error: res.error };
    const body = res.data;
    return {
      success: body?.success !== false,
      data: Array.isArray(body?.data) ? body.data : [],
      message: body?.message,
    };
  },
};
