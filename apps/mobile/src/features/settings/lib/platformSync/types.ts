import type { LinkedAccountPlatform } from "@/src/features/settings/types";

export type SyncOutcome = "ok" | "empty" | "private" | "error";
export type LinkSyncOutcome = "ok" | "empty" | "reauth_required" | "error";
export type PsnSyncOutcome = LinkSyncOutcome;
export type XboxSyncOutcome = LinkSyncOutcome;

export interface ImportedGame {
  id: number;
  name: string;
  cover_image_id: string | null;
  release_date: string;
  platformOrigin: LinkedAccountPlatform;
  steamPlaytimeForever?: number;
  lastPlayedMs?: number | null;
}
