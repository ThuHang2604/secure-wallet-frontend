const dateFormatter = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function formatDateTime(isoDateTime: string): string {
  return dateFormatter.format(new Date(isoDateTime));
}
