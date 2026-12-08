import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ChangePasswordRequest, ProfileResponse, UpdateProfileRequest } from '../../api/types';
import { changeMyPassword, getMyProfile, updateMyProfile } from '../../api/profile';
import { useAuth } from '../auth/auth-context';

export const profileQueryKeys = {
  all: ['profile'] as const,
  current: () => [...profileQueryKeys.all, 'current'] as const,
};

export function useProfileQuery() {
  const { isAuthenticated } = useAuth();

  return useQuery({
    queryKey: profileQueryKeys.current(),
    queryFn: ({ signal }) => getMyProfile(signal),
    enabled: isAuthenticated,
    retry: false,
  });
}

export function useUpdateProfileMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateProfileRequest) => updateMyProfile(payload),
    onSuccess: (profile: ProfileResponse) => {
      queryClient.setQueryData(profileQueryKeys.current(), profile);
    },
  });
}

export function useChangePasswordMutation() {
  return useMutation({
    mutationFn: (payload: ChangePasswordRequest) => changeMyPassword(payload),
  });
}
