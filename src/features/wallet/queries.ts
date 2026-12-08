import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { TopUpRequest } from '../../api/types';
import { getWallets, topUpWallet } from '../../api/wallets';
import { useAuth } from '../auth/auth-context';
import { transactionQueryKeys } from '../transaction/queries';

export const walletQueryKeys = {
  all: ['wallets'] as const,
  list: () => [...walletQueryKeys.all, 'list'] as const,
};

export function useWalletsQuery() {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: walletQueryKeys.list(),
    queryFn: ({ signal }) => getWallets(signal),
    enabled: isAuthenticated,
    retry: false,
  });
}

export interface TopUpVariables {
  walletId: string;
  payload: TopUpRequest;
  idempotencyKey: string;
}

export function useTopUpMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ walletId, payload, idempotencyKey }: TopUpVariables) =>
      topUpWallet(walletId, payload, idempotencyKey),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: walletQueryKeys.all });
      void queryClient.invalidateQueries({ queryKey: transactionQueryKeys.all });
    },
  });
}
