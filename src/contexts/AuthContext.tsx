import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import { authStorage } from "@/utils/auth-storage";
import { authService } from "@/services/auth.service";
import type { UserProfile } from "@/types/auth";
import { ApiClientError } from "@/lib/api/api-error";
import { AUTH_SESSION_EXPIRED_EVENT } from "@/lib/api/api-client";

interface AuthContextType {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  postLoginRedirect: string | null;
  profileError: string | null
  login: (token: string, refreshToken?: string, user?: UserProfile, redirectTo?: string) => void;
  logout: () => void;
  refreshProfile: () => Promise<void>;
  applyProfile: (accountId: string, fullName: string | undefined, avatarChanged: boolean) => void;
  avatarRevision: number;
  clearPostLoginRedirect: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [sessionRevision, setSessionRevision] = useState(0);
  const [avatarRevision, setAvatarRevision] = useState(0);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [postLoginRedirect, setPostLoginRedirect] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const clearSessionState = useCallback(() => {
    authStorage.clearAuth();
    setUser(null);
    setIsAuthenticated(false);
    setPostLoginRedirect(null);
  }, []);

  // Lắng nghe sự kiện phiên hết hạn hoàn toàn (khi /auth/refresh thất bại)
  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleSessionExpired = () => {
      clearSessionState();
    };

    window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, handleSessionExpired);
    return () => {
      window.removeEventListener(AUTH_SESSION_EXPIRED_EVENT, handleSessionExpired);
    };
  }, [clearSessionState]);

  const refreshProfile = useCallback(async () => {
    setProfileError(null);

    try {
      const profile = await authService.getProfile();

      setUser(profile);
      setIsAuthenticated(true);
    } catch (error: unknown) {
      if (error instanceof ApiClientError && error.status === 401) {
        clearSessionState();
      } else {
        setProfileError(
          error instanceof Error
            ? error.message
            : "Không thể tải thông tin tài khoản."
        );
      }

      throw error;
    }
  }, [clearSessionState]);

  useEffect(() => {
    const syncSession = (event: StorageEvent) => {
      if (!authStorage.isSessionChange(event, user?.id)) return;
      setUser(null);
      setIsAuthenticated(false);
      setPostLoginRedirect(null);
      setIsLoading(true);
      setSessionRevision((value) => value + 1);
    };

    window.addEventListener("storage", syncSession);
    return () => window.removeEventListener("storage", syncSession);
  }, [user?.id]);

  // Khôi phục phiên khi mở ứng dụng hoặc đổi tài khoản ở tab khác.
  useEffect(() => {
    let cancelled = false;

    const restoreSession = async () => {
      try {
        let token = authStorage.getToken();
        const cachedUser = authStorage.getUser();

        // Nếu mất accessToken nhưng vẫn còn dấu vết phiên cũ, thử làm mới từ HttpOnly Cookie
        if (!token && cachedUser) {
          token = await authService.refresh();
        }

        if (!token) {
          if (!cancelled) {
            clearSessionState();
          }
          return;
        }

        const profile = await authService.getProfile();

        if (!cancelled) {
          setUser(profile);
          setIsAuthenticated(true);
          setProfileError(null);
        }
      } catch (error: unknown) {
        if (cancelled) return;

        if (error instanceof ApiClientError && error.status === 401) {
          clearSessionState();
        } else if (
          error instanceof ApiClientError &&
          error.status === 403 &&
          authStorage.getUser()?.mustChangePassword
        ) {
          const pendingUser = authStorage.getUser();
          setUser(pendingUser);
          setIsAuthenticated(Boolean(pendingUser));
          setProfileError(null);
        } else {
          setUser(null);
          setIsAuthenticated(false);
          setProfileError(
            error instanceof Error
              ? error.message
              : "Không thể kiểm tra phiên đăng nhập."
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void restoreSession();

    return () => {
      cancelled = true;
    };
  }, [clearSessionState, sessionRevision]);

  // Cập nhật trạng thái sau khi đăng nhập thành công.
  const login = useCallback(
    (token: string, refreshToken?: string, newUser?: UserProfile, redirectTo?: string) => {
      void refreshToken;
      if (!token.trim()) {
        throw new Error("Không tìm thấy token đăng nhập.");
      }

      const currentToken = authStorage.getToken();

      // Chỉ thay phiên lưu trữ nếu token đã thay đổi.
      if (currentToken !== token) {
        authStorage.clearAuth();
        authStorage.setToken(token);
      }
      if (newUser) {
        authStorage.setUser(newUser);
      }
      // Nếu service đã lưu user thì sử dụng lại.
      const currentUser = newUser ?? authStorage.getUser();

      setUser(currentUser);
      setPostLoginRedirect(redirectTo ?? null);
      setIsAuthenticated(true);
      setProfileError(null);
    },
    []
  );

  function applyProfile(accountId: string, fullName: string | undefined, avatarChanged: boolean) {
    if (!user || String(user.id) !== accountId || authStorage.getAccountId() !== accountId) return;
    if (fullName && fullName !== user.fullName) {
      const updated = { ...user, fullName };
      authStorage.setUser(updated);
      setUser(updated);
    }
    if (avatarChanged) setAvatarRevision((value) => value + 1);
  }

  // Xóa thông tin đăng nhập.
  const logout = useCallback(() => {
    void authService.logout();

    setUser(null);
    setIsAuthenticated(false);
    setPostLoginRedirect(null);
    setProfileError(null);
  }, []);


  // Xóa đường dẫn chuyển hướng sau khi đã sử dụng.
  const clearPostLoginRedirect = useCallback(() => {
    setPostLoginRedirect(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        isLoading,
        postLoginRedirect,
        login,
        logout,
        refreshProfile,
        applyProfile,
        avatarRevision,
        clearPostLoginRedirect,
        profileError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth phải được sử dụng bên trong AuthProvider"
    );
  }

  return context;
}
