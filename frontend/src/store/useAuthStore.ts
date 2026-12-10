import { create } from "zustand";
import {
  ApiError,
  checkBackendHealth,
  fetchCurrentUser,
  type ApiUser,
} from "@/lib/api";

const TOKEN_STORAGE_KEY = "algoverse_token";

function readStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStoredToken(token: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota or private browsing errors cleanly
  }
}

export interface AuthState {
  user: ApiUser | null;
  token: string | null;
  hydrated: boolean;
  backendOnline: boolean;
  setSession: (token: string, user: ApiUser) => void;
  logout: () => void;
  hydrateSession: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: null,
  hydrated: false,
  backendOnline: false,

  setSession: (token, user) => {
    writeStoredToken(token);
    set({
      token,
      user,
      hydrated: true,
      backendOnline: true,
    });
  },

  logout: () => {
    writeStoredToken(null);
    set({
      token: null,
      user: null,
    });
  },

  hydrateSession: async () => {
    const storedToken = readStoredToken() ?? get().token;
    const online = await checkBackendHealth();

    if (!online) {
      set({
        backendOnline: false,
        hydrated: true,
        token: storedToken,
      });
      return;
    }

    if (!storedToken) {
      set({
        user: null,
        token: null,
        backendOnline: true,
        hydrated: true,
      });
      return;
    }

    try {
      const user = await fetchCurrentUser(storedToken);
      set({
        user,
        token: storedToken,
        backendOnline: true,
        hydrated: true,
      });
    } catch (err) {
      if (err instanceof ApiError && err.offline) {
        set({
          backendOnline: false,
          hydrated: true,
          token: storedToken,
        });
        return;
      }
      writeStoredToken(null);
      set({
        user: null,
        token: null,
        backendOnline: true,
        hydrated: true,
      });
    }
  },
}));
