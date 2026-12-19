import auth from "@react-native-firebase/auth";
import firestore, { type FirebaseFirestoreTypes } from "@react-native-firebase/firestore";
import i18n from "@/src/i18n";
import { logger } from "@/src/lib/logger";
import { storage } from "@/src/lib/storage";
import { syncLinks } from "@/src/features/social/lib/profileService";
import type { LinkedAccountPlatform } from "@/src/features/settings/types";
import type { ImportedGame } from "./types";

export const SYNC_STALE_MS = 24 * 60 * 60 * 1000;
const FIRESTORE_BATCH_LIMIT = 400;
export const PSN_RECENT_DAYS = 21;
export const XBOX_RECENT_DAYS = 14;
const MMKV_SYNC_LOCK = "@linked_sync_running";

export function isSyncLocked(): boolean {
  return storage.getString(MMKV_SYNC_LOCK) === "1";
}
function lockSync(): void { storage.set(MMKV_SYNC_LOCK, "1"); }
function unlockSync(): void { storage.remove(MMKV_SYNC_LOCK); }

export async function withSyncLock<T>(fn: () => Promise<T>): Promise<T | null> {
  if (isSyncLocked()) {
    logger.debug("[platformSync] another sync already running — skipping");
    return null;
  }
  lockSync();
  try { return await fn(); } finally { unlockSync(); }
}

export function isCurrentlyPlaying(game: ImportedGame): boolean {
  return game.lastPlayedMs != null;
}

export function makeImportedGame(
  platform: LinkedAccountPlatform,
  game: { id: number; name: string; cover_image_id: string | null; release_date: string },
  extra: { steamPlaytimeForever?: number; lastPlayedMs?: number | null } = {},
): ImportedGame {
  return {
    ...game,
    platformOrigin: platform,
    lastPlayedMs: extra.lastPlayedMs ?? null,
    ...(extra.steamPlaytimeForever != null ? { steamPlaytimeForever: extra.steamPlaytimeForever } : {}),
  };
}

function importedDocFields(game: ImportedGame) {
  return {
    id: game.id,
    name: game.name,
    cover_image_id: game.cover_image_id,
    release_date: game.release_date,
    platformOrigin: game.platformOrigin,
    ...(game.steamPlaytimeForever != null ? { steamPlaytimeForever: game.steamPlaytimeForever } : {}),
    addedAt: firestore.FieldValue.serverTimestamp(),
  };
}

export async function batchWriteGames(
  games: ImportedGame[],
  resolveListId: (game: ImportedGame) => string,
): Promise<number> {
  const uid = auth().currentUser?.uid;
  if (!uid || games.length === 0) return 0;
  const db = firestore();
  const listsRef = db.collection("users").doc(uid).collection("lists");
  let batch: FirebaseFirestoreTypes.WriteBatch = db.batch();
  let opCount = 0;
  let written = 0;
  for (const game of games) {
    batch.set(listsRef.doc(resolveListId(game)).collection("games").doc(String(game.id)), importedDocFields(game), { merge: true });
    written++;
    opCount++;
    if (opCount >= FIRESTORE_BATCH_LIMIT) { await batch.commit(); batch = db.batch(); opCount = 0; }
  }
  if (opCount > 0) await batch.commit();
  return written;
}

async function updateLinkedAccountDoc(platform: LinkedAccountPlatform, data: Record<string, unknown>): Promise<void> {
  try {
    const uid = auth().currentUser?.uid;
    if (!uid) return;
    await firestore().collection("users").doc(uid).collection("linkedAccounts").doc(platform).set({ platform, ...data }, { merge: true });
  } catch (e) {
    logger.warn(`[platformSync] linkedAccounts/${platform} update failed:`, e);
  }
}

export async function writeImportedGames(games: ImportedGame[]): Promise<number> {
  const uid = auth().currentUser?.uid;
  if (!uid || games.length === 0) return 0;
  const db = firestore();
  const listsRef = db.collection("users").doc(uid).collection("lists");
  const t = i18n.t.bind(i18n);
  const defaults: Array<{ id: string; name: string }> = [
    { id: "playing", name: t("games.details.listStatus.playing") },
    { id: "played", name: t("games.details.listStatus.played") },
    { id: "wantToPlay", name: t("games.details.listStatus.wantToPlay") },
  ];
  const ensureLists = db.batch();
  for (const item of defaults) {
    ensureLists.set(listsRef.doc(item.id), { name: item.name, type: "default", createdAt: firestore.FieldValue.serverTimestamp() }, { merge: true });
  }
  await ensureLists.commit();
  return batchWriteGames(games, (game) => (isCurrentlyPlaying(game) ? "playing" : "played"));
}

export async function markSynced(platform: LinkedAccountPlatform): Promise<void> {
  await updateLinkedAccountDoc(platform, { lastSyncedAt: Date.now() });
}

export async function unlinkAccount(platform: LinkedAccountPlatform): Promise<void> {
  await updateLinkedAccountDoc(platform, { status: "unlinked" });
  try { await syncLinks(); } catch (error: unknown) { logger.warn("[platformSync] link projection refresh failed", error); }
}

export function isAccountStale(lastSyncedMs: number | null | undefined): boolean {
  if (lastSyncedMs == null) return true;
  return Date.now() - lastSyncedMs > SYNC_STALE_MS;
}
