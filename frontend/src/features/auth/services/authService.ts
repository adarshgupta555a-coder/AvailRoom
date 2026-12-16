import { apiClient } from "@/lib/api/apiClient";
import { API_ENDPOINTS } from "@/lib/api/endpoints";
import type { ApiSuccessResponse } from "@/types/api";
import type {
  AuthSessionData,
  LoginCredentials,
  LoginResponseData,
  RegisterOwnerCredentials,
} from "@/types/auth";

export const authService = {
  async register(
    credentials: RegisterOwnerCredentials
  ): Promise<LoginResponseData> {
    const response = await apiClient.post<ApiSuccessResponse<LoginResponseData>>(
      API_ENDPOINTS.AUTH.REGISTER,
      credentials
    );
    return response.data.data;
  },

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
};
