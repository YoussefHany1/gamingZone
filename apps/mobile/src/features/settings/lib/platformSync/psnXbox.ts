import { logger } from "@/src/lib/logger";
import { normalizeGameTitle } from "@gaming-zone/utils";
import { mapTitlesToIgdbChunked, syncPsnTitles, syncXboxTitles } from "@/src/services/api/linkedAccountsApi";
import type { ImportedGame, PsnSyncOutcome, XboxSyncOutcome } from "./types";
import { PSN_RECENT_DAYS, XBOX_RECENT_DAYS, makeImportedGame, markSynced, withSyncLock, writeImportedGames } from "./common";

interface PsnTitleShape { name: string; lastPlayedDateTime: string | null; }
interface XboxTitleShape { name: string; source: "recent" | "achievements"; lastPlayedDateTime: string | null; }

function lastPlayedMs(title: PsnTitleShape): number {
  if (!title.lastPlayedDateTime) return -1;
  const ms = Date.parse(title.lastPlayedDateTime);
  return Number.isFinite(ms) ? ms : -1;
}
function xboxLastPlayedMs(title: XboxTitleShape): number {
  if (!title.lastPlayedDateTime) return -1;
  const ms = Date.parse(title.lastPlayedDateTime);
  return Number.isFinite(ms) ? ms : -1;
}

export async function syncPsnLibrary(): Promise<PsnSyncOutcome> {
  const result = await withSyncLock(async (): Promise<PsnSyncOutcome> => {
    try {
      const response = await syncPsnTitles();
      if (response.status === "reauth_required") return "reauth_required";
      if (response.status !== "ok") return "error";
      const titles = response.titles ?? [];
      if (titles.length === 0) return "empty";

      const unique = new Map<string, PsnTitleShape>();
      for (const title of titles) {
        const key = normalizeGameTitle(title.name);
        if (!key) continue;
        const existing = unique.get(key);
        if (!existing || lastPlayedMs(title) > lastPlayedMs(existing)) unique.set(key, title);
      }
      const uniqueNames = Array.from(unique.values()).map((t) => t.name);
      const mapped = await mapTitlesToIgdbChunked(uniqueNames);
      if (mapped.length === 0) return "empty";

      const byTitle = new Map(mapped.map((r) => [normalizeGameTitle(r.title), r.game]));
      const games: ImportedGame[] = [];
      for (const [key, title] of unique.entries()) {
        const game = byTitle.get(key);
        if (!game) continue;
        const playedMs = lastPlayedMs(title);
        games.push(makeImportedGame("psn", game, { lastPlayedMs: playedMs > 0 && Date.now() - playedMs < PSN_RECENT_DAYS * 24 * 60 * 60 * 1000 ? playedMs : null }));
      }
      if (games.length === 0) return "empty";
      const written = await writeImportedGames(games);
      if (written === 0) return "empty";
      await markSynced("psn");
      return "ok";
    } catch (e) {
      logger.error("[platformSync] PSN sync failed:", e);
      return "error";
    }
  });
  return result ?? "error";
}

export async function syncXboxLibrary(): Promise<XboxSyncOutcome> {
  const result = await withSyncLock(async (): Promise<XboxSyncOutcome> => {
    try {
      const response = await syncXboxTitles();
      if (response.status === "reauth_required") return "reauth_required";
      if (response.status !== "ok") return "error";
      const titles = response.titles ?? [];
      if (titles.length === 0) return "empty";

      const unique = new Map<string, XboxTitleShape>();
      for (const title of titles) {
        const key = normalizeGameTitle(title.name);
        if (!key) continue;
        const existing = unique.get(key);
        if (!existing || xboxLastPlayedMs(title) > xboxLastPlayedMs(existing)) unique.set(key, title);
      }
      const uniqueNames = Array.from(unique.values()).map((t) => t.name);
      const mapped = await mapTitlesToIgdbChunked(uniqueNames);
      if (mapped.length === 0) return "empty";

      const byTitle = new Map(mapped.map((r) => [normalizeGameTitle(r.title), r.game]));
      const games: ImportedGame[] = [];
      for (const [key, title] of unique.entries()) {
        const game = byTitle.get(key);
        if (!game) continue;
        const playedMs = xboxLastPlayedMs(title);
        games.push(makeImportedGame("xbox", game, { lastPlayedMs: playedMs > 0 && Date.now() - playedMs < XBOX_RECENT_DAYS * 24 * 60 * 60 * 1000 ? playedMs : null }));
      }
      if (games.length === 0) return "empty";
      const written = await writeImportedGames(games);
      if (written === 0) return "empty";
      await markSynced("xbox");
      return "ok";
    } catch (e) {
      logger.error("[platformSync] Xbox sync failed:", e);
      return "error";
    }
  });
  return result ?? "error";
}
