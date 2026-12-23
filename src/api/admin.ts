import { apiRequest } from './client';
import type { AdminUserPage } from './types';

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
