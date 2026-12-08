import type { LoginRequest, RegisterRequest } from '../../api/types';

export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 50;
export const USERNAME_PATTERN = /^[A-Za-z0-9._-]+$/;

export const EMAIL_MAX_LENGTH = 254;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_BYTES = 72;

export type LoginFieldErrors = Partial<Record<keyof LoginRequest, string>>;
export type RegisterFieldErrors = Partial<Record<keyof RegisterRequest, string>>;

function getUtf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).length;
}

export function validateEmail(email: string): string | undefined {
  const trimmed = email.trim();
  if (!trimmed) {
    return 'Vui lòng nhập email.';
  }
  if (trimmed.length > EMAIL_MAX_LENGTH || !EMAIL_PATTERN.test(trimmed)) {
    return 'Email không đúng định dạng.';
  }
  return undefined;
}

export function validateUsername(username: string): string | undefined {
  const trimmed = username.trim();
  if (!trimmed) {
    return 'Vui lòng nhập tên đăng nhập.';
  }
  if (trimmed.length < USERNAME_MIN_LENGTH || trimmed.length > USERNAME_MAX_LENGTH) {
    return `Tên đăng nhập phải có từ ${USERNAME_MIN_LENGTH} đến ${USERNAME_MAX_LENGTH} ký tự.`;
  }
  if (!USERNAME_PATTERN.test(trimmed)) {
    return 'Tên đăng nhập chỉ được chứa chữ cái (A-Z, a-z), số (0-9) và ký tự . _ -';
  }
  return undefined;
}

export function validateLoginPassword(password: string): string | undefined {
  if (!password) {
    return 'Vui lòng nhập mật khẩu.';
  }
  if (getUtf8ByteLength(password) > PASSWORD_MAX_BYTES) {
    return `Mật khẩu không được vượt quá ${PASSWORD_MAX_BYTES} byte UTF-8.`;
  }
  return undefined;
}

export function validateRegisterPassword(password: string): string | undefined {
  if (!password) {
    return 'Vui lòng nhập mật khẩu.';
  }
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Mật khẩu phải có ít nhất ${PASSWORD_MIN_LENGTH} ký tự.`;
  }
  if (getUtf8ByteLength(password) > PASSWORD_MAX_BYTES) {
    return `Mật khẩu không được vượt quá ${PASSWORD_MAX_BYTES} ký tự (tối đa ${PASSWORD_MAX_BYTES} byte UTF-8).`;
  }
  return undefined;
}

export function validateLoginForm(values: LoginRequest): LoginFieldErrors {
  const errors: LoginFieldErrors = {};
  const emailError = validateEmail(values.email);
  if (emailError) {
    errors.email = emailError;
  }

  const passwordError = validateLoginPassword(values.password);
  if (passwordError) {
    errors.password = passwordError;
  }

  return errors;
}

export function validateRegisterForm(values: RegisterRequest): RegisterFieldErrors {
  const errors: RegisterFieldErrors = {};
  const usernameError = validateUsername(values.username);
  if (usernameError) {
    errors.username = usernameError;
  }

  const emailError = validateEmail(values.email);
  if (emailError) {
    errors.email = emailError;
  }

  const passwordError = validateRegisterPassword(values.password);
  if (passwordError) {
    errors.password = passwordError;
  }

  return errors;
}
