import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  changeUserLock,
  changeWalletLock,
  getAdminAuditLogs,
  getAdminTransactions,
  getAdminUsers,
  type AdminAction,
  type GetAdminAuditLogsParams,
  type GetAdminTransactionsParams,
  type GetAdminUsersParams,
} from '../../api/admin';
import { useAuth } from '../auth/auth-context';

export type AdminLockTarget = {
  action: AdminAction;
  username: string;
} & ({ resource: 'user'; userId: number } | { resource: 'wallet'; walletId: string });

interface AdminLockVariables {
  target: AdminLockTarget;
  reason: string;
}

export const adminQueryKeys = {
  all: ['admin'] as const,
  users: (params: GetAdminUsersParams) => [...adminQueryKeys.all, 'users', params] as const,
  transactions: (params: GetAdminTransactionsParams) =>
    [...adminQueryKeys.all, 'transactions', params] as const,
  auditLogs: (params: GetAdminAuditLogsParams) =>
    [...adminQueryKeys.all, 'auditLogs', params] as const,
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

export function useAdminTransactionsQuery(params: GetAdminTransactionsParams) {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: adminQueryKeys.transactions(params),
    queryFn: ({ signal }) => getAdminTransactions(params, signal),
    enabled: isAuthenticated,
    retry: false,
  });
}

export function useAdminAuditLogsQuery(params: GetAdminAuditLogsParams) {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: adminQueryKeys.auditLogs(params),
    queryFn: ({ signal }) => getAdminAuditLogs(params, signal),
    enabled: isAuthenticated,
    retry: false,
  });
}

export function useAdminLockMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ target, reason }: AdminLockVariables) => {
      const payload = { reason };
      return target.resource === 'user'
        ? changeUserLock(target.userId, target.action, payload)
        : changeWalletLock(target.walletId, target.action, payload);
    },
    onSettled: () => {
      // A timeout or STATE_UNCHANGED can leave the list out of date.
      return queryClient.invalidateQueries({ queryKey: adminQueryKeys.all });
    },
  });
}
