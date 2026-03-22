import { api, setAuthToken, setRefreshToken, clearAuthToken } from "@/lib/api";
import type { APIResponse, User } from "@/types";

interface LoginRequest {
  email: string;
  password: string;
}

interface SignupRequest {
  email: string;
  password: string;
  display_name: string;
  organization_name: string;
}

interface AuthResponse {
  access_token: string;
  refresh_token: string;
  user: User;
}

export const authService = {
  async login(data: LoginRequest): Promise<AuthResponse> {
    const res = await api.post<APIResponse<AuthResponse>>("/auth/login", data, {
      skipAuth: true,
    });
    setAuthToken(res.data.access_token);
    setRefreshToken(res.data.refresh_token);
    return res.data;
  },

  async signup(data: SignupRequest): Promise<AuthResponse> {
    const res = await api.post<APIResponse<AuthResponse>>("/auth/signup", data, {
      skipAuth: true,
    });
    setAuthToken(res.data.access_token);
    setRefreshToken(res.data.refresh_token);
    return res.data;
  },

  async logout(): Promise<void> {
    try {
      await api.post("/auth/logout");
    } finally {
      clearAuthToken();
    }
  },

  async getMe(): Promise<User> {
    const res = await api.get<APIResponse<User>>("/auth/me");
    return res.data;
  },

  async updateProfile(data: { display_name?: string; avatar_url?: string }): Promise<User> {
    const res = await api.patch<APIResponse<User>>("/auth/me", data);
    return res.data;
  },

  async forgotPassword(email: string): Promise<void> {
    await api.post("/auth/forgot-password", { email }, { skipAuth: true });
  },

  async resetPassword(token: string, password: string): Promise<void> {
    await api.post("/auth/reset-password", { token, password }, { skipAuth: true });
  },
};
