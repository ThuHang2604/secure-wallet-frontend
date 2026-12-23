import { useQuery } from '@tanstack/react-query';
import { getAdminUsers, type GetAdminUsersParams } from '../../api/admin';
import { useAuth } from '../auth/auth-context';

export const adminQueryKeys = {
  all: ['admin'] as const,
  users: (params: GetAdminUsersParams) => [...adminQueryKeys.all, 'users', params] as const,
};

export function useAdminUsersQuery(params: GetAdminUsersParams) {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: adminQueryKeys.users(params),
    queryFn: ({ signal }) => getAdminUsers(params, signal),
    enabled: isAuthenticated,
    retry: false,
  });
}
