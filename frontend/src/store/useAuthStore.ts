import { create } from "zustand";
import axios from "axios";
import { toast } from "sonner";
import { api, authLogin, authLogout, authMe, authSignup, getErrorMessage, type PublicUser } from "../lib/api";

interface AuthState {
  user: PublicUser | null;
  initializing: boolean;
  submitting: boolean;
  initialize: () => Promise<void>;
  login: (email: string, password: string) => Promise<PublicUser>;
  signup: (email: string, password: string, displayName: string) => Promise<PublicUser>;
  logout: () => Promise<void>;
  setUser: (u: PublicUser | null) => void;
}

let interceptorInstalled = false;

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  initializing: true,
  submitting: false,

  initialize: async () => {
    if (!interceptorInstalled) {
      interceptorInstalled = true;
      api.interceptors.response.use(
        (r) => r,
        (err) => {
          if (
            axios.isAxiosError(err) &&
            err.response?.status === 401 &&
            !err.config?.url?.includes("/auth/")
          ) {
            useAuthStore.setState({ user: null });
          }
          return Promise.reject(err);
        },
      );
    }
    try {
      const user = await authMe();
      set({ user });
    } catch {
      set({ user: null });
    } finally {
      set({ initializing: false });
    }
  },

  login: async (email, password) => {
    set({ submitting: true });
    try {
      const user = await authLogin(email, password);
      set({ user });
      return user;
    } finally {
      set({ submitting: false });
    }
  },

  signup: async (email, password, displayName) => {
    set({ submitting: true });
    try {
      const user = await authSignup(email, password, displayName);
      return user;
    } finally {
      set({ submitting: false });
    }
  },

  logout: async () => {
    try {
      await authLogout();
    } catch (err) {
      toast.error(getErrorMessage(err, "logout failed"));
    } finally {
      set({ user: null });
    }
  },

  setUser: (user) => set({ user }),
}));
