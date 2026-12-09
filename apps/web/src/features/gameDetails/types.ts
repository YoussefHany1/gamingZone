import React from "react";

import type {
  PcRequirements,
  Website,
  CollectionGame,
  SimilarGame,
} from "@gaming-zone/core";
import type { User } from "firebase/auth";
import type { TranslateFn } from "@/i18n/translate";

export type {
  GameData,
  PcRequirements,
  Website,
  CollectionGame,
  SimilarGame,
} from "@gaming-zone/core";

export interface AgeRatingInfo {
  organization: number;
  rating_category: number;
}

export interface GameStoreInfo extends Website {
  name: string;
  logo: string;
  bg: string;
}

export interface GameBriefView {
  id: number;
  name: string;
  cover?: { image_id?: string };
}

export interface GameDetailsView {
  id: number;
  name: string;
  summary?: string;
  cover?: { image_id?: string };
  total_rating_count?: number;
  release_dates?: { human?: string }[];
  platforms?: { name: string; abbreviation?: string }[];
  genres?: { id: number; name: string }[];
  game_modes?: { id: number; name: string }[];
  involved_companies?: {
    developer: boolean;
    publisher: boolean;
    company: { name: string };
  }[];
  game_engines?: { name: string }[];
  videos?: { video_id: string; name?: string }[];
  screenshots?: { image_id: string }[];
  collections?: { games?: GameBriefView[] }[];
  similar_games?: GameBriefView[];
}

export interface GameDetailsClientProps {
  game: GameDetailsView;
  pcSpecs: PcRequirements | null;
  rating: number;
  playTime: {
    main: number | null;
    mainExtra: number | null;
    completionist: number | null;
  } | null;
  languageRows: {
    name: string;
    Audio: boolean;
    Subtitles: boolean;
    Interface: boolean;
  }[];
  activeAgeRating: AgeRatingInfo | undefined;
  gameStores: GameStoreInfo[];
  coverUrl: string;
}

export interface GameHeroProps {
  t: TranslateFn;
  lang: string;
  game: GameDetailsView;
  coverUrl: string;
  rating: number;
  activeAgeRating: AgeRatingInfo | undefined;
  user: User | null;
  userRating: number;
  handleRateGame: (rating: number) => void;
  setListModalOpen: (open: boolean) => void;
}

export interface GameStoresGridProps {
  t: TranslateFn;
  lang: string;
  gameStores: GameStoreInfo[];
}

export interface GameAboutProps {
  t: TranslateFn;
  lang: string;
  summary?: string;
}

export interface GameScreenshotsProps {
  t: TranslateFn;
  lang: string;
  screenshots?: { image_id: string }[];
  activeScreenshotIdx: number | null;
  setActiveScreenshotIdx: (idx: number | null) => void;
  handleNextScreenshot: (e: React.MouseEvent) => void;
  handlePrevScreenshot: (e: React.MouseEvent) => void;
  zoomScale: number;
  setZoomScale: (scale: number) => void;
}

export interface GamePcRequirementsProps {
  t: TranslateFn;
  lang: string;
  pcSpecs: PcRequirements | null;
}

export interface GameLanguagesProps {
  t: TranslateFn;
  lang: string;
  languageRows: {
    name: string;
    Audio: boolean;
    Subtitles: boolean;
    Interface: boolean;
  }[];
}

export interface GameSeriesProps {
  t: TranslateFn;
  lang: string;
  seriesGames: CollectionGame[];
}

export interface GameSimilarProps {
  t: TranslateFn;
  lang: string;
  similarGames: SimilarGame[];
}

export interface GameSpecificationsProps {
  t: TranslateFn;
  lang: string;
  game: GameDetailsView;
}

export interface GamePlayTimeProps {
  t: TranslateFn;
  lang: string;
  playTime: {
    main: number | null;
    mainExtra: number | null;
    completionist: number | null;
  } | null;
}

export interface GameVideosProps {
  t: TranslateFn;
  lang: string;
  videos?: { name?: string; video_id: string }[];
  activeVideoId: string | null;
  setActiveVideoId: (id: string | null) => void;
}
