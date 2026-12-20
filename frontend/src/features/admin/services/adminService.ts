import { apiClient } from "@/lib/api/apiClient";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type {
  AdminOwnerDetail,
  AdminOwnerSummary,
  PlanRecord,
  SubscriptionPaymentRecord,
  SubscriptionPaymentStatus,
  SubscriptionRecord,
} from "@/types/admin";
import type { ApiSuccessResponse, PaginationMeta } from "@/types/api";

export interface PaginatedResult<T> {
  items: T[];
  meta: PaginationMeta;
}

export interface AssignSubscriptionInput {
  planId: string;
  state: "TRIAL" | "ACTIVE";
  startsAt?: string;
  endsAt?: string;
}

export interface VerifyPaymentInput {
  decision: "VERIFIED" | "REJECTED";
  rejectionReason?: string;
}

export const adminService = {
  async listOwners(params: {
    page?: number;
    limit?: number;
  } = {}): Promise<PaginatedResult<AdminOwnerSummary>> {
    const response = await apiClient.get<
      ApiSuccessResponse<AdminOwnerSummary[]>
    >(API_ENDPOINTS.ADMIN.OWNERS, { params });
    return {
      items: response.data.data,
      meta: response.data.meta ?? {
        page: params.page ?? 1,
        limit: params.limit ?? 20,
        total: response.data.data.length,
        totalPages: 1,
      },
    };
  },

  async getOwnerDetail(id: string): Promise<AdminOwnerDetail> {
    const response = await apiClient.get<
      ApiSuccessResponse<{ owner: AdminOwnerDetail }>
    >(API_ENDPOINTS.ADMIN.OWNER_DETAIL(id));
    return response.data.data.owner;
  },

  async assignOwnerSubscription(
    ownerId: string,
    input: AssignSubscriptionInput
  ): Promise<SubscriptionRecord> {
    const response = await apiClient.post<
      ApiSuccessResponse<{ subscription: SubscriptionRecord }>
    >(API_ENDPOINTS.ADMIN.ASSIGN_SUBSCRIPTION(ownerId), input);
    return response.data.data.subscription;
  },

  async listSubscriptionPayments(params: {
    status?: SubscriptionPaymentStatus;
    page?: number;
    limit?: number;
  } = {}): Promise<PaginatedResult<SubscriptionPaymentRecord>> {
    const response = await apiClient.get<
      ApiSuccessResponse<SubscriptionPaymentRecord[]>
    >(API_ENDPOINTS.ADMIN.SUBSCRIPTION_PAYMENTS, { params });
    return {
      items: response.data.data,
      meta: response.data.meta ?? {
        page: params.page ?? 1,
        limit: params.limit ?? 20,
        total: response.data.data.length,
        totalPages: 1,
      },
    };
  },

  async verifySubscriptionPayment(
    paymentId: string,
    input: VerifyPaymentInput
  ): Promise<{
    payment: SubscriptionPaymentRecord;
    subscription: SubscriptionRecord | null;
  }> {
    const response = await apiClient.post<
      ApiSuccessResponse<{
        payment: SubscriptionPaymentRecord;
        subscription: SubscriptionRecord | null;
      }>
    >(API_ENDPOINTS.ADMIN.VERIFY_PAYMENT(paymentId), input);
    return response.data.data;
  },

  async listPlans(): Promise<PlanRecord[]> {
    const response = await apiClient.get<
      ApiSuccessResponse<{ plans: PlanRecord[] }>
    >(API_ENDPOINTS.SUBSCRIPTIONS.PLANS);
    return response.data.data.plans;
  },
};
