import { apiRequest } from './client';
import type { WalletResponse } from './types';

export function getWallets(signal?: AbortSignal): Promise<WalletResponse[]> {
  return apiRequest<WalletResponse[]>('/api/wallets', {
    method: 'GET',
    signal,
  });
}

export function getWallet(publicId: string, signal?: AbortSignal): Promise<WalletResponse> {
  return apiRequest<WalletResponse>(`/api/wallets/${encodeURIComponent(publicId)}`, {
    method: 'GET',
    signal,
  });
}
