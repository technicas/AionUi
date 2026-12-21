import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { PREVIEW_SCOPE_KEY_PREFIX } from '@/renderer/pages/conversation/Preview/context/previewScope';
import { refreshSession } from '@/common/adapter/sessionRefresh';
import { resolveCoreCsrfToken } from '@/common/adapter/httpBridge';
// Legacy M6 body-field CSRF shim: the Core CSRF double-submit token now travels
// in the `x-csrf-token` header (resolveCoreCsrfToken below); keep this identity
// shim so existing login/logout body shapes stay compatible.
const withCsrfToken = <T extends Record<string, unknown>>(data: T): T => data;
const hasValidCsrfToken = (): boolean => true;
const clearCookie = (_name: string, _path?: string): void => {};
const CSRF_COOKIE_NAME = 'csrf-token';

type AuthStatus = 'checking' | 'authenticated' | 'unauthenticated';

export interface AuthUser {
  id: string;
  username: string;
}

interface LoginParams {
  username: string;
  password: string;
  remember?: boolean;
}

type LoginErrorCode =
  | 'invalidCredentials'
  | 'tooManyAttempts'
  | 'serverError'
  | 'networkError'
  | 'csrfError'
  | 'unknown';

interface LoginResult {
  success: boolean;
  message?: string;
  code?: LoginErrorCode;
  shouldClearCache?: boolean;
}

interface AuthContextValue {
  ready: boolean;
  user: AuthUser | null;
  status: AuthStatus;
  /**
   * Whether the backend enforces authentication (from `GET /api/auth/status`
   * `auth_mode`). `null` = not resolved yet; `false` on desktop, on legacy
   * backends without the field, or when the probe fails (fail-closed).
   */
  authMode: boolean | null;
  login: (params: LoginParams) => Promise<LoginResult>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
  clearAuthCache: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const AUTH_USER_ENDPOINT = '/api/auth/user';
const AUTH_STATUS_ENDPOINT = '/api/auth/status';

const isDesktopRuntime = typeof window !== 'undefined' && Boolean(window.electronAPI);

// Clear expired auth cache including cookies and localStorage
// 清除过期的认证缓存，包括 Cookie 和 localStorage
function clearAuthCache(): void {
  if (typeof window === 'undefined') return;

  try {
    // Clear CSRF cookie
    clearCookie(CSRF_COOKIE_NAME);
    clearCookie(CSRF_COOKIE_NAME, '/');

    // Clear localStorage auth-related items, plus per-user UI state that must not
    // leak across accounts. Preview scopes are keyed by project id and hold file
    // content, so leaving them behind would show the next user the previous one's
    // open tabs — and nothing else ever cleaned them up.
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (
        key &&
        (key.includes('auth') ||
          key.includes('csrf') ||
          key.includes('token') ||
          key.startsWith(PREVIEW_SCOPE_KEY_PREFIX))
      ) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((key) => localStorage.removeItem(key));
  } catch (error) {
    console.error('Failed to clear auth cache:', error);
  }
}

/**
 * Read the backend auth mode from the public `/api/auth/status` endpoint.
 * Strict boolean check: a missing field, non-boolean value, non-2xx response,
 * network error, or abort all resolve to `false` (fail-closed → entry hidden).
 */
async function fetchAuthMode(signal?: AbortSignal): Promise<boolean> {
  try {
    const response = await fetch(AUTH_STATUS_ENDPOINT, {
      method: 'GET',
      credentials: 'include',
      signal,
    });
    if (!response.ok) return false;
    const data = (await response.json()) as { auth_mode?: unknown };
    return data?.auth_mode === true;
  } catch {
    return false;
  }
}

async function fetchCurrentUser(signal?: AbortSignal): Promise<AuthUser | null> {
  try {
    let response = await fetch(AUTH_USER_ENDPOINT, {
      method: 'GET',
      credentials: 'include',
      signal,
    });

    // The access cookie may have expired — attempt one silent session refresh
    // and re-check before concluding the user is unauthenticated. Without this
    // the status poll would kick a refreshable session to /login (#4124).
    // refreshSession() single-flights with the httpBridge refresh path.
    if (response.status === 401) {
      const refreshed = await refreshSession();
      if (refreshed) {
        response = await fetch(AUTH_USER_ENDPOINT, {
          method: 'GET',
          credentials: 'include',
          signal,
        });
      }
    }

    if (!response.ok) {
      return null;
    }

    const data = (await response.json()) as {
      success: boolean;
      user?: AuthUser;
    };
    if (data.success && data.user) {
      return data.user;
    }
  } catch (error) {
    if ((error as Error).name === 'AbortError') {
      return null;
    }
    console.error('Failed to fetch current user:', error);
  }

  return null;
}

export const AuthProvider: React.FC<React.PropsWithChildren> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>('checking');
  const [authMode, setAuthMode] = useState<boolean | null>(null);
  const authModeRef = useRef<boolean | null>(null);
  const [ready, setReady] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const logoutInFlightRef = useRef<Promise<void> | null>(null);

  const applyAuthMode = useCallback((mode: boolean | null) => {
    authModeRef.current = mode;
    setAuthMode(mode);
  }, []);

