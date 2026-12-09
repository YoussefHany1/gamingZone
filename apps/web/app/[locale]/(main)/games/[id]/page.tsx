import Link from "@/components/Link";
import { Metadata } from "next";
import type { GameData } from "@gaming-zone/core";
import GameDetailsClient from "@/features/gameDetails/components/GameDetailsClient";
import type {
  GameBriefView,
  GameDetailsView,
} from "@/features/gameDetails/types";
import {
  fetchGameDetails,
  fetchPcRequirements,
} from "@/features/gameDetails/services/api";
import { fetchGamesList } from "@/features/games";
import {
  formatLanguageRows,
  formatPlayTime,
} from "@/features/gameDetails/utils";
import { storeMap } from "@/features/gameDetails/constants";
import { getTranslations } from "@/i18n/server";
import {
  createLocalizedAlternates,
  getSiteBaseUrl,
  localizedUrl,
  SiteLocale,
} from "@/lib/metadata";
import { absoluteUrl, serializeJsonLd } from "@/lib/structuredData";

// Prerender popular game pages so they are served from the Vercel CDN instead
// of running a function (IGDB proxy + Steam scrape) on every request.
//
// 7 days is the sole freshness mechanism. Game data does drift (aggregate
// ratings, release dates, store availability), but slowly — and 24h meant
// every visited game id x 2 locales regenerated daily, forever. On Hobby this
// was the widest fanout in the app (both Active CPU and ISR writes).
//
// Note this export is inert on its own. Next derives a route's revalidate from
// the lowest TTL among the data-cache entries its render touches, so the
// matching `revalidate` in @/features/gameDetails/services/api.ts must move in
// step or this silently drops back to that lower value.
//
// Both data fetches (game details + PC requirements) are in the data cache with
// the same TTL, so a regeneration reads the backend at most once per entry.
export const revalidate = 604800;

const PRERENDERED_GAME_LIMIT = 60;

const PRERENDERED_LISTS = [
  "popular",
  "top-rated",
  "recently-released",
  "steam-top-sellers",
  "trending-mobile",
] as const;

function toGameBriefView(game: {
  id: number;
  name: string;
  cover?: { image_id?: string };
}): GameBriefView {
  return {
    id: game.id,
    name: game.name,
    cover: game.cover?.image_id ? { image_id: game.cover.image_id } : undefined,
  };
}

function toGameDetailsView(game: GameData): GameDetailsView {
  return {
    id: game.id,
    name: game.name,
    summary: game.summary,
    cover: game.cover?.image_id ? { image_id: game.cover.image_id } : undefined,
    total_rating_count: game.total_rating_count,
    release_dates: game.release_dates
      ?.slice(0, 1)
      .map(({ human }) => ({ human })),
    platforms: game.platforms
      ?.slice(0, 4)
      .map(({ name, abbreviation }) => ({ name, abbreviation })),
    genres: game.genres?.map(({ id, name }) => ({ id, name })),
    game_modes: game.game_modes?.map(({ id, name }) => ({ id, name })),
    involved_companies: game.involved_companies?.map(
      ({ developer, publisher, company }) => ({
        developer,
        publisher,
        company: { name: company.name },
      }),
    ),
    game_engines: game.game_engines?.map(({ name }) => ({ name })),
    videos: game.videos
      ?.slice(0, 3)
      .map(({ video_id, name }) => ({ video_id, name })),
    screenshots: game.screenshots
      ?.slice(0, 12)
      .map(({ image_id }) => ({ image_id })),
    collections: game.collections?.slice(0, 1).map((collection) => ({
      games: collection.games?.map(toGameBriefView),
    })),
    similar_games: game.similar_games?.slice(0, 6).map(toGameBriefView),
  };
}

export async function generateStaticParams() {
  try {
    const lists = await Promise.all(
      PRERENDERED_LISTS.map((endpoint) => fetchGamesList(endpoint)),
    );
    const ids = [
      ...new Set(
        lists.flatMap((games) => games.map((g) => g.id.toString())),
      ),
    ].slice(0, PRERENDERED_GAME_LIMIT);
    return ids.map((id) => ({ id }));
  } catch (error) {
    // Swallowing this degrades every game page to a cold dynamic render, so an
    // IGDB outage at build time silently converts the ISR budget into a
    // per-request invocation. Surface it in the build log.
    console.error(
      "[games/[id]] generateStaticParams failed — no game pages will be " +
        "prerendered and every game hit will run a function:",
      error,
    );
    return [];
  }
}

