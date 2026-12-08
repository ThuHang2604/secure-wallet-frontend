import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { configureApiClientAuth } from '../../api/client';
import type { LoginResponse } from '../../api/types';
import { AuthContext, type AuthContextValue, type AuthSession } from './auth-context';
import { clearAccessToken, getAccessToken, setAccessToken } from './tokenStore';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const clearAuth = useCallback(() => {
    clearAccessToken();
    setSession(null);
    queryClient.clear();
  }, [queryClient]);

  const handleUnauthenticated = useCallback(() => {
    const hadToken = Boolean(getAccessToken());
    clearAuth();
    if (hadToken) {
      setSessionExpired(true);
    }
    navigate('/login', { replace: true });
  }, [clearAuth, navigate]);

  configureApiClientAuth({
    getToken: getAccessToken,
    onUnauthenticated: handleUnauthenticated,
  });

  useEffect(() => {
    configureApiClientAuth({
      getToken: getAccessToken,
      onUnauthenticated: handleUnauthenticated,
    });
  }, [handleUnauthenticated]);

  const setAuthSession = useCallback((response: LoginResponse) => {
    setAccessToken(response.token);
    setSessionExpired(false);
    setSession({
      token: response.token,
      username: response.username,
      email: response.email,
    });
  }, []);

  const logout = useCallback(() => {
    setSessionExpired(false);
    clearAuth();
    navigate('/login', { replace: true });
  }, [clearAuth, navigate]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      isAuthenticated: Boolean(session?.token),
      sessionExpired,
      setAuthSession,
      logout,
    }),
    [session, sessionExpired, setAuthSession, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
