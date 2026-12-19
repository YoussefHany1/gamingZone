(globalThis as { __DEV__?: boolean }).__DEV__ = true;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

import { createElement, type ReactElement } from "react";
import TestRenderer, { act } from "react-test-renderer";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CachedDataResult } from "./useCachedData";

// --- In-memory MMKV (delegates via storage.ts) -------------------------------
const mmkvStore = new Map<string, string>();

vi.mock("react-native-mmkv", () => ({
  createMMKV: () => ({
    getString: (key: string) => mmkvStore.get(key) ?? undefined,
    set: (key: string, value: string) => mmkvStore.set(key, value),
    remove: (key: string) => mmkvStore.delete(key),
  }),
}));

const netInfoFetch = vi.fn();
vi.mock("@react-native-community/netinfo", () => ({
  __esModule: true,
  default: {
    fetch: (...args: unknown[]) => netInfoFetch(...args),
    addEventListener: () => () => {},
  },
}));

vi.mock("@/src/lib/logger", () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

// The hook keeps module-level state (5s NetInfo cache, in-flight map, mount
// stagger), so each test re-imports a fresh copy to avoid cross-test leaks.
type UseCachedDataFn = typeof import("./useCachedData").default;
let useCachedData: UseCachedDataFn;

function renderHook<T>(hook: () => CachedDataResult<T>) {
  const result: { current: CachedDataResult<T> | null } = { current: null };
  function Probe() {
    result.current = hook();
    return null;
  }
  let renderer: TestRenderer.ReactTestRenderer;
  act(() => {
    renderer = TestRenderer.create(createElement(Probe) as ReactElement);
  });
  return {
    get result() {
      return result.current as CachedDataResult<T>;
    },
    unmount: () => {
      act(() => renderer.unmount());
    },
  };
}

async function flush(): Promise<void> {
  // The hook schedules its first load via setTimeout (delay 0, or a stagger
  // slot when cached data is present), so drain real timers + microtasks.
  for (let i = 0; i < 6; i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 15));
      await Promise.resolve();
    });
  }
}

beforeEach(async () => {
  mmkvStore.clear();
  vi.clearAllMocks();
  netInfoFetch.mockResolvedValue({ isConnected: true });
  vi.resetModules();
  useCachedData = (await import("./useCachedData")).default;
});

describe("useCachedData", () => {
  it("fetches and exposes data on first mount", async () => {
    const fetchFn = vi.fn(async () => [{ id: 1, title: "A" }]);
    const h = renderHook(() => useCachedData("key-fresh", fetchFn));
    await flush();
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(h.result.data).toEqual([{ id: 1, title: "A" }]);
    expect(h.result.error).toBeNull();
    expect(h.result.errorKind).toBe("none");
    expect(h.result.isLoading).toBe(false);
    h.unmount();
  });

  it("serves fresh cached data immediately and skips the fetch while TTL is fresh", async () => {
    mmkvStore.set("key-ttl", JSON.stringify([{ id: 2, title: "cached" }]));
    mmkvStore.set("key-ttl_timestamp", String(Date.now()));
    const fetchFn = vi.fn(async () => [{ id: 3, title: "new" }]);
    const h = renderHook(() => useCachedData("key-ttl", fetchFn, [], 300_000));
    await flush();
    expect(fetchFn).not.toHaveBeenCalled();
    expect(h.result.data).toEqual([{ id: 2, title: "cached" }]);
    h.unmount();
  });

  it("revalidates when the cached timestamp is stale", async () => {
    mmkvStore.set("key-stale", JSON.stringify([{ id: 2, title: "cached" }]));
    mmkvStore.set("key-stale_timestamp", String(Date.now() - 400_000));
    const fetchFn = vi.fn(async () => [{ id: 3, title: "fresh" }]);
    const h = renderHook(() => useCachedData("key-stale", fetchFn, [], 300_000));
    await flush();
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(h.result.data).toEqual([{ id: 3, title: "fresh" }]);
    h.unmount();
  });

  it("does not fetch while offline and reports errorKind=offline", async () => {
    netInfoFetch.mockResolvedValue({ isConnected: false });
    const fetchFn = vi.fn(async () => [{ id: 1 }]);
    const h = renderHook(() => useCachedData("key-offline", fetchFn));
    await flush();
    expect(fetchFn).not.toHaveBeenCalled();
    expect(h.result.errorKind).toBe("offline");
    expect(h.result.error).toBeNull();
    expect(h.result.isLoading).toBe(false);
    h.unmount();
  });

  it("reports fetch failures as errorKind=server and keeps cached data", async () => {
    mmkvStore.set("key-err", JSON.stringify([{ id: 9, title: "old" }]));
    mmkvStore.set("key-err_timestamp", String(Date.now() - 400_000));
    const fetchFn = vi.fn(async () => {
      throw new Error("boom");
    });
    const h = renderHook(() => useCachedData("key-err", fetchFn, [], 300_000));
    await flush();
    expect(h.result.error?.message).toBe("boom");
    expect(h.result.errorKind).toBe("server");
    expect(h.result.data).toEqual([{ id: 9, title: "old" }]);
    h.unmount();
  });

  it("does not fetch at all when enabled=false", async () => {
    const fetchFn = vi.fn(async () => [{ id: 1 }]);
    const h = renderHook(() => useCachedData("key-disabled", fetchFn, [], 300_000, false));
    await flush();
    expect(fetchFn).not.toHaveBeenCalled();
    expect(h.result.data).toBeNull();
    h.unmount();
  });

  it("dedupes concurrent mounts for the same key into one fetch", async () => {
    let resolveFetch: (v: { id: number }[]) => void = () => {};
    const fetchFn = vi.fn(
      () =>
        new Promise<{ id: number }[]>((res) => {
          resolveFetch = res;
        }),
    );
    const a = renderHook(() => useCachedData("key-dedupe", fetchFn));
    const b = renderHook(() => useCachedData("key-dedupe", fetchFn));
    await flush();
    expect(fetchFn).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolveFetch([{ id: 7 }]);
    });
    await flush();
    expect(a.result.data).toEqual([{ id: 7 }]);
    expect(b.result.data).toEqual([{ id: 7 }]);
    a.unmount();
    b.unmount();
  });

  it("refetch(true) bypasses the TTL", async () => {
    mmkvStore.set("key-force", JSON.stringify([{ id: 1, title: "cached" }]));
    mmkvStore.set("key-force_timestamp", String(Date.now()));
    const fetchFn = vi.fn(async () => [{ id: 2, title: "forced" }]);
    const h = renderHook(() => useCachedData("key-force", fetchFn, [], 300_000));
    await flush();
    expect(fetchFn).not.toHaveBeenCalled();
    await act(async () => {
      await h.result.refetch(true);
    });
    await flush();
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(h.result.data).toEqual([{ id: 2, title: "forced" }]);
    h.unmount();
  });
});
