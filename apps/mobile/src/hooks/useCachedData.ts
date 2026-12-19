import { useState, useEffect, useCallback, useRef } from "react";
import NetInfo from "@react-native-community/netinfo";
import {
  storageGet,
  storageSet,
  storageGetTimestamp,
  storageSetTimestamp,
} from "../lib/storage";
import { logger } from "@/src/lib/logger";

// ---------------------------------------------------------------------------
// NetInfo cache — shared across all useCachedData instances.
// Avoids redundant network round-trips when multiple hooks trigger
// connectivity checks within a short window (e.g. on initial mount).
// ---------------------------------------------------------------------------
let _netInfoCache: { isConnected: boolean | null; ts: number } | null = null;
const NET_INFO_CACHE_MS = 5_000; // 5 seconds
const inFlightFetches = new Map<string, Promise<unknown>>();

async function getNetworkStatus(): Promise<{ isConnected: boolean | null }> {
  const now = Date.now();
  if (_netInfoCache && now - _netInfoCache.ts < NET_INFO_CACHE_MS) {
    return _netInfoCache;
  }
  const state = await NetInfo.fetch();
  _netInfoCache = { isConnected: state.isConnected, ts: Date.now() };
  return _netInfoCache;
}

// ---------------------------------------------------------------------------
// Mount stagger — spreads the initial background revalidation of hooks that
// mount together (the home screen mounts ~9 at once) over a short window.
// Without it a single offline moment produces one failed fetch per key in the
// same second, and low-end networks face a wall of simultaneous requests.
// Only hooks that already have cached data participate: first-load fetches
// run immediately because the user is waiting on them.
// ---------------------------------------------------------------------------
const STAGGER_STEP_MS = 75;
const STAGGER_MAX_DELAY_MS = 600;
const STAGGER_WINDOW_MS = 1_000;

let _staggerSlot = 0;
let _staggerWindowStart = 0;

/** Returns the delay before this hook's initial background revalidation. */
function claimStaggerSlot(): number {
  const now = Date.now();
  if (now - _staggerWindowStart > STAGGER_WINDOW_MS) {
    _staggerWindowStart = now;
    _staggerSlot = 0;
  }
  const maxSlots = Math.floor(STAGGER_MAX_DELAY_MS / STAGGER_STEP_MS);
  const slot = Math.min(_staggerSlot, maxSlots);
  _staggerSlot += 1;
  return slot * STAGGER_STEP_MS;
}

// ---------------------------------------------------------------------------
// Lightweight data-equality check.
//
// Arrays are compared by their id sequence in order — that catches appends,
// prepends, removals and ANY reorder (the old first/last-element heuristic
// treated mid-list mutations as "unchanged" and silently kept stale content).
// When the id sequence matches, a full serialised comparison runs as the last
// word so an in-place field update is still detected. Lists fed to this hook
// are small (bounded per-game sections), so the stringify cost only applies
// once per completed fetch, not per frame.
// Falls back to JSON.stringify only for non-array objects.
// ---------------------------------------------------------------------------
function itemKey(value: unknown, index: number): string {
  if (value != null && typeof value === "object") {
    const record = value as Record<string, unknown>;
    if ("$id" in record && record.$id !== undefined) return String(record.$id);
    if ("id" in record && record.id !== undefined) return String(record.id);
  }
  return `index:${index}`;
}

