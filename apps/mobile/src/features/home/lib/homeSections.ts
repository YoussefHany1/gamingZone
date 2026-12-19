import type { SectionItem } from "../types";

/**
 * Builds the ordered list of home sections. Section keys are now stable
 * (no `refreshToken` embedded) so pull-to-refresh does not remount the
 * whole tree. Each section receives `refreshToken` as a prop and wires
 * it to its own `refetch(true)` internally (like ReleaseCalendar does).
 */
export function buildHomeSections(
  currentLang: string,
  _refreshToken: number,
): SectionItem[] {
  const website = currentLang === "ar" ? "true gaming" : "destructoid";

  return [
    { type: "slideshow", website, category: "news", _key: "slideshow" },
    // ── Immediate — pure UI, no fetch of its own ────────────────────────────
    { type: "quick_actions", _key: "quick_actions" },
    // ── Above the fold ──────────────────────────────────────────────────────
    { type: "free_games", _key: "free_games" },
    // NOTE: no `website` on the tab groups — the news feeds are all-sources
    // (as the stacked sections always were). Only the Slideshow is site-bound.
    { type: "weekly_summary", _key: "weekly_summary" },
    // ── Staggered — spread the network burst so fetches never stack up ─────
    { type: "recommended", _key: "recommended" },
    { type: "ad", _key: "ad_0" },
    // NOTE: no `website` on the tab groups — the news feeds are all-sources
    // (as the stacked sections always were). Only the Slideshow is site-bound.
    {
      type: "news_tabs",
      id: "news_tabs", // News | Reviews
      _key: `news_tabs_${currentLang}`,
    },
    { type: "events", _key: "events" },
    {
      type: "release_calendar",
      refreshToken: _refreshToken,
      _key: "release_calendar",
    },
    { type: "ad", _key: "ad_1" },
    {
      type: "news_tabs",
      id: "insight_tabs", // Esports | Hardware
      _key: `insight_tabs_${currentLang}`,
    },
  ];
}