  const refresh = useCallback(async () => {
    if (isDesktopRuntime) {
      applyAuthMode(false);
      setStatus('authenticated');
      setUser(null);
      setReady(true);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setStatus('checking');

    const [currentUser, mode] = await Promise.all([
      fetchCurrentUser(controller.signal),
      fetchAuthMode(controller.signal),
    ]);
    applyAuthMode(mode);
    if (currentUser) {
      setUser(currentUser);
      setStatus('authenticated');
    } else {
      setUser(null);
      setStatus('unauthenticated');
    }
    setReady(true);
  }, [applyAuthMode]);

  useEffect(() => {
    void refresh();
    return () => {
      abortRef.current?.abort();
    };
  }, [refresh]);

  const login = useCallback(
    async ({ username, password, remember }: LoginParams): Promise<LoginResult> => {
      try {
        if (isDesktopRuntime) {
          applyAuthMode(false);
          setReady(true);
          return { success: true };
        }

        // Check CSRF token availability before login
        // If token is missing, clear cache and inform user
        const csrfTokenValid = hasValidCsrfToken();
        if (!csrfTokenValid) {
          console.warn('CSRF token missing or invalid, clearing cache');
          clearAuthCache();
          // Allow login to proceed anyway - server will set new token
        }

        // P1 安全修复：登录请求需要 CSRF Token / P1 Security fix: Login needs CSRF token
        // Backend route is /login; web-host's static-server explicitly proxies it.
        const response = await fetch('/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          credentials: 'include',
          body: JSON.stringify(withCsrfToken({ username, password, remember })),
        });

        const data = (await response.json()) as {
          success: boolean;
          message?: string;
          user?: AuthUser;
        };

        if (!response.ok || !data.success || !data.user) {
          let code: LoginErrorCode = 'unknown';
          let message = data?.message ?? 'Login failed';
          let shouldClearCache = false;

          if (response.status === 401) {
            code = 'invalidCredentials';
          } else if (response.status === 403) {
            // CSRF validation failed - clear cache
            code = 'csrfError';
            message = 'Security token expired. Please try again.';
            shouldClearCache = true;
          } else if (response.status === 429) {
            code = 'tooManyAttempts';
          } else if (response.status >= 500) {
            code = 'serverError';
          } else if (!csrfTokenValid) {
            // If we knew CSRF was invalid and login failed, suggest cache clear
            code = 'csrfError';
            message = 'Login failed due to cached data. Please clear your browser cache and try again.';
            shouldClearCache = true;
          }

          // Clear cache on CSRF-related errors
          if (shouldClearCache) {
            clearAuthCache();
          }

          return {
            success: false,
            message,
            code,
            shouldClearCache,
          };
        }

        setUser(data.user);
        setStatus('authenticated');
        setReady(true);

        // If the initial status probe had not resolved (or failed before login),
        // try once more now that the session is established.
        if (authModeRef.current === null) {
          void fetchAuthMode().then((mode) => applyAuthMode(mode));
        }

        // Re-enable WebSocket reconnection after successful login (WebUI mode only)
        if (typeof window !== 'undefined' && (window as any).__websocketReconnect) {
          (window as any).__websocketReconnect();
        }

        return { success: true };
      } catch (error) {
        console.error('Login request failed:', error);

        // Check if error is related to CSRF token parsing
        const errorMessage = (error as Error).message;
        if (errorMessage?.includes('parse') || errorMessage?.includes('csrf') || errorMessage?.includes('cookie')) {
          // CSRF or cookie parsing error - clear cache
          clearAuthCache();
          return {
            success: false,
            message: 'Login failed due to cached data. Please clear your browser cache and try again.',
            code: 'csrfError',
            shouldClearCache: true,
          };
        }

        return {
          success: false,
          message: 'Network error. Please try again.',
          code: 'networkError',
        };
      }
    },
    [applyAuthMode]
  );

  const logout = useCallback(async () => {
    if (isDesktopRuntime) {
      setUser(null);
      setStatus('authenticated');
      setReady(true);
      return;
    }

    // Coalesce concurrent logout calls (e.g. double-clicks): one server request
    // and one state transition; callers share the same in-flight promise.
    if (logoutInFlightRef.current) {
      return logoutInFlightRef.current;
    }
    let releaseInFlight = (): void => {};
    const inFlight = new Promise<void>((resolve) => {
      releaseInFlight = resolve;
    });
    logoutInFlightRef.current = inFlight;

    const sendLogout = (): Promise<Response> => {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      // AionCore csrf_middleware does not exempt POST /logout: echo the
      // non-HttpOnly aionui-csrf-token cookie in x-csrf-token to avoid 403.
      // Re-read the cookie on every attempt in case refresh rotated it.
      const csrfToken = resolveCoreCsrfToken();
      if (csrfToken) {
        headers['x-csrf-token'] = csrfToken;
      }
      return fetch('/logout', {
        method: 'POST',
        headers,
        credentials: 'include',
        body: JSON.stringify(withCsrfToken({})),
      });
    };

    try {
      let response = await sendLogout();
      if (response.status === 401) {
        // Expired access token: auth_middleware rejected before logout_handler
        // ran (cookies not cleared/blacklisted). Refresh once, then retry.
        const refreshed = await refreshSession();
        if (refreshed) {
          response = await sendLogout();
        }
      }
      if (!response.ok) {
        console.error(
          `Logout was not confirmed by the server (status ${response.status}); the server session may still be active. Reload the page or clear site data to finish signing out.`
        );
      }
    } catch (error) {
      console.error('Logout request failed; the server session may still be active:', error);
    } finally {
      setUser(null);
      setStatus('unauthenticated');
      // Clear cache on logout for security
      clearAuthCache();
      logoutInFlightRef.current = null;
      releaseInFlight();
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      ready,
      user,
      status,
      authMode,
      login,
      logout,
      refresh,
      clearAuthCache,
    }),
    [authMode, login, logout, ready, refresh, status, user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

/**
 * Like `useAuth`, but returns `undefined` instead of throwing when no
 * `AuthProvider` is mounted. Hooks that must also render outside the provider
 * (e.g. in isolated component tests) use this and fall back to a default user.
 */
export function useOptionalAuth(): AuthContextValue | undefined {
  return useContext(AuthContext);
}
