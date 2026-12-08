import { useEffect } from "react";
import { AppState } from "react-native";
import { runAfterInteractions } from "@/src/utils/runAfterInteractions";
import * as StoreReview from "expo-store-review";
import { storage } from "../lib/storage";
import { logger } from "@/src/lib/logger";

// Asks for a Play Store / App Store review only after the user has actually
// used the app: at least MIN_DAYS_INSTALLED days since install, at least
// MIN_SESSIONS separate app launches, and at least MIN_POSITIVE_ACTIONS
// positive actions (saving a game, adding a game to a list, opening a game
// detail). Prompts once, right after a positive action, never on first launch.
//
// Usage:
//   useRateApp();                      // once, in the root component
//   recordPositiveAction("save_game"); // wherever the user does something good

const RATE_KEY = "has_rated_app";
const LAUNCH_DATE_KEY = "first_launch_date";
const SESSION_COUNT_KEY = "app_session_count";
const POSITIVE_ACTIONS_KEY = "positive_action_count";
const PROMPT_ATTEMPT_KEY = "rate_prompt_last_attempt";

const MS_PER_DAY = 1_000 * 60 * 60 * 24;
const MIN_DAYS_INSTALLED = 2;
const MIN_SESSIONS = 3;
const MIN_POSITIVE_ACTIONS = 2;
const PROMPT_COOLDOWN_DAYS = 60;

let sessionCounted = false;
let promptInFlight = false;

function readInt(key: string): number {
  const raw = storage.getString(key);
  if (raw === undefined) return 0;
  const parsed = parseInt(raw, 10);
  return isNaN(parsed) ? 0 : parsed;
}

function getOrRecordFirstLaunch(now: number): number | null {
  const stored = storage.getString(LAUNCH_DATE_KEY);

  if (stored === undefined) {
    storage.set(LAUNCH_DATE_KEY, String(now));
    return null;
  }

  const parsed = parseInt(stored, 10);

  if (isNaN(parsed)) {
    storage.set(LAUNCH_DATE_KEY, String(now));
    return null;
  }

  return parsed;
}

// Counts one launch per cold start. A remount inside the same session does not
// count again, so a navigation reset cannot fake engagement.
function countSession(): number {
  const current = readInt(SESSION_COUNT_KEY);
  if (sessionCounted) return current;
  sessionCounted = true;
  const next = current + 1;
  storage.set(SESSION_COUNT_KEY, String(next));
  return next;
}

async function maybePromptForReview(): Promise<void> {
  if (promptInFlight) return;
  promptInFlight = true;

  try {
    if (storage.getString(RATE_KEY) === "true") return;

    const now = Date.now();
    const firstLaunchMs = getOrRecordFirstLaunch(now);
    if (firstLaunchMs === null) return;

    const daysInstalled = (now - firstLaunchMs) / MS_PER_DAY;
    if (daysInstalled < MIN_DAYS_INSTALLED) return;

    if (readInt(SESSION_COUNT_KEY) < MIN_SESSIONS) return;
    if (readInt(POSITIVE_ACTIONS_KEY) < MIN_POSITIVE_ACTIONS) return;

    const lastAttempt = readInt(PROMPT_ATTEMPT_KEY);
    if (lastAttempt > 0 && (now - lastAttempt) / MS_PER_DAY < PROMPT_COOLDOWN_DAYS) {
      return;
    }

    const isSupported = await StoreReview.hasAction();
    if (!isSupported) return;

    // Never open the dialog while the app is backgrounded: the native activity
    // is gone by then and the call throws.
    if (AppState.currentState !== "active") return;

    storage.set(PROMPT_ATTEMPT_KEY, String(now));
    await StoreReview.requestReview();

    // Persist so we never ask twice, whether or not the OS showed the dialog.
    storage.set(RATE_KEY, "true");
  } catch (error) {
    logger.warn("[useRateApp] Error while checking rating eligibility:", error);
  } finally {
    promptInFlight = false;
  }
}

// Call this from a real success moment: a game saved to the library, a game
// added to a list, or a game detail opened. Cheap and synchronous.
export function recordPositiveAction(_reason?: string): void {
  try {
    const next = readInt(POSITIVE_ACTIONS_KEY) + 1;
    storage.set(POSITIVE_ACTIONS_KEY, String(next));

    if (next < MIN_POSITIVE_ACTIONS) return;

    // Prompt on the spot, after the interaction settles, instead of at launch.
    runAfterInteractions(() => {
      void maybePromptForReview();
    });
  } catch (error) {
    logger.warn("[useRateApp] Could not record positive action:", error);
  }
}

const useRateApp = (): void => {
  useEffect(() => {
    countSession();

    // Cold-start path: covers users who already had enough activity recorded
    // in earlier sessions and are now eligible.
    const task = runAfterInteractions(() => {
      void maybePromptForReview();
    });

    return () => task.cancel();
  }, []);
};

export default useRateApp;
