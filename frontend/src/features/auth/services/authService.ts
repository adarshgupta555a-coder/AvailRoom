import { apiClient } from "@/lib/api/apiClient";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type { ApiSuccessResponse } from "@/types/api";
import type {
  AuthSessionData,
  LoginCredentials,
  LoginResponseData,
} from "@/types/auth";

export const authService = {
  async login(credentials: LoginCredentials): Promise<LoginResponseData> {
    const response = await apiClient.post<ApiSuccessResponse<LoginResponseData>>(
      API_ENDPOINTS.AUTH.LOGIN,
      credentials
    );
    return response.data.data;
  },

  async me(): Promise<AuthSessionData> {
    const response = await apiClient.get<ApiSuccessResponse<AuthSessionData>>(
      API_ENDPOINTS.AUTH.ME
    );
    return response.data.data;
  },

  async logout(): Promise<void> {
    await apiClient.post(API_ENDPOINTS.AUTH.LOGOUT);
  },

  async changePassword(payload: {
    currentPassword: string;
    newPassword: string;
  }): Promise<{ message: string }> {
    const response = await apiClient.post<
      ApiSuccessResponse<{ message?: string }>
    >(API_ENDPOINTS.AUTH.CHANGE_PASSWORD, payload);
    return {
      message:
        response.data.message ??
        response.data.data?.message ??
        "Password updated successfully",
    };
  },

  async forgotPassword(payload: {
    identifier: string;
  }): Promise<{ message: string }> {
    const response = await apiClient.post<
      ApiSuccessResponse<{ message?: string }>
    >(API_ENDPOINTS.AUTH.FORGOT_PASSWORD, payload);
    return {
      message:
        response.data.message ??
        response.data.data?.message ??
        "If an account exists, a reset token has been dispatched.",
    };
  },

  async resetPassword(payload: {
    token: string;
    newPassword: string;
  }): Promise<{ message: string }> {
    const response = await apiClient.post<
      ApiSuccessResponse<{ message?: string }>
    >(API_ENDPOINTS.AUTH.RESET_PASSWORD, payload);
    return {
      message:
        response.data.message ??
        response.data.data?.message ??
        "Password has been reset successfully.",
    };
  },
};
