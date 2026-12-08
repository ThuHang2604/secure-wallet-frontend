import { useQuery } from '@tanstack/react-query';
import {
  getTransaction,
  getTransactions,
  type GetTransactionsParams,
} from '../../api/transactions';
import { useAuth } from '../auth/auth-context';

export const transactionQueryKeys = {
  all: ['transactions'] as const,
  list: (params: GetTransactionsParams) => [...transactionQueryKeys.all, 'list', params] as const,
  detail: (id: string) => [...transactionQueryKeys.all, 'detail', id] as const,
};

export function useTransactionsQuery(params: GetTransactionsParams) {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: transactionQueryKeys.list(params),
    queryFn: ({ signal }) => getTransactions(params, signal),
    enabled: isAuthenticated,
    retry: false,
  });
}

export function useTransactionQuery(id: string) {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: transactionQueryKeys.detail(id),
    queryFn: ({ signal }) => getTransaction(id, signal),
    enabled: isAuthenticated && id.length > 0,
    retry: false,
  });
}
