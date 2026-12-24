import type { ApiErrorResponse, ErrorCode } from './types';

export type ClientErrorCode = ErrorCode | 'NETWORK_ERROR' | 'TIMEOUT_ERROR' | 'UNKNOWN_ERROR';

const ERROR_CODE_MESSAGES: Record<ClientErrorCode, string> = {
  VALIDATION_ERROR: 'Dữ liệu nhập vào chưa hợp lệ. Vui lòng kiểm tra lại các trường thông tin.',
  MALFORMED_REQUEST: 'Yêu cầu không đúng định dạng dữ liệu. Vui lòng thử lại.',
  BAD_REQUEST: 'Không thể xử lý yêu cầu. Vui lòng kiểm tra lại thông tin.',
  INVALID_CREDENTIALS: 'Email hoặc mật khẩu không đúng, hoặc tài khoản đã bị vô hiệu hóa.',
  UNAUTHENTICATED: 'Phiên đăng nhập đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại.',
  ACCESS_DENIED: 'Bạn không có quyền thực hiện thao tác này.',
  NOT_FOUND: 'Không tìm thấy tài nguyên được yêu cầu.',
  METHOD_NOT_ALLOWED: 'Phương thức yêu cầu không được hỗ trợ.',
  NOT_ACCEPTABLE: 'Định dạng phản hồi không được hỗ trợ.',
  CONFLICT: 'Tên đăng nhập hoặc email đã được sử dụng.',
  UNSUPPORTED_MEDIA_TYPE: 'Định dạng dữ liệu gửi lên không được hỗ trợ.',
  PAYLOAD_TOO_LARGE: 'Dữ liệu gửi lên quá lớn. Vui lòng rút gọn rồi thử lại.',
  IDEMPOTENCY_CONFLICT:
    'Mã giao dịch (Idempotency-Key) đã được dùng cho một yêu cầu khác. Vui lòng thử lại.',
  WALLET_LOCKED: 'Ví liên quan hiện đang bị khóa, không thể thực hiện giao dịch.',
  LIMIT_EXCEEDED: 'Số tiền vượt quá hạn mức cho mỗi giao dịch.',
  DAILY_LIMIT_EXCEEDED: 'Số tiền vượt quá hạn mức giao dịch trong ngày.',
  INSUFFICIENT_FUNDS: 'Số dư ví không đủ để thực hiện giao dịch.',
  RECIPIENT_NOT_FOUND: 'Không tìm thấy người nhận với tên đăng nhập đã nhập.',
  SAME_WALLET: 'Không thể chuyển tiền cho chính ví của bạn.',
  CURRENCY_MISMATCH: 'Loại tiền tệ giữa các ví không khớp.',
  RATE_LIMITED: 'Bạn đang gửi quá nhiều yêu cầu. Vui lòng thử lại sau.',
  ADMIN_TARGET: 'Không thể khóa hoặc mở khóa tài khoản quản trị viên và ví của họ.',
  STATE_UNCHANGED: 'Tài khoản hoặc ví đã ở trạng thái này. Danh sách đã được tải lại.',
  INTERNAL_ERROR: 'Hệ thống đang gặp sự cố. Vui lòng thử lại sau.',
  NETWORK_ERROR: 'Không thể kết nối tới máy chủ. Vui lòng kiểm tra kết nối mạng.',
  TIMEOUT_ERROR: 'Kết nối tới máy chủ quá thời gian chờ. Vui lòng thử lại.',
  UNKNOWN_ERROR: 'Đã xảy ra lỗi không xác định. Vui lòng thử lại sau.',
};

const KNOWN_ERROR_CODES = new Set<string>(Object.keys(ERROR_CODE_MESSAGES));

export function isKnownErrorCode(value: unknown): value is ErrorCode {
  return (
    typeof value === 'string' &&
    KNOWN_ERROR_CODES.has(value) &&
    value !== 'NETWORK_ERROR' &&
    value !== 'TIMEOUT_ERROR' &&
    value !== 'UNKNOWN_ERROR'
  );
}

export function isApiErrorResponse(value: unknown): value is ApiErrorResponse {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.code === 'string' &&
    typeof candidate.status === 'number' &&
    typeof candidate.message === 'string' &&
    typeof candidate.path === 'string' &&
    typeof candidate.requestId === 'string' &&
    typeof candidate.timestamp === 'string'
  );
}

export function mapErrorCodeToMessage(
  code: ClientErrorCode,
  requestId?: string,
  retryAfterSeconds?: number,
): string {
  const baseMessage = ERROR_CODE_MESSAGES[code] ?? ERROR_CODE_MESSAGES.UNKNOWN_ERROR;
  if (code === 'INTERNAL_ERROR' && requestId) {
    return `${baseMessage} (Mã yêu cầu: ${requestId})`;
  }
  if (code === 'RATE_LIMITED' && retryAfterSeconds !== undefined) {
    return `${baseMessage} Thời gian chờ: ${retryAfterSeconds} giây.`;
  }
  return baseMessage;
}

export interface ApiErrorInit {
  code: ClientErrorCode;
  status: number;
  path?: string;
  requestId?: string;
  timestamp?: string;
  retryAfterSeconds?: number;
}

/**
 * Normalized API error that exposes localized Vietnamese messages mapped from `code`
 * and never leaks the backend's raw English `message`.
 */
export class ApiError extends Error {
  readonly code: ClientErrorCode;
  readonly status: number;
  readonly path?: string;
  readonly requestId?: string;
  readonly timestamp?: string;
  readonly retryAfterSeconds?: number;
  readonly userMessage: string;

  constructor({ code, status, path, requestId, timestamp, retryAfterSeconds }: ApiErrorInit) {
    const userMessage = mapErrorCodeToMessage(code, requestId, retryAfterSeconds);
    super(userMessage);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.path = path;
    this.requestId = requestId;
    this.timestamp = timestamp;
    this.retryAfterSeconds = retryAfterSeconds;
    this.userMessage = userMessage;
  }
}

export function normalizeBackendError(
  payload: unknown,
  fallbackStatus: number,
  retryAfterSeconds?: number,
): ApiError {
  if (isApiErrorResponse(payload)) {
    const code: ClientErrorCode = isKnownErrorCode(payload.code) ? payload.code : 'UNKNOWN_ERROR';
    return new ApiError({
      code,
      status: payload.status,
      path: payload.path,
      requestId: payload.requestId,
      timestamp: payload.timestamp,
      retryAfterSeconds,
    });
  }

  if (typeof payload === 'object' && payload !== null) {
    const partial = payload as Record<string, unknown>;
    const code: ClientErrorCode = isKnownErrorCode(partial.code) ? partial.code : 'UNKNOWN_ERROR';
    const status = typeof partial.status === 'number' ? partial.status : fallbackStatus;
    const requestId = typeof partial.requestId === 'string' ? partial.requestId : undefined;
    const path = typeof partial.path === 'string' ? partial.path : undefined;
    const timestamp = typeof partial.timestamp === 'string' ? partial.timestamp : undefined;

    return new ApiError({ code, status, path, requestId, timestamp, retryAfterSeconds });
  }

  return new ApiError({
    code: fallbackStatus === 401 ? 'UNAUTHENTICATED' : 'UNKNOWN_ERROR',
    status: fallbackStatus,
    retryAfterSeconds,
  });
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.userMessage;
  }
  return ERROR_CODE_MESSAGES.UNKNOWN_ERROR;
}
