const USER_ID_PATTERN = /^[1-9]\d{0,17}$/;
const USER_ID_ERROR = 'ID người dùng phải là số nguyên dương.';

export function validateUserIdFilter(userId: string): string | undefined {
  if (userId && !USER_ID_PATTERN.test(userId)) {
    return USER_ID_ERROR;
  }
  return undefined;
}
