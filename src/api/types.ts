/**
 * TypeScript types derived directly from api/openapi.json.
 */

export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'MALFORMED_REQUEST'
  | 'BAD_REQUEST'
  | 'INVALID_CREDENTIALS'
  | 'UNAUTHENTICATED'
  | 'ACCESS_DENIED'
  | 'NOT_FOUND'
  | 'METHOD_NOT_ALLOWED'
  | 'NOT_ACCEPTABLE'
  | 'CONFLICT'
  | 'UNSUPPORTED_MEDIA_TYPE'
  | 'PAYLOAD_TOO_LARGE'
  | 'IDEMPOTENCY_CONFLICT'
  | 'WALLET_LOCKED'
  | 'LIMIT_EXCEEDED'
  | 'DAILY_LIMIT_EXCEEDED'
  | 'INSUFFICIENT_FUNDS'
  | 'RECIPIENT_NOT_FOUND'
  | 'SAME_WALLET'
  | 'CURRENCY_MISMATCH'
  | 'RATE_LIMITED'
  | 'ADMIN_TARGET'
  | 'STATE_UNCHANGED'
  | 'INTERNAL_ERROR';

export interface ApiErrorResponse {
  code: ErrorCode;
  message: string;
  path: string;
  requestId: string;
  status: number;
  timestamp: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  email: string;
  token: string;
  username: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  username: string;
}

export type UserRole = 'USER' | 'ADMIN';

export interface UserResponse {
  email: string;
  role: UserRole;
  username: string;
}

export interface AdminUserItem {
  active: boolean;
  createdAt: string;
  displayName?: string | null;
  email: string;
  id: number;
  role: UserRole;
  username: string;
  walletId?: string | null;
  walletStatus?: WalletStatus | null;
}

export interface AdminUserPage {
  items: AdminUserItem[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

export interface AdminActionRequest {
  reason: string;
}

export interface ProfileResponse {
  displayName?: string | null;
  email: string;
  role: UserRole;
  username: string;
}

export interface UpdateProfileRequest {
  displayName: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export type WalletCurrency = 'VND';
export type WalletStatus = 'ACTIVE' | 'LOCKED';

export interface WalletResponse {
  balance: string;
  currency: WalletCurrency;
  id: string;
  status: WalletStatus;
}

export interface TopUpRequest {
  amount: string;
}

export interface TransferRequest {
  amount: string;
  fromWalletId: string;
  note?: string;
  toUsername: string;
}

export type TransactionStatus = 'PENDING' | 'COMPLETED' | 'FAILED' | 'REVERSED';

export type TransactionType = 'TOP_UP' | 'TRANSFER';
export type TransactionDirection = 'IN' | 'OUT';

export interface AdminTransactionItem {
  amount: string;
  createdAt: string;
  id: string;
  recipientId: number;
  recipientUsername: string;
  reference: string;
  senderId?: number | null;
  senderUsername?: string | null;
  status: TransactionStatus;
  type: TransactionType;
}

export interface AdminTransactionPage {
  items: AdminTransactionItem[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

export type AuditAction =
  | 'REGISTER'
  | 'LOGIN'
  | 'TOP_UP'
  | 'TRANSFER'
  | 'LOGOUT'
  | 'REFRESH_REUSE'
  | 'PASSWORD_CHANGE'
  | 'USER_LOCK'
  | 'USER_UNLOCK'
  | 'WALLET_LOCK'
  | 'WALLET_UNLOCK';

export type AuditOutcome = 'SUCCESS' | 'FAILURE';

export interface AdminAuditItem {
  action: AuditAction;
  actorId: number | null;
  actorUsername: string | null;
  createdAt: string;
  id: number;
  outcome: AuditOutcome;
  reason: string | null;
  requestId: string;
  targetId: number | null;
  targetUsername: string | null;
  transactionReference: string | null;
}

export interface AdminAuditPage {
  items: AdminAuditItem[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

export interface TransactionItem {
  amount: string;
  balanceAfter: string;
  counterpartyUsername?: string | null;
  createdAt: string;
  direction: TransactionDirection;
  id: string;
  note?: string | null;
  reference: string;
  status: TransactionStatus;
  type: TransactionType;
}

export interface TransactionPage {
  items: TransactionItem[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

export interface TransactionResponse {
  amount: string;
  balanceAfter: string;
  reference: string;
  status: TransactionStatus;
  transactionId: string;
}
