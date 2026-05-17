export function formatMoney(price?: number | null, currency = 'CNY'): string {
  if (price === null || price === undefined || Number.isNaN(Number(price))) return '-';
  try {
    return new Intl.NumberFormat('zh-CN', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(Number(price));
  } catch {
    return `${currency} ${Math.round(Number(price))}`;
  }
}

export function formatDateTime(value?: string | null): string {
  if (!value) return '-';
  const date = new Date(value.replace(' ', 'T') + (value.endsWith('Z') ? '' : 'Z'));
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('zh-CN', { hour12: false });
}

export function statusClass(status: string): string {
  if (status === 'success') return 'success';
  if (status === 'warning') return 'warning';
  if (status === 'error') return 'danger';
  return 'muted';
}
