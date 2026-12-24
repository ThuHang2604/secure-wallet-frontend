const dateTimeFormatter = new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'medium',
  timeStyle: 'short',
});
const dayFormatter = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'full' });
const timeFormatter = new Intl.DateTimeFormat('vi-VN', { timeStyle: 'short' });

export function formatDateTime(isoDateTime: string): string {
  return dateTimeFormatter.format(new Date(isoDateTime));
}

export function formatDay(isoDateTime: string): string {
  return dayFormatter.format(new Date(isoDateTime));
}

export function formatTime(isoDateTime: string): string {
  return timeFormatter.format(new Date(isoDateTime));
}
