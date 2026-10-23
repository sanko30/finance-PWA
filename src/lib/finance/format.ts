// Утилиты форматирования валюты и дат

import { format, parseISO, startOfMonth, endOfMonth, isWithinInterval, subMonths } from "date-fns";
import { ru } from "date-fns/locale";

export const CURRENCY_SYMBOLS: Record<string, string> = {
  RUB: "₽",
  USD: "$",
  EUR: "€",
};

export const CURRENCY_LOCALES: Record<string, string> = {
  RUB: "ru-RU",
  USD: "en-US",
  EUR: "de-DE",
};

/**
 * Форматирует сумму из копеек в человекочитаемый вид
 * @param kopecks сумма в копейках (целое число)
 * @param currency код валюты
 * @param withSign добавлять знак +/-
 */
export function formatMoney(kopecks: number, currency: string = "RUB", withSign: boolean = false): string {
  const rubles = kopecks / 100;
  const symbol = CURRENCY_SYMBOLS[currency] || "₽";
  const locale = CURRENCY_LOCALES[currency] || "ru-RU";

  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: rubles % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(rubles));

  const sign = kopecks < 0 ? "−" : withSign ? "+" : "";
  return `${sign}${formatted} ${symbol}`.trim();
}

export function formatMoneyShort(kopecks: number, currency: string = "RUB"): string {
  const rubles = Math.abs(kopecks / 100);
  const symbol = CURRENCY_SYMBOLS[currency] || "₽";

  if (rubles >= 1_000_000) {
    return `${(rubles / 1_000_000).toFixed(1).replace(".0", "")} млн ${symbol}`;
  }
  if (rubles >= 100_000) {
    return `${Math.round(rubles / 1000)} тыс ${symbol}`;
  }
  return formatMoney(kopecks, currency);
}

export function formatDate(iso: string, pattern: string = "d MMM"): string {
  try {
    return format(parseISO(iso), pattern, { locale: ru });
  } catch {
    return iso;
  }
}

export function formatDateTime(iso: string): string {
  return formatDate(iso, "d MMM yyyy, HH:mm");
}

export function getMonthBounds(date: Date = new Date()) {
  return {
    start: startOfMonth(date),
    end: endOfMonth(date),
  };
}

export function isThisMonth(iso: string, refDate: Date = new Date()): boolean {
  try {
    const date = parseISO(iso);
    const { start, end } = getMonthBounds(refDate);
    return isWithinInterval(date, { start, end });
  } catch {
    return false;
  }
}

export function isSameMonth(isoA: string, isoB: string): boolean {
  try {
    const a = parseISO(isoA);
    const b = parseISO(isoB);
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth();
  } catch {
    return false;
  }
}

export function lastNMonthsLabels(n: number): string[] {
  const labels: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = subMonths(new Date(), i);
    labels.push(format(d, "MMM", { locale: ru }));
  }
  return labels;
}

export function todayISO(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  const local = new Date(now.getTime() - offset * 60 * 1000);
  return local.toISOString().slice(0, 10);
}

export function uid(): string {
  // Простой генератор ID без внешних зависимостей
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}
