import { apiRequest } from './client';
import type { TopUpRequest, TransactionResponse, WalletResponse } from './types';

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

export function topUpWallet(
  publicId: string,
  payload: TopUpRequest,
  idempotencyKey: string,
): Promise<TransactionResponse> {
  return apiRequest<TransactionResponse>(`/api/wallets/${encodeURIComponent(publicId)}/top-ups`, {
    method: 'POST',
    body: payload,
    headers: {
      'Idempotency-Key': idempotencyKey,
    },
  });
}
