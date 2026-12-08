import { apiRequest } from './client';
import type { TransactionItem, TransactionPage, TransactionType } from './types';

export interface GetTransactionsParams {
  page: number;
  size: number;
  type?: TransactionType;
}

export function getTransactions(
  { page, size, type }: GetTransactionsParams,
  signal?: AbortSignal,
): Promise<TransactionPage> {
  const searchParams = new URLSearchParams({
    page: String(page),
    size: String(size),
  });
  if (type) {
    searchParams.set('type', type);
  }

  return apiRequest<TransactionPage>(`/api/transactions?${searchParams.toString()}`, {
    method: 'GET',
    signal,
  });
}

export function getTransaction(id: string, signal?: AbortSignal): Promise<TransactionItem> {
  return apiRequest<TransactionItem>(`/api/transactions/${encodeURIComponent(id)}`, {
    method: 'GET',
    signal,
  });
}
