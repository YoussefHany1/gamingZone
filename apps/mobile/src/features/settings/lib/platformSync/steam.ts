import { logger } from "@/src/lib/logger";
import { fetchOwnedGames, mapSteamAppsToIgdb, fetchSteamWishlist } from "@/src/services/api/steamApi";
import type { SteamGame } from "@/src/features/settings/types";
import type { ImportedGame, SyncOutcome } from "./types";
import { batchWriteGames, makeImportedGame, markSynced, withSyncLock, writeImportedGames } from "./common";

interface SteamOwnedPlaytime { playtimeForever: number; playtime2weeks: number; }
type FetchOwnedOutcome = { status: "ok"; games: SteamGame[] } | { status: "private" } | { status: "error" };

async function fetchSteamOutcome(steamId: string): Promise<FetchOwnedOutcome> {
  try {
    const data = await fetchOwnedGames(steamId);
    return { status: "ok", games: Array.isArray(data.games) ? data.games : [] };
  } catch (error) {
    const status = (error as unknown as { status?: number }).status;
    if (Number(status) === 403) return { status: "private" };
    if (String((error as Error).message ?? "").includes("403")) return { status: "private" };
    return { status: "error" };
  }
}

async function writeSteamWishlistGames(games: ImportedGame[]): Promise<number> {
  return batchWriteGames(games, () => "wantToPlay");
}

export async function syncSteamLibrary(steamId: string): Promise<SyncOutcome> {
  const result = await withSyncLock(async (): Promise<SyncOutcome> => {
    try {
      if (!steamId) return "error";
      const owned = await fetchSteamOutcome(steamId);
      if (owned.status === "private") return "private";
      if (owned.status === "error") return "error";

      const playedOnly = owned.games.filter((g) => g.playtime_forever > 0);
      if (playedOnly.length === 0) return "empty";

      const mapped = await mapSteamAppsToIgdb(playedOnly.map((g) => g.appid));
      const playtimeByAppId = new Map<number, SteamOwnedPlaytime>();
      for (const g of playedOnly) {
        playtimeByAppId.set(Number(g.appid), { playtimeForever: g.playtime_forever, playtime2weeks: g.playtime_2weeks ?? 0 });
      }

      const games: ImportedGame[] = mapped.flatMap((game) => {
        const appId = Number((game as unknown as { steam_appid?: number }).steam_appid ?? NaN);
        const playtime = playtimeByAppId.get(appId);
        if (!playtime) return [];
        return [makeImportedGame("steam", game, { steamPlaytimeForever: playtime.playtimeForever, lastPlayedMs: playtime.playtime2weeks > 0 ? Date.now() : null })];
      });

      const playedIds = new Set(mapped.map((g) => Number((g as { steam_appid?: number }).steam_appid)));
      let wishlistGames: ImportedGame[] = [];
      try {
        const wishlistAppIds = await fetchSteamWishlist(steamId);
        const uniqueWishlistAppIds = Array.from(new Set(wishlistAppIds.filter((id) => Number.isFinite(id) && !playedIds.has(Number(id)))));
        if (uniqueWishlistAppIds.length > 0) {
          const mappedWishlist = await mapSteamAppsToIgdb(uniqueWishlistAppIds);
          wishlistGames = mappedWishlist.map((game) => makeImportedGame("steam", game));
        }
      } catch (e) {
        logger.warn("[platformSync] Steam wishlist import skipped:", e);
      }

      const playingAndPlayed = await writeImportedGames(games);
      const wishlistWritten = await writeSteamWishlistGames(wishlistGames);
      const total = playingAndPlayed + wishlistWritten;
      if (total === 0) return "empty";
      await markSynced("steam");
      return "ok";
    } catch (e) {
      logger.error("[platformSync] Steam sync failed:", e);
      return "error";
    }
  });
  return result ?? "error";
}
