import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { logout as logoutRequest, refreshSession as refreshRequest } from '../../api/auth';
import { configureApiClientAuth } from '../../api/client';
import { ApiError, getErrorMessage } from '../../api/errors';
import type { LoginResponse } from '../../api/types';
import { AuthContext, type AuthContextValue, type AuthSession } from './auth-context';
import { clearAccessToken, getAccessToken, setAccessToken } from './tokenStore';

const AUTH_CHANNEL_NAME = 'secure-wallet-auth';
const AUTH_REFRESH_LOCK_NAME = 'secure-wallet-auth-refresh';

type AuthBroadcastMessage =
  { type: 'session-refreshed'; response: LoginResponse } | { type: 'logged-out' };

function isLoginResponse(value: unknown): value is LoginResponse {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.token === 'string' &&
    typeof candidate.username === 'string' &&
    typeof candidate.email === 'string'
  );
}

function parseAuthBroadcastMessage(value: unknown): AuthBroadcastMessage | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const candidate = value as Record<string, unknown>;
  if (candidate.type === 'logged-out') {
    return { type: 'logged-out' };
  }
  if (candidate.type === 'session-refreshed' && isLoginResponse(candidate.response)) {
    return { type: 'session-refreshed', response: candidate.response };
  }
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const refreshPromiseRef = useRef<Promise<boolean> | null>(null);
  const initialRefreshStartedRef = useRef(false);
  const authChannelRef = useRef<BroadcastChannel | null>(null);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const clearAuth = useCallback(() => {
    clearAccessToken();
    setSession(null);
    queryClient.clear();
  }, [queryClient]);

  const setAuthSession = useCallback((response: LoginResponse) => {
    setAccessToken(response.token);
    setSessionExpired(false);
    setLogoutError(null);
    setSession({
      token: response.token,
      username: response.username,
      email: response.email,
    });
  }, []);

  const refreshSession = useCallback(
    (tokenAtRequest: string | null): Promise<boolean> => {
      if (refreshPromiseRef.current) {
        return refreshPromiseRef.current;
      }

      const refreshPromise = (async () => {
        const performRefresh = async (): Promise<boolean> => {
          const currentToken = getAccessToken();
          if (currentToken && currentToken !== tokenAtRequest) {
            return true;
          }

          const response = await refreshRequest();
          setAuthSession(response);
          authChannelRef.current?.postMessage({ type: 'session-refreshed', response });
          return true;
        };

        try {
          if (typeof navigator !== 'undefined' && navigator.locks) {
            return await navigator.locks.request(AUTH_REFRESH_LOCK_NAME, performRefresh);
          }
          return await performRefresh();
        } catch (error) {
          const hadSession = Boolean(getAccessToken());
          clearAuth();
          if (error instanceof ApiError && error.code === 'UNAUTHENTICATED') {
            if (hadSession) {
              setSessionExpired(true);
            }
          } else {
            setLogoutError(getErrorMessage(error));
          }
          authChannelRef.current?.postMessage({ type: 'logged-out' });
          navigate('/login', { replace: true });
          return false;
        }
      })();

      refreshPromiseRef.current = refreshPromise;
      void refreshPromise.then(() => {
        if (refreshPromiseRef.current === refreshPromise) {
          refreshPromiseRef.current = null;
        }
      });
      return refreshPromise;
    },
    [clearAuth, navigate, setAuthSession],
  );

  const handleUnauthenticated = useCallback(() => {
    const hadToken = Boolean(getAccessToken());
    clearAuth();
    if (hadToken) {
      setSessionExpired(true);
    }
    authChannelRef.current?.postMessage({ type: 'logged-out' });
    navigate('/login', { replace: true });
  }, [clearAuth, navigate]);

  configureApiClientAuth({
    getToken: getAccessToken,
    refreshSession,
    onUnauthenticated: handleUnauthenticated,
  });

  useEffect(() => {
    configureApiClientAuth({
      getToken: getAccessToken,
      refreshSession,
      onUnauthenticated: handleUnauthenticated,
    });
  }, [handleUnauthenticated, refreshSession]);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') {
      return;
    }

    const channel = new BroadcastChannel(AUTH_CHANNEL_NAME);
    authChannelRef.current = channel;
    channel.onmessage = (event: MessageEvent<unknown>) => {
      const message = parseAuthBroadcastMessage(event.data);
      if (!message) {
        return;
      }
      if (message.type === 'session-refreshed') {
        setAuthSession(message.response);
        return;
      }

      clearAuth();
      setSessionExpired(false);
      setLogoutError(null);
      navigate('/login', { replace: true });
    };

    return () => {
      channel.close();
      if (authChannelRef.current === channel) {
        authChannelRef.current = null;
      }
    };
  }, [clearAuth, navigate, setAuthSession]);

  useEffect(() => {
    if (initialRefreshStartedRef.current) {
      return;
    }
    initialRefreshStartedRef.current = true;
    void refreshSession(null).then(() => setIsInitializing(false));
  }, [refreshSession]);

  const logout = useCallback(async () => {
    setSessionExpired(false);
    setLogoutError(null);
    try {
      await logoutRequest();
    } catch (error) {
      setLogoutError(getErrorMessage(error));
    } finally {
      clearAuth();
      authChannelRef.current?.postMessage({ type: 'logged-out' });
      navigate('/login', { replace: true });
    }
  }, [clearAuth, navigate]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      isAuthenticated: Boolean(session?.token),
      isInitializing,
      sessionExpired,
      logoutError,
      setAuthSession,
      logout,
    }),
    [session, isInitializing, sessionExpired, logoutError, setAuthSession, logout],
  );

  return (
    <AuthContext.Provider value={value}>
      {isInitializing ? (
        <div className="auth-page" role="status">
          <p>Đang khôi phục phiên đăng nhập...</p>
        </div>
      ) : (
        children
      )}
    </AuthContext.Provider>
  );
}
