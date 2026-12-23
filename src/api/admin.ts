import { apiRequest } from './client';
import type {
  AdminActionRequest,
  AdminAuditPage,
  AdminTransactionPage,
  AdminUserPage,
  AuditAction,
} from './types';

export type AdminAction = 'lock' | 'unlock';

export interface GetAdminUsersParams {
  page: number;
  size: number;
  query?: string;
}

export interface GetAdminTransactionsParams {
  page: number;
  size: number;
  reference?: string;
  userId?: string;
}

export interface GetAdminAuditLogsParams {
  page: number;
  size: number;
  userId?: string;
  action?: AuditAction;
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

export function getAdminAuditLogs(
  { page, size, userId, action }: GetAdminAuditLogsParams,
  signal?: AbortSignal,
): Promise<AdminAuditPage> {
  const searchParams = new URLSearchParams({
    page: String(page),
    size: String(size),
  });
  if (userId) {
    searchParams.set('userId', userId);
  }
  if (action) {
    searchParams.set('action', action);
  }

  return apiRequest<AdminAuditPage>(`/api/admin/audit-logs?${searchParams.toString()}`, {
    method: 'GET',
    signal,
  });
}

export function getAdminTransactions(
  { page, size, reference, userId }: GetAdminTransactionsParams,
  signal?: AbortSignal,
): Promise<AdminTransactionPage> {
  const searchParams = new URLSearchParams({
    page: String(page),
    size: String(size),
  });
  if (reference) {
    searchParams.set('reference', reference);
  }
  if (userId) {
    searchParams.set('userId', userId);
  }

  return apiRequest<AdminTransactionPage>(`/api/admin/transactions?${searchParams.toString()}`, {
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
