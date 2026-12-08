import Link from "@/components/Link";
import Image from "next/image";
import type { ReactNode } from "react";
import {
  Gamepad2,
  Sliders,
  Calendar,
  Sparkles,
  Star,
  Flame,
  Trophy,
  History,
  TrendingUp,
} from "lucide-react";
import { getTranslations } from "@/i18n/server";

import GameRow from "./GameRow";
import FreeGamesRow from "./FreeGamesRow";
import GameSearchAutocomplete from "./GameSearchAutocomplete";
import { Game, FreeGame } from "../types";
import { gameCoverUrl } from "../utils";

export interface GamesPageViewProps {
  locale: string;
  /**
   * Locale-prefixed path the search box and filter form submit to, e.g.
   * "/en/games/search".
   *
   * A prop rather than a constant because the browse route (/[locale]/games) and
   * the search route (/[locale]/games/search) render this same component, and
   * submitting a query to /games would land on the static browse page that no
   * longer reads searchParams — the filters would silently do nothing.
   */
  searchPath: string;
  query: string;
  genre: string;
  platform: string;
  sort: string;
  page: number;
  isSearching: boolean;
  /**
   * Optional client-rendered results area, used by the /games/search route:
   * the page is a static shell and the slot fetches search results in the
   * browser (the route no longer reads searchParams server-side). When absent
   * the original behaviour applies: isSearching drives the inline results
   * section vs. the browse dashboard.
   */
  searchSlot?: ReactNode;
  searchResults: Game[];
  freeGames: FreeGame[];
  popular: Game[];
  recentlyReleased: Game[];
  comingSoon: Game[];
  mostAnticipated: Game[];
  nostalgia: Game[];
  steamTopSellers: Game[];
  topRated: Game[];
  trendingMobile: Game[];
}

/**
 * Pagination links must stay on the search route and be locale-prefixed: they
 * are locale-less raw hrefs, so `buildPageHref` composes them from searchPath
 * rather than hardcoding `/games`, which would bounce an Arabic visitor to the
 * English route and drop the filters.
 */
function buildPageHref(props: GamesPageViewProps, page: number): string {
  const params = new URLSearchParams();
  if (props.query) params.set("query", props.query);
  if (props.genre) params.set("genre", props.genre);
  if (props.platform) params.set("platform", props.platform);
  if (props.sort) params.set("sort", props.sort);
  params.set("page", String(page));
  return `${props.searchPath}?${params.toString()}`;
}

