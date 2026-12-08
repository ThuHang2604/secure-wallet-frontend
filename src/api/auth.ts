import { apiRequest } from './client';
import type { LoginRequest, LoginResponse, RegisterRequest, UserResponse } from './types';

export function login(payload: LoginRequest): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/api/auth/login', {
    method: 'POST',
    body: payload,
    skipAuth: true,
    credentials: 'include',
  });
}

export function refreshSession(): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/api/auth/refresh', {
    method: 'POST',
    skipAuth: true,
    skipRefresh: true,
    credentials: 'include',
  });
}

export function logout(): Promise<void> {
  return apiRequest<void>('/api/auth/logout', {
    method: 'POST',
    skipAuth: true,
    skipRefresh: true,
    credentials: 'include',
  });
}

export function register(payload: RegisterRequest): Promise<string> {
  return apiRequest<string>('/api/auth/register', {
    method: 'POST',
    body: payload,
    skipAuth: true,
  });
}

export function getCurrentUser(signal?: AbortSignal): Promise<UserResponse> {
  return apiRequest<UserResponse>('/api/auth/me', {
    method: 'GET',
    signal,
  });
}
