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

export type WalletCurrency = 'VND';
export type WalletStatus = 'ACTIVE' | 'LOCKED';

export interface WalletResponse {
  balance: string;
  currency: WalletCurrency;
  id: string;
  status: WalletStatus;
}
