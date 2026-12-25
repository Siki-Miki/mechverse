import type { Language, Translate } from "../i18n/I18nContext";

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_TIMESTAMP_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:?\d{2})$/;
const OFFSET_WITHOUT_COLON_PATTERN = /([+-]\d{2})(\d{2})$/;

const LOCALES: Record<Language, string> = {
  en: "en",
  ar: "ar-u-nu-latn",
};

const DATE_OPTIONS: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "short",
  day: "numeric",
};

const formatters = new Map<string, Intl.DateTimeFormat>();

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/** Reject rollovers such as 2026-02-30 or 2026-13-40. */
function isRealCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1) return false;
  const daysInMonth = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= daysInMonth[month - 1];
}

function formatterFor(language: Language, timeZone?: string): Intl.DateTimeFormat {
  const locale = LOCALES[language] ?? LOCALES.en;
  const key = `${locale}|${timeZone ?? ""}`;
  const cached = formatters.get(key);
  if (cached) return cached;
  const formatter = new Intl.DateTimeFormat(locale, timeZone ? { ...DATE_OPTIONS, timeZone } : DATE_OPTIONS);
  formatters.set(key, formatter);
  return formatter;
}

function formatCalendarDate(date: Date, language: Language, timeZone?: string): string {
  return formatterFor(language, timeZone).format(date);
}

/**
 * Format a project's `updatedAt` for display.
 *
 * - Legacy literals ("Today", "Yesterday", "Just now") are translated.
 * - `YYYY-MM-DD` is shown as that same calendar day (no timezone shift).
 * - Full ISO timestamps are shown in the user's local timezone unless one is given.
 * - Anything else (or anything invalid) is returned unchanged.
 */
export function formatProjectDate(
  updatedAt: string,
  language: Language,
  t: Translate,
  timeZone?: string,
): string {
  if (updatedAt === "Today") return t("projects.dates.today");
  if (updatedAt === "Yesterday") return t("projects.dates.yesterday");
  if (updatedAt === "Just now") return t("projects.dates.justNow");

  const dateOnly = DATE_ONLY_PATTERN.exec(updatedAt);
  if (dateOnly) {
    const year = Number(dateOnly[1]);
    const month = Number(dateOnly[2]);
    const day = Number(dateOnly[3]);
    if (!isRealCalendarDate(year, month, day)) return updatedAt;
    try {
      const date = new Date(0);
      date.setUTCHours(0, 0, 0, 0);
      date.setUTCFullYear(year, month - 1, day);
      return formatCalendarDate(date, language, "UTC");
    } catch {
      return updatedAt;
    }
  }

  const timestamp = ISO_TIMESTAMP_PATTERN.exec(updatedAt);
  if (timestamp) {
    const year = Number(timestamp[1]);
    const month = Number(timestamp[2]);
    const day = Number(timestamp[3]);
    if (!isRealCalendarDate(year, month, day)) return updatedAt;
    const normalized = updatedAt.replace(OFFSET_WITHOUT_COLON_PATTERN, "$1:$2");
    const date = new Date(normalized);
    if (Number.isNaN(date.getTime())) return updatedAt;
    try {
      return formatCalendarDate(date, language, timeZone);
    } catch {
      return updatedAt;
    }
  }

  return updatedAt;
}
