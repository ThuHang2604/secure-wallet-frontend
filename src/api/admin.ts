import { apiRequest } from './client';
import type { AdminActionRequest, AdminUserPage } from './types';

export type AdminAction = 'lock' | 'unlock';

export interface GetAdminUsersParams {
  page: number;
  size: number;
  query?: string;
}

export function getAdminUsers(
  { page, size, query }: GetAdminUsersParams,
  signal?: AbortSignal,
): Promise<AdminUserPage> {
  const searchParams = new URLSearchParams({
    page: String(page),
    size: String(size),
  });
  if (query) {
    searchParams.set('query', query);
  }

  return apiRequest<AdminUserPage>(`/api/admin/users?${searchParams.toString()}`, {
    method: 'GET',
    signal,
  });
}

export function changeUserLock(
  userId: number,
  action: AdminAction,
  payload: AdminActionRequest,
): Promise<void> {
  return apiRequest<void>(`/api/admin/users/${userId}/${action}`, {
    method: 'POST',
    body: payload,
  });
}

export function changeWalletLock(
  walletId: string,
  action: AdminAction,
  payload: AdminActionRequest,
): Promise<void> {
  return apiRequest<void>(`/api/admin/wallets/${encodeURIComponent(walletId)}/${action}`, {
    method: 'POST',
    body: payload,
  });
}
