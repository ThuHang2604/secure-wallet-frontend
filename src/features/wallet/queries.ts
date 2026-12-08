import { useQuery } from '@tanstack/react-query';
import { getWallets } from '../../api/wallets';
import { useAuth } from '../auth/auth-context';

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