export async function generateMetadata(props: {
  params: Promise<{ id: string; locale: string }>;
}): Promise<Metadata> {
  const params = await props.params;
  const { id, locale } = params;

  const game = await fetchGameDetails(id);
  if (!game) {
    return {
      title:
        locale === "en"
          ? "Game Details | Gaming Zone"
          : "تفاصيل اللعبة | Gaming Zone",
      icons: {
        icon: "/assets/icon.webp",
      },
    };
  }

  const siteLocale: SiteLocale = locale === "ar" ? "ar" : "en";
  const coverUrl = game.cover
    ? `https://images.igdb.com/igdb/image/upload/t_screenshot_med/${game.cover.image_id}.webp`
    : "/assets/cover2.png";


  return {
    title: `Gaming Zone | ${game.name}`,
    description:
      game.summary ||
      (locale === "en"
        ? "Read game review, details, and system requirements."
        : "اقرأ مراجعة وتفاصيل ومواصفات تشغيل اللعبة."),
    alternates: createLocalizedAlternates(`/games/${id}`, siteLocale),
    icons: {
      icon: "/assets/icon.webp",
    },
    openGraph: {
      title: game.name,
      description:
        game.summary ||
        (locale === "en"
          ? "Game details and system requirements."
          : "تفاصيل اللعبة ومواصفات تشغيلها."),
      images: [{ url: coverUrl, alt: game.name }],
      type: "video.other",
      siteName: "Gaming Zone",
      locale: siteLocale === "ar" ? "ar_EG" : "en_US",
    },
    twitter: {
      card: "summary_large_image",
      title: game.name,
      description:
        game.summary ||
        (locale === "en"
          ? "Game details and system requirements."
          : "تفاصيل اللعبة ومواصفات تشغيلها."),
      images: [coverUrl],
    },
  };
}

export default async function GameDetailsPage(props: {
  params: Promise<{ id: string; locale: string }>;
}) {
  const params = await props.params;
  const { id, locale } = params;

  const game = await fetchGameDetails(id);

  if (!game) {
    const t = getTranslations(locale);
    return (
      <div className="w-full flex flex-col text-white">
        <main className="grow flex flex-col justify-center items-center py-20 text-center">
          <h2 className="text-xl font-bold text-gray-400">
            {t("auth.errors.general")}
          </h2>
          <Link
            href="/games"
            className="mt-4 px-5 py-2.5 bg-light-blue rounded-xl text-sm font-semibold"
          >
            {t("games.details.backToGames")}
          </Link>
        </main>
      </div>
    );
  }

  const coverUrl = game.cover
    ? `https://images.igdb.com/igdb/image/upload/t_cover_big/${game.cover.image_id}.webp`
    : "/assets/image-not-found.webp";

  const rating = game.total_rating ? Math.round(game.total_rating) / 10 : 0;
  const playTime = formatPlayTime(game.game_time_to_beats);
  const languageRows = formatLanguageRows(game.language_supports || []);

  // PC requirements (PCGamingWiki primary, Steam fallback — resolved by the
  // backend and cached like the game details payload).
  const pcSpecs = await fetchPcRequirements(id);
  const gameView = toGameDetailsView(game);

  // Age rating info
  const esrbRating = game.age_ratings?.find((r) => r.organization === 2);
  const pegiRating = game.age_ratings?.find((r) => r.organization === 1);
  const activeAgeRating = esrbRating || pegiRating;

  const gameStores = (game.websites || [])
    .filter((w) => storeMap.some((sm) => sm.type === w.type))
    .map((w) => {
      const sm = storeMap.find((s) => s.type === w.type)!;
      return { ...w, ...sm };
    });

  const siteLocale: SiteLocale = locale === "ar" ? "ar" : "en";
  const baseUrl = getSiteBaseUrl();
  const canonicalUrl = localizedUrl(siteLocale, `/games/${id}`);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "VideoGame",
    name: game.name,
    description: game.summary || undefined,
    image: absoluteUrl(coverUrl, baseUrl),
    url: canonicalUrl,
    genre: game.genres?.map((g) => g.name),
    gamePlatform: game.platforms?.map((p) => p.name),
    ...(game.first_release_date && {
      releaseDate: new Date(game.first_release_date * 1000)
        .toISOString()
        .slice(0, 10),
    }),
    ...(game.total_rating &&
      game.total_rating_count && {
        aggregateRating: {
          "@type": "AggregateRating",
          ratingValue: (game.total_rating / 10).toFixed(1),
          bestRating: "10",
          ratingCount: game.total_rating_count,
        },
      }),
  };

  return (
    <div className="w-full flex flex-col text-white relative">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <GameDetailsClient
        game={gameView}
        pcSpecs={pcSpecs}
        rating={rating}
        playTime={playTime}
        languageRows={languageRows}
        activeAgeRating={activeAgeRating}
        gameStores={gameStores}
        coverUrl={coverUrl}
      />
    </div>
  );
}
