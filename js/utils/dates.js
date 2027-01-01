/**
 * Local calendar date utilities for Spender nodes.
 * Uses local YYYY-MM-DD calendar dates and UTC day-ordinals for DST-safe day diffs.
 */

function isValidCalendarYmd(year, month, day) {
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (year < 1900 || year > 2199 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

/**
 * Normalizes 'YYYY-MM-DD' or 'DD/MM/YYYY' strings to 'YYYY-MM-DD', or null if empty/invalid.
 */
export function normalizeIsoDate(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    return isValidCalendarYmd(y, m, d) ? `${y}-${pad2(m)}-${pad2(d)}` : null;
  }

  const esMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (esMatch) {
    const d = Number(esMatch[1]);
    const m = Number(esMatch[2]);
    const y = Number(esMatch[3]);
    return isValidCalendarYmd(y, m, d) ? `${y}-${pad2(m)}-${pad2(d)}` : null;
  }

  return null;
}

/**
 * Returns today's local calendar date as 'YYYY-MM-DD'.
 */
export function getTodayIsoDate(now = new Date()) {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

/**
 * Formats 'YYYY-MM-DD' as Spanish 'DD/MM/YYYY'.
 */
export function formatDateEs(isoDate) {
  const norm = normalizeIsoDate(isoDate);
  if (!norm) return '';
  const [y, m, d] = norm.split('-');
  return `${d}/${m}/${y}`;
}

function isoToUtcDayMs(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Computes visual status for a row's associated date relative to today's local date:
 * - 'none': no valid date associated
 * - 'completed': row is marked completed/highlighted (no circle, muted date text)
 * - 'overdue': diffDays < 0 (filled red circle with '!' + red date text)
 * - 'today': diffDays === 0 (filled node-color circle + normal date text)
 * - 'soon': 0 < diffDays < 3 (1 or 2 days left; empty node-color circle + normal date text)
 * - 'future': diffDays >= 3 (no circle + normal date text)
 */
export function computeDateStatus(isoDate, { completed = false, todayIso = getTodayIsoDate() } = {}) {
  const norm = normalizeIsoDate(isoDate);
  if (!norm) {
    return { kind: 'none', diffDays: null, formatted: '', iso: null };
  }

  const formatted = formatDateEs(norm);
  const diffDays = Math.round((isoToUtcDayMs(norm) - isoToUtcDayMs(todayIso)) / 86_400_000);

  if (completed) {
    return { kind: 'completed', diffDays, formatted, iso: norm };
  }
  if (diffDays < 0) {
    return { kind: 'overdue', diffDays, formatted, iso: norm };
  }
  if (diffDays === 0) {
    return { kind: 'today', diffDays, formatted, iso: norm };
  }
  if (diffDays < 3) {
    return { kind: 'soon', diffDays, formatted, iso: norm };
  }
  return { kind: 'future', diffDays, formatted, iso: norm };
}