function isDataEqual<T>(a: T | null, b: T | null): boolean {
  if (a === b) return true;
  if (a == null || b == null) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    if (a.length === 0) return true;

    for (let i = 0; i < a.length; i++) {
      if (itemKey(a[i], i) !== itemKey(b[i], i)) return false;
    }
    // Identical shape — fast path: compare first/last item timestamps if present
    // to avoid full JSON.stringify on large arrays. Fall back to stringify.
    if (a.length > 50) {
      const firstA = a[0] as Record<string, unknown> | undefined;
      const firstB = b[0] as Record<string, unknown> | undefined;
      const lastA = a[a.length - 1] as Record<string, unknown> | undefined;
      const lastB = b[b.length - 1] as Record<string, unknown> | undefined;
      if (
        firstA?.updatedAt === firstB?.updatedAt &&
        lastA?.updatedAt === lastB?.updatedAt
      ) {
        return true;
      }
    }
    // Identical shape — verify the payloads so an in-place update is caught.
    return JSON.stringify(a) === JSON.stringify(b);
  }
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * useCachedData — MMKV-backed stale-while-revalidate cache.
 *
 * Serves data immediately from the synchronous MMKV store (no awaits, no
 * bridge round-trips), then revalidates in the background when the TTL has
 * expired or forceRefresh is requested.
 *
 * Background revalidations of hooks that mount together are staggered over a
 * short window (see the mount-stagger note in the helpers), and loads skipped
 * while the device was offline retry automatically when connectivity returns.
 *
 * Compared to the AsyncStorage version:
 *  - Cache reads are now synchronous → the UI shows cached data *instantly*
 *    instead of waiting for 2-3 async ticks.
 *  - No async/await overhead for the TTL check.
 *  - Memory usage is lower: MMKV is a C++ memory-mapped file, not a JS heap
 *    string that AsyncStorage re-parses on every access.
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type CacheErrorKind = "none" | "offline" | "server";