export default function GamesPageView(props: GamesPageViewProps) {
  const {
    locale,
    searchPath,
    query,
    genre,
    platform,
    sort,
    page,
    isSearching,
    searchResults,
    searchSlot,
    freeGames,
    popular,
    recentlyReleased,
    comingSoon,
    mostAnticipated,
    nostalgia,
    steamTopSellers,
    topRated,
    trendingMobile,
  } = props;

  const t = getTranslations(locale);

  const genres = [
    {
      value: "",
      label: t("games.filter.any") + " " + t("games.filter.genre"),
    },
    { value: "rpg", label: t("games.filter.genres.rpg") },
    { value: "shooter", label: t("games.filter.genres.shooter") },
    { value: "fighting", label: t("games.filter.genres.fighting") },
    { value: "racing", label: t("games.filter.genres.racing") },
    { value: "strategy", label: t("games.filter.genres.strategy") },
    { value: "adventure", label: t("games.filter.genres.adventure") },
    { value: "indie", label: t("games.filter.genres.indie") },
  ];

  const platforms = [
    {
      value: "",
      label: t("games.filter.any") + " " + t("games.filter.platform"),
    },
    { value: "pc", label: t("games.filter.platforms.pc") },
    { value: "ps5", label: t("games.filter.platforms.ps5") },
    { value: "xboxSeries", label: t("games.filter.platforms.xboxSeries") },
    { value: "switch", label: t("games.filter.platforms.switch") },
  ];

  const sortOptions = [
    { value: "relevance", label: t("games.filter.sortOptions.relevance") },
    { value: "title", label: t("games.filter.sortOptions.title") },
    {
      value: "release_date",
      label: t("games.filter.sortOptions.release_date"),
    },
    { value: "rating", label: t("games.filter.sortOptions.rating") },
  ];

  return (
    <div className="w-full flex flex-col text-white">
      <main className="grow max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8 space-y-10">
        {/* Games Directory Header */}
        <div className="glass-panel border border-white/10 p-6 rounded-3xl flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-xl relative">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-linear-to-tr rounded-2xl text-white">
              <Gamepad2 className="w-6 h-6 text-light-blue" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-white">
                {t("games.header")}
              </h1>
            </div>
          </div>

          <GameSearchAutocomplete
            locale={locale}
            initialQuery={query}
            placeholder={t("games.searchPlaceholder")}
            submitText={t("games.search")}
          />
        </div>

        {/* Filter Toolbar */}
        <form
          method="GET"
          action={searchPath}
          className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-white/5 border border-white/5 p-4 rounded-2xl items-center"
        >
          {/* Hidden input to preserve active text query */}
          {query && <input type="hidden" name="query" value={query} />}

          {/* Genre select */}
          <div className="space-y-1">
            <label
              htmlFor="game-filter-genre"
              className="text-[10px] uppercase font-bold text-gray-400"
            >
              {t("games.filter.genre")}
            </label>
            <select
              name="genre"
              id="game-filter-genre"
              defaultValue={genre}
              className="w-full p-2.5 bg-dark-bg border border-white/10 rounded-xl text-xs focus:outline-none focus:border-light-blue text-white"
            >
              {genres.map((g) => (
                <option key={g.value} value={g.value}>
                  {g.label}
                </option>
              ))}
            </select>
          </div>

          {/* Platform select */}
          <div className="space-y-1">
            <label
              htmlFor="game-filter-platform"
              className="text-[10px] uppercase font-bold text-gray-400"
            >
              {t("games.filter.platform")}
            </label>
            <select
              name="platform"
              id="game-filter-platform"
              defaultValue={platform}
              className="w-full p-2.5 bg-dark-bg border border-white/10 rounded-xl text-xs focus:outline-none focus:border-light-blue text-white"
            >
              {platforms.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          {/* Sort select */}
          <div className="space-y-1">
            <label
              htmlFor="game-filter-sort"
              className="text-[10px] uppercase font-bold text-gray-400"
            >
              {t("games.filter.sort")}
            </label>
            <select
              name="sort"
              id="game-filter-sort"
              defaultValue={sort}
              className="w-full p-2.5 bg-dark-bg border border-white/10 rounded-xl text-xs focus:outline-none focus:border-light-blue text-white"
            >
              {sortOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          {/* Apply button */}
          <div className="pt-5 sm:pt-4">
            <button
              type="submit"
              id="game-filter-submit"
              className="w-full py-2.5 bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/20 text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 transition-all"
            >
              <Sliders className="w-4 h-4 text-light-blue" />
              <span>{t("games.filter.apply")}</span>
            </button>
          </div>
        </form>

        {/* Content Area */}
        {searchSlot ? (
          searchSlot
        ) : isSearching ? (
          // 1. Search Results Section
          <section className="space-y-6">
            <h2 className="text-xl font-bold bg-linear-to-r from-white to-light-blue bg-clip-text text-transparent flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-light-blue" />
              <span>
                {t("games.list.searchResults")} ({searchResults.length})
              </span>
            </h2>

            {searchResults.length === 0 ? (
              <div className="text-center py-20 text-gray-400 glass-panel border border-white/5 rounded-3xl">
                {t("games.list.noResults")}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-6">
                {searchResults.map((game) => {
                  const rating = game.total_rating
                    ? Math.round(game.total_rating) / 10
                    : 0;
                  return (
                    <Link
                      key={game.id}
                      href={`/games/${game.id}`}
                      prefetch={false}
                      className="group flex flex-col rounded-2xl overflow-hidden glass-panel glass-panel-hover border border-white/10 relative p-3 gap-3 shadow-md"
                    >
                      <div className="relative w-full aspect-3/4 rounded-xl overflow-hidden">
                        <Image
                          src={gameCoverUrl(game)}
                          alt={game.name}
                          fill
                          sizes="(max-width: 640px) 50vw, 150px"
                          className="object-cover transition-transform duration-500 group-hover:scale-105"
                          unoptimized={!game.cover}
                        />
                        {rating > 0 && (
                          <span className="absolute top-2 right-2 flex items-center gap-0.5 bg-dark-bg/85 border border-white/10 px-1.5 py-0.5 rounded-lg text-[10px] font-bold text-yellow-400">
                            <Star className="w-3 h-3 fill-yellow-400" />
                            <span>{rating.toFixed(1)}</span>
                          </span>
                        )}
                      </div>
                      <h3 className="font-extrabold text-xs text-white group-hover:text-light-blue line-clamp-2 transition-colors min-h-[32px] leading-snug">
                        {game.name}
                      </h3>
                    </Link>
                  );
                })}
              </div>
            )}

            {/* Pagination */}
            {searchResults.length > 0 && (
              <div className="flex justify-center items-center gap-4 pt-8 pb-4">
                {page > 1 ? (
                  <Link
                    href={buildPageHref(props, page - 1)}
                    className="px-6 py-2.5 bg-white/5 border border-white/10 hover:bg-white/10 hover:border-white/20 text-sm font-bold rounded-xl flex items-center gap-2 transition-all"
                  >
                    <span>{t("common.previous") || "Previous"}</span>
                  </Link>
                ) : (
                  <button
                    disabled
                    className="px-6 py-2.5 bg-white/5 border border-white/5 text-gray-500 text-sm font-bold rounded-xl flex items-center gap-2 cursor-not-allowed"
                  >
                    <span>{t("common.previous") || "Previous"}</span>
                  </button>
                )}

                <span className="text-sm font-bold text-gray-300">{page}</span>

                {searchResults.length === 50 ? (
                  <Link
                    href={buildPageHref(props, page + 1)}
                    className="px-6 py-2.5 bg-linear-to-r from-secondary-blue to-light-blue text-white text-sm font-bold rounded-xl flex items-center gap-2 shadow-md shadow-light-blue/15 hover:opacity-95 active:scale-95 transition-all"
                  >
                    <span>{t("common.next") || "Next"}</span>
                  </Link>
                ) : (
                  <button
                    disabled
                    className="px-6 py-2.5 bg-white/5 border border-white/5 text-gray-500 text-sm font-bold rounded-xl flex items-center gap-2 cursor-not-allowed"
                  >
                    <span>{t("common.next") || "Next"}</span>
                  </button>
                )}
              </div>
            )}
          </section>
        ) : (
          // 2. Default Browse dashboard
          <div className="space-y-12">
            {/* Free Games Promo */}
            <FreeGamesRow
              games={freeGames}
              title={t("games.list.freeGames.header")}
            />

            {/* Popular Right Now */}
            <section className="space-y-6">
              <h2 className="text-xl font-black text-white flex items-center gap-2">
                <Star className="w-5 h-5 text-light-blue fill-light-blue" />
                <span>{t("games.list.popular.title")}</span>
              </h2>

              <div className="flex gap-4 overflow-x-auto pb-4 px-1 scrollbar">
                {popular.map((game, index) => (
                  <Link
                    key={game.id}
                    href={`/games/${game.id}`}
                    prefetch={false}
                    className="group shrink-0 w-44 rounded-2xl overflow-hidden glass-panel glass-panel-hover border border-white/10 p-3 flex flex-col gap-3 shadow-md"
                  >
                    <div className="relative w-full aspect-3/4 rounded-xl overflow-hidden">
                      <Image
                        src={gameCoverUrl(game)}
                        alt={game.name}
                        fill
                        sizes="150px"
                        className="object-cover"
                        unoptimized={!game.cover}
                      />
                      <span className="absolute top-2 left-2 bg-dark-bg/85 border border-white/10 px-2 py-0.5 rounded text-[10px] font-bold text-gray-300">
                        #{index + 1}
                      </span>
                    </div>
                    <h3 className="font-extrabold text-xs text-white group-hover:text-light-blue line-clamp-2 min-h-[32px] transition-colors leading-snug">
                      {game.name}
                    </h3>
                  </Link>
                ))}
              </div>
            </section>

            <GameRow
              title={t("games.list.trendingMobile.title")}
              icon={<TrendingUp className="w-5 h-5 text-light-blue" />}
              games={trendingMobile}
            />

            <GameRow
              title={t("games.list.mostAnticipated.title")}
              icon={<Flame className="w-5 h-5 text-light-blue" />}
              games={mostAnticipated}
              showCountdown={true}
            />

            <GameRow
              title={t("games.list.steamTopSellers.title")}
              icon={<Sparkles className="w-5 h-5 text-light-blue" />}
              games={steamTopSellers}
            />

            {/* Recently Released & Coming Soon Grid Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Recently Released */}
              <section className="space-y-5">
                <h2 className="text-xl font-black text-white flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-light-blue" />
                  <span>{t("games.list.recentlyReleased.title")}</span>
                </h2>

                <div className="grid grid-cols-2 gap-4">
                  {recentlyReleased.slice(0, 4).map((game) => (
                    <Link
                      key={game.id}
                      href={`/games/${game.id}`}
                      prefetch={false}
                      className="group flex gap-3 p-3 rounded-2xl glass-panel glass-panel-hover border border-white/10 shadow-sm"
                    >
                      <div className="relative w-16 h-20 rounded-lg overflow-hidden shrink-0">
                        <Image
                          src={gameCoverUrl(game)}
                          alt={game.name}
                          fill
                          sizes="64px"
                          className="object-cover"
                          unoptimized={!game.cover}
                        />
                      </div>
                      <div className="flex flex-col justify-center">
                        <h3 className="font-bold text-xs text-white group-hover:text-light-blue line-clamp-2 leading-tight transition-colors">
                          {game.name}
                        </h3>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>

              {/* Coming Soon */}
              <section className="space-y-5">
                <h2 className="text-xl font-black text-white flex items-center gap-2">
                  <Gamepad2 className="w-5 h-5 text-light-blue" />
                  <span>{t("games.list.comingSoon.title")}</span>
                </h2>

                <div className="grid grid-cols-2 gap-4">
                  {comingSoon.slice(0, 4).map((game) => (
                    <Link
                      key={game.id}
                      href={`/games/${game.id}`}
                      prefetch={false}
                      className="group flex gap-3 p-3 rounded-2xl glass-panel glass-panel-hover border border-white/10 shadow-sm"
                    >
                      <div className="relative w-16 h-20 rounded-lg overflow-hidden shrink-0">
                        <Image
                          src={gameCoverUrl(game)}
                          alt={game.name}
                          fill
                          sizes="64px"
                          className="object-cover"
                          unoptimized={!game.cover}
                        />
                      </div>
                      <div className="flex flex-col justify-center">
                        <h3 className="font-bold text-xs text-white group-hover:text-light-blue line-clamp-2 leading-tight transition-colors">
                          {game.name}
                        </h3>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            </div>

            <GameRow
              title={t("games.list.nostalgiaCorner.title")}
              icon={<History className="w-5 h-5 text-light-blue" />}
              games={nostalgia}
            />

            <GameRow
              title={t("games.list.topRated.title")}
              icon={<Trophy className="w-5 h-5 text-light-blue" />}
              games={topRated}
            />
          </div>
        )}
      </main>
    </div>
  );
}
