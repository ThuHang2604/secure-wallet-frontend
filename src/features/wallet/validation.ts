export const AMOUNT_PATTERN = /^[1-9][0-9]{0,16}$/;
export const AMOUNT_MAX_DIGITS = 17;
export const NOTE_MAX_LENGTH = 200;
export const RECIPIENT_USERNAME_MAX_LENGTH = 255;

export interface TransferFormValues {
  toUsername: string;
  amount: string;
  note: string;
}

export type TransferFieldErrors = Partial<Record<keyof TransferFormValues, string>>;

function hasControlCharacters(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if ((code >= 0x00 && code <= 0x1f) || (code >= 0x7f && code <= 0x9f)) {
      return true;
    }
  }
  return false;
}

/**
 * Keeps ASCII digits only (0-9), capped at 17 digits matching ^[1-9][0-9]{0,16}$.
 */
export function sanitizeWholeVndDigits(value: string): string {
  return value.replace(/[^0-9]/g, '').slice(0, AMOUNT_MAX_DIGITS);
}

export function validateWholeVndAmount(amount: string): string | undefined {
  if (!amount) {
    return 'Vui lòng nhập số tiền.';
  }
  if (!AMOUNT_PATTERN.test(amount)) {
    return 'Số tiền phải là số nguyên dương VND (tối đa 17 chữ số, bắt đầu từ 1–9).';
  }
  return undefined;
}

export function validateRecipientUsername(toUsername: string): string | undefined {
  const trimmed = toUsername.trim();
  if (!trimmed) {
    return 'Vui lòng nhập tên đăng nhập người nhận.';
  }
  if (trimmed.length > RECIPIENT_USERNAME_MAX_LENGTH) {
    return `Tên đăng nhập người nhận không được vượt quá ${RECIPIENT_USERNAME_MAX_LENGTH} ký tự.`;
  }
  if (hasControlCharacters(trimmed)) {
    return 'Tên đăng nhập người nhận chứa ký tự không hợp lệ.';
  }
  return undefined;
}

export function validateTransferNote(note: string): string | undefined {
  if (!note) {
    return undefined;
  }
  if (note.length > NOTE_MAX_LENGTH) {
    return `Ghi chú không được vượt quá ${NOTE_MAX_LENGTH} ký tự.`;
  }
  if (hasControlCharacters(note)) {
    return 'Ghi chú chứa ký tự điều khiển không hợp lệ.';
  }
  return undefined;
}

export function validateTransferForm(values: TransferFormValues): TransferFieldErrors {
  const errors: TransferFieldErrors = {};

  const recipientError = validateRecipientUsername(values.toUsername);
  if (recipientError) {
    errors.toUsername = recipientError;
  }

  const amountError = validateWholeVndAmount(values.amount);
  if (amountError) {
    errors.amount = amountError;
  }

  const noteError = validateTransferNote(values.note);
  if (noteError) {
    errors.note = noteError;
  }

  return errors;
}
