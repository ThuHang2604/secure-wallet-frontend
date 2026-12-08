import { useMutation, useQuery } from '@tanstack/react-query';
import { getCurrentUser, login, register } from '../../api/auth';
import type { LoginRequest, RegisterRequest } from '../../api/types';
import { useAuth } from './auth-context';

export const authQueryKeys = {
  all: ['auth'] as const,
  me: () => [...authQueryKeys.all, 'me'] as const,
};

export function useCurrentUserQuery() {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: authQueryKeys.me(),
    queryFn: ({ signal }) => getCurrentUser(signal),
    enabled: isAuthenticated,
    retry: false,
  });
}

export function useLoginMutation() {
  const { setAuthSession } = useAuth();

  return useMutation({
    mutationFn: (payload: LoginRequest) => login(payload),
    onSuccess: (response) => {
      setAuthSession(response);
    },
  });
}

export function useRegisterMutation() {
  return useMutation({
    mutationFn: (payload: RegisterRequest) => register(payload),
  });
}
