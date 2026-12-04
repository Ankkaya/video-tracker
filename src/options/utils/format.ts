/** 秒数 -> hh:mm:ss / mm:ss */
export function formatTime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/** 时间戳 -> 友好显示 */
export function formatDate(timestamp: number, locale = navigator.language, now = Date.now()): string {
  const diff = now - timestamp;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  const relative = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  if (minutes < 1) return relative.format(0, 'second');
  if (minutes < 60) return relative.format(-minutes, 'minute');
  if (hours < 24) return relative.format(-hours, 'hour');
  if (days < 7) return relative.format(-days, 'day');
  return new Date(timestamp).toLocaleDateString(locale);
}

/** Date -> YYYY-MM-DD */
export function formatDateStr(d: Date): string {
  return d.toISOString().split('T')[0];
}

/** 校验域名合法性 */
export function isValidDomain(domain: string): boolean {
  const pattern = /^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?(\.[a-zA-Z]{2,})+$/;
  return pattern.test(domain);
}
