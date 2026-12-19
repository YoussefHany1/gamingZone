import { I18nManager } from "react-native";
import type { Locale } from "date-fns";
import { format } from "date-fns";
import { ar, enUS, es, fr, hi, pt, ptBR } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react-native";
import type { Game } from "@/src/types/sharedTypes";
import { DAY_SECONDS } from "../../lib/calendarDates";

export const PAST_DAYS = 7;
export const FUTURE_DAYS = 30;
export const EMPTY_GAMES: Game[] = [];
export const EMPTY_PLATFORMS: NonNullable<Game["platforms"]> = [];
export const MAX_ROWS_PER_DAY = 5;
export const MAX_DOTS_PER_DAY = 3;
export const TTL_MS = 30 * 60_000;

const IS_RTL = I18nManager.isRTL;
export const PREV_ICON = IS_RTL ? ChevronRight : ChevronLeft;
export const NEXT_ICON = IS_RTL ? ChevronLeft : ChevronRight;

const LOCALES: Record<string, Locale> = {
  en: enUS,
  ar,
  es,
  fr,
  hi,
  "pt-BR": ptBR,
  "pt-PT": pt,
};

const WEEKDAY_WIDTH: Record<string, "narrow" | "short" | "abbreviated" | "wide"> = {
  en: "abbreviated",
  ar: "narrow",
  es: "abbreviated",
  fr: "abbreviated",
  hi: "narrow",
  "pt-BR": "short",
  "pt-PT": "short",
};

export function windowForToday(todayUtcTs: number): { from: number; to: number } {
  return {
    from: todayUtcTs - PAST_DAYS * DAY_SECONDS,
    to: todayUtcTs + (FUTURE_DAYS + 1) * DAY_SECONDS - 1,
  };
}

export function resolveLocale(lang: string): Locale {
  const exact = LOCALES[lang];
  if (exact) return exact;
  const base = lang.split("-")[0];
  return (base && LOCALES[base]) || enUS;
}

export function weekdayLabels(lang: string, locale: Locale): string[] {
  const base = lang.split("-")[0] ?? lang;
  const width = WEEKDAY_WIDTH[lang] ?? WEEKDAY_WIDTH[base] ?? "abbreviated";
  return Array.from({ length: 7 }, (_, i) => {
    const mondayFirst = ((i + 1) % 7) as 0 | 1 | 2 | 3 | 4 | 5 | 6;
    return locale.localize.day(mondayFirst, { width });
  });
}

export function monthLabel(locale: Locale, year: number, month: number): string {
  const anchor = new Date(year, month, 1, 12, 0, 0, 0);
  try {
    return format(anchor, "LLLL yyyy", { locale });
  } catch {
    return new Intl.DateTimeFormat(locale.code, {
      month: "long",
      year: "numeric",
    }).format(anchor);
  }
}

export function longDayLabel(locale: Locale, year: number, month: number, day: number): string {
  const anchor = new Date(year, month - 1, day, 12, 0, 0, 0);
  try {
    return format(anchor, "EEEE, d MMMM yyyy", { locale });
  } catch {
    return new Intl.DateTimeFormat(locale.code, {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(anchor);
  }
}