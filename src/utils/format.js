const EMPTY = '—';

export function valueOrDash(value) {
  return value === null || value === undefined || value === '' ? EMPTY : String(value);
}

export function formatDate(value) {
  if (!value) return EMPTY;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return EMPTY;
  return new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: 'numeric' }).format(date);
}
