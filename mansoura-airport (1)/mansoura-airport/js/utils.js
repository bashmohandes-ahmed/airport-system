// Small, dependency-free helpers used across the site.

export const qs = (selector, root = document) => root.querySelector(selector);
export const qsa = (selector, root = document) => [...root.querySelectorAll(selector)];

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

const timeFmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });
const dateFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: '2-digit', month: 'short' });
const dateTimeFmt = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
});
const moneyFmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export const formatTime = (iso) => timeFmt.format(new Date(iso));
export const formatDate = (iso) => dateFmt.format(new Date(iso));
export const formatDateTime = (iso) => dateTimeFmt.format(new Date(iso));
export const formatMoney = (n) => moneyFmt.format(Number(n) || 0);

export function formatDuration(startIso, endIso) {
  const minutes = Math.max(0, Math.round((new Date(endIso) - new Date(startIso)) / 60000));
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`;
}

const STATUS_TONE = {
  Scheduled: 'info',
  Boarding: 'success',
  Departed: 'neutral',
  Arrived: 'neutral',
  Delayed: 'warn',
  Cancelled: 'danger',
  Confirmed: 'success',
  Pending: 'warn',
  Paid: 'success',
  Refunded: 'neutral',
};

export function statusBadge(status) {
  const tone = STATUS_TONE[status] || 'neutral';
  return `<span class="badge badge-${tone}">${escapeHtml(status)}</span>`;
}

/** yyyy-mm-dd for today in the visitor's time zone (for <input type="date" min>). */
export function todayInputValue() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

export function debounce(fn, wait = 250) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

/** Turns a Supabase/PostgREST error into a readable message. */
export function errorMessage(error) {
  if (!error) return 'Something went wrong.';
  return error.message || error.details || String(error);
}

export function skeletons(count = 3) {
  return Array.from({ length: count }, () => '<div class="skeleton"></div>').join('');
}

export function emptyState(title, text = '') {
  return `<div class="empty"><strong>${escapeHtml(title)}</strong>${escapeHtml(text)}</div>`;
}
