import { apiRequest } from './client';
import type { ChangePasswordRequest, ProfileResponse, UpdateProfileRequest } from './types';

export function getMyProfile(signal?: AbortSignal): Promise<ProfileResponse> {
  return apiRequest<ProfileResponse>('/api/users/me', {
    method: 'GET',
    signal,
  });
}

export function updateMyProfile(payload: UpdateProfileRequest): Promise<ProfileResponse> {
  return apiRequest<ProfileResponse>('/api/users/me', {
    method: 'PATCH',
    body: payload,
  });
}

export function changeMyPassword(payload: ChangePasswordRequest): Promise<void> {
  return apiRequest<void>('/api/users/me/password', {
    method: 'PATCH',
    body: payload,
  });
}