export interface CachedDataResult<T> {
  data: T | null;
  isLoading: boolean;
  isRefetching: boolean;
  error: Error | null;
  /**
   * Machine-readable failure class, additive on top of `error`:
   *  - "none"    — no failure (or recovery from one)
   *  - "offline" — the last attempt ran without connectivity (no fetch made)
   *  - "server"  — the fetch itself threw
   *
   * Existing consumers can keep treating `error` as "anything went wrong";
   * screens that want to show a network-specific message read this instead.
   */
  errorKind: CacheErrorKind;
  refetch: (forceRefresh?: boolean) => Promise<void>;
  setData: (newData: T) => Promise<void>;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Unwraps a stored value that may be either a raw T or a {data, timestamp} envelope. */
function unwrapCachedValue<T>(raw: unknown): T {
  if (
    raw !== null &&
    typeof raw === "object" &&
    !Array.isArray(raw) &&
    "data" in (raw as object) &&
    "timestamp" in (raw as object)
  ) {
    return (raw as { data: T; timestamp: number }).data;
  }
  return raw as T;
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export default function useCachedData<T>(
  /** MMKV key used for persistence. */
  key: string,
  /** Async function that fetches fresh data from the network. */
  fetchFn: () => Promise<T>,
  /** Re-fetch when any of these values change (same semantics as useEffect deps). */
  dependencies: unknown[] = [],
  /** How long (ms) cached data is considered fresh before a background re-fetch. Default: 5 minutes. */
  ttl: number = 300_000,
  /** When false, also skips the automatic load on mount and on key/TTL changes (e.g. a mock-only preview). Default: true. */
  enabled: boolean = true,
): CachedDataResult<T> {
  // ── Seed state synchronously from MMKV ──────────────────────────────────
  // Because storageGet is synchronous, we can read the cached value *before*
  // the first render and pass it to useState as the initial value.  This means
  // the component never renders with null data when a cache entry exists.
  //
  // storageGet is a synchronous JSON.parse of the entire payload, and the Games
  // screen mounts ~9 of these hooks at once, so the cache is read exactly once
  // per key — not once per state field, and not again on every loadData call.
  // Re-reading it in a second useState initialiser used to double the parse cost
  // of every mount.
  const snapshotRef = useRef<{
    key: string;
    data: T | null;
    present: boolean;
  } | null>(null);
  if (snapshotRef.current === null || snapshotRef.current.key !== key) {
    const raw = storageGet<unknown>(key);
    snapshotRef.current = {
      key,
      data: raw !== null ? unwrapCachedValue<T>(raw) : null,
      present: raw !== null,
    };
  }
  const snapshot = snapshotRef.current;

  const [data, setDataState] = useState<T | null>(snapshot.data);
  const [prevKey, setPrevKey] = useState<string>(key);

  const [isLoading, setIsLoading] = useState(
    // If we already have cached data we don't need to show a full-page
    // loading spinner — just a background-refetch indicator if the TTL is
    // expired. Derived from the snapshot rather than a second cache read.
    () => !snapshot.present,
  );
  const [isRefetching, setIsRefetching] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [errorKind, setErrorKind] = useState<CacheErrorKind>("none");

  // Holds the latest in-memory copy so the Realtime callback and TTL check
  // can read it without triggering re-renders.
  const currentDataRef = useRef<T | null>(snapshot.data);
  // Which key the in-memory copy belongs to. useState does not re-run its
  // initialiser, so after a key change the refs above would otherwise still
  // hold the previous key's payload.
  const currentKeyRef = useRef<string>(key);

  // Synchronise state synchronously during render when key changes
  if (prevKey !== key) {
    setPrevKey(key);
    setDataState(snapshot.data);
    setIsLoading(!snapshot.present);
    setError(null);
    setErrorKind("none");
    currentKeyRef.current = key;
    currentDataRef.current = snapshot.data;
  }

  // Stable ref to fetchFn so useCallback deps stay minimal.
  const fetchFnRef = useRef(fetchFn);
  useEffect(() => {
    fetchFnRef.current = fetchFn;
  });

  const loadData = useCallback(
    async (forceRefresh = false, signal?: AbortSignal): Promise<void> => {
      const timestampKey = `${key}_timestamp`;

      const safeSet = <S>(setter: (v: S) => void, value: S) => {
        if (!signal?.aborted) setter(value);
      };

      safeSet(setIsRefetching, true);
      safeSet(setError, null);
      safeSet(setErrorKind, "none");

      try {
        // 1. Serve cached data synchronously.
        //    On the first call the snapshot above already seeded state, but on a
        //    later key change these refs still hold the *previous* key's payload.
        //    The guard therefore has to compare keys, not just test for
        //    emptiness — otherwise a key change silently keeps serving the old
        //    key's data (and its TTL) and can return early without fetching.
        if (currentKeyRef.current !== key || currentDataRef.current == null) {
          currentDataRef.current = snapshot.data;
          currentKeyRef.current = key;
          safeSet(setDataState, snapshot.data);
          safeSet(setIsLoading, !snapshot.present);
        }

        // 2. Respect TTL — skip the network call if the cache is still fresh.
        if (!forceRefresh) {
          const ts = storageGetTimestamp(timestampKey); // synchronous, no await
          if (ts !== null && currentDataRef.current) {
            // Guard against empty cached payloads (e.g. empty articles list due to prior failed query or zero results)
            const cachedPayload = currentDataRef.current as { articles?: unknown };
            const isEmptyArticles =
              Boolean(cachedPayload.articles) &&
              Array.isArray(cachedPayload.articles) &&
              cachedPayload.articles.length === 0;
            const isEmptyArray =
              Array.isArray(currentDataRef.current) &&
              currentDataRef.current.length === 0;

            if (!isEmptyArticles && !isEmptyArray) {
              const age = Date.now() - ts;
              if (age < ttl) {
                safeSet(setIsLoading, false);
                safeSet(setIsRefetching, false);
                return;
              }
            }
          }
        }

        // 3. Bail out early when the device is offline.
        //    This is NOT a server failure: report it through `errorKind` so
        //    screens can show a network-specific message, while `error` stays
        //    null for consumers that gate on the old shape alone.
        const { isConnected } = await getNetworkStatus();
        if (!isConnected) {
          logger.warn(
            `[useCachedData] Skipping fetch for key "${key}" — device offline`,
          );
          safeSet(setErrorKind, "offline");
          safeSet(setIsLoading, false);
          safeSet(setIsRefetching, false);
          return;
        }

        // 4. Fetch fresh data and update state + cache only when it changed.
        const existingFetch = inFlightFetches.get(key);
        let freshData: T;
        if (existingFetch && !forceRefresh) {
          freshData = (await existingFetch) as T;
        } else {
          const fetchPromise = fetchFnRef.current();
          inFlightFetches.set(key, fetchPromise);
          try {
            freshData = await fetchPromise;
          } finally {
            if (inFlightFetches.get(key) === fetchPromise) {
              inFlightFetches.delete(key);
            }
          }
        }

        const hasChanged = !isDataEqual(freshData, currentDataRef.current);

        if (hasChanged || forceRefresh) {
          currentDataRef.current = freshData;
          currentKeyRef.current = key;
          storageSet(key, freshData); // synchronous write
          safeSet(setDataState, freshData);
        }

        // Always update the timestamp on a successful fetch.
        storageSetTimestamp(timestampKey, Date.now()); // synchronous write
      } catch (err) {
        if (signal?.aborted) return;
        // Expected, handled failure: the screen keeps serving cached data and
        // reads `error`/`errorKind` to show its own message. A breadcrumb is
        // enough in release — recording every blip as a non-fatal flooded
        // Crashlytics with one issue per cache key per offline moment.
        logger.info(`[useCachedData] Error for key "${key}":`, err);
        safeSet(setError, err instanceof Error ? err : new Error(String(err)));
        safeSet(setErrorKind, "server");
      } finally {
        if (!signal?.aborted) {
          setIsLoading(false);
          setIsRefetching(false);
        }
      }
    },
    // fetchFn is intentionally excluded — we use the stable fetchFnRef instead.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, ttl, ...dependencies],
  );

  // Tracks whether the initial (mount or key-change) load has been scheduled,
  // so dependency changes and manual refetches skip the stagger.
  const initialLoadRef = useRef<{ key: string; scheduled: boolean }>({
    key,
    scheduled: false,
  });

  // Run on mount and whenever key, TTL, or deps change. Skipped entirely while
  // `enabled` is false so disabled hooks do no cache reads, no connectivity
  // checks and no writes (used for mock-only previews). The first load for a
  // key is staggered when cached data is already on screen (background
  // revalidation) — see the mount-stagger note above.
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();

    if (initialLoadRef.current.key !== key) {
      initialLoadRef.current = { key, scheduled: false };
    }
    let delay = 0;
    if (!initialLoadRef.current.scheduled) {
      initialLoadRef.current.scheduled = true;
      const snap = snapshotRef.current;
      if (snap && snap.present && snap.key === key) {
        delay = claimStaggerSlot();
      }
    }

    const timer = setTimeout(() => {
      loadData(false, controller.signal);
    }, delay);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [loadData, enabled, key]);

  // When a load was skipped because the device was offline, retry it as soon
  // as connectivity comes back. The TTL had already expired at that point
  // (the offline check runs after it), so nothing else would trigger a
  // refresh — the screen would sit on stale cached data until the next
  // manual refetch. Server-side failures are deliberately not retried here:
  // they are not deterministic the way an offline skip is, and retrying them
  // could hammer an already-failing endpoint.
  useEffect(() => {
    if (!enabled || errorKind !== "offline") return;
    const controller = new AbortController();
    const unsubscribe = NetInfo.addEventListener((state) => {
      if (state.isConnected) loadData(false, controller.signal);
    });
    return () => {
      unsubscribe();
      controller.abort();
    };
  }, [loadData, enabled, errorKind]);

  // Manually push a new value into state and cache (e.g. from Realtime events).
  const updateLocalData = useCallback(
    async (newData: T): Promise<void> => {
      currentDataRef.current = newData;
      currentKeyRef.current = key;
      // Keep the snapshot coherent so a later key change cannot resurrect the
      // value that was in the cache at mount time.
      snapshotRef.current = { key, data: newData, present: true };
      setDataState(newData);
      storageSet(key, newData);
      storageSetTimestamp(`${key}_timestamp`, Date.now());
    },
    [key],
  );

  return {
    data,
    isLoading,
    isRefetching,
    error,
    errorKind,
    refetch: loadData,
    setData: updateLocalData,
  };
}
