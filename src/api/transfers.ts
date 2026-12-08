import { apiRequest } from './client';
import type { TransactionResponse, TransferRequest } from './types';

export function createTransfer(
  payload: TransferRequest,
  idempotencyKey: string,
): Promise<TransactionResponse> {
  return apiRequest<TransactionResponse>('/api/transfers', {
    method: 'POST',
    body: payload,
    headers: {
      'Idempotency-Key': idempotencyKey,
    },
  });
}
