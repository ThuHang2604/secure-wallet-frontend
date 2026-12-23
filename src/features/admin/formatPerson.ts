export function formatPerson(
  username: string | null | undefined,
  userId: number | null | undefined,
): string {
  if (username == null || userId == null) {
    return '—';
  }
  return `${username} (#${userId})`;
}
