export const DISPLAY_NAME_MAX_LENGTH = 100;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;

export interface ChangePasswordFormValues {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export type ChangePasswordFieldErrors = Partial<Record<keyof ChangePasswordFormValues, string>>;

export function validateDisplayName(displayName: string): string | undefined {
  const trimmed = displayName.trim();
  if (!trimmed) {
    return 'Vui lòng nhập tên hiển thị.';
  }
  if (trimmed.length > DISPLAY_NAME_MAX_LENGTH) {
    return `Tên hiển thị không được vượt quá ${DISPLAY_NAME_MAX_LENGTH} ký tự.`;
  }
  return undefined;
}

export function validateChangePassword(
  values: ChangePasswordFormValues,
): ChangePasswordFieldErrors {
  const errors: ChangePasswordFieldErrors = {};

  if (!values.currentPassword) {
    errors.currentPassword = 'Vui lòng nhập mật khẩu hiện tại.';
  }
  if (!values.newPassword) {
    errors.newPassword = 'Vui lòng nhập mật khẩu mới.';
  } else if (values.newPassword.length < PASSWORD_MIN_LENGTH) {
    errors.newPassword = `Mật khẩu mới phải có ít nhất ${PASSWORD_MIN_LENGTH} ký tự.`;
  } else if (values.newPassword.length > PASSWORD_MAX_LENGTH) {
    errors.newPassword = `Mật khẩu mới không được vượt quá ${PASSWORD_MAX_LENGTH} ký tự.`;
  } else if (values.newPassword === values.currentPassword) {
    errors.newPassword = 'Mật khẩu mới phải khác mật khẩu hiện tại.';
  }
  if (values.confirmPassword !== values.newPassword) {
    errors.confirmPassword = 'Mật khẩu xác nhận không khớp.';
  }

  return errors;
}
