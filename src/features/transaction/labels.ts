import type { TransactionStatus, TransactionType } from '../../api/types';

export const TRANSACTION_TYPE_LABELS: Record<TransactionType, string> = {
  TOP_UP: 'Nạp tiền',
  TRANSFER: 'Chuyển tiền',
};

export const TRANSACTION_STATUS_LABELS: Record<TransactionStatus, string> = {
  PENDING: 'Đang xử lý',
  COMPLETED: 'Hoàn tất',
  FAILED: 'Thất bại',
  REVERSED: 'Đã hoàn tiền',
};
