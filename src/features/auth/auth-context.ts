import { createContext, useContext } from 'react';
import type { LoginResponse } from '../../api/types';

export interface AuthSession {
  token: string;
  username: string;
  email: string;
}

export interface AuthContextValue {
  session: AuthSession | null;
  isAuthenticated: boolean;
  sessionExpired: boolean;
  setAuthSession: (response: LoginResponse) => void;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
