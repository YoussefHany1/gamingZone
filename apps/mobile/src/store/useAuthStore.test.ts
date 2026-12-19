import { beforeEach, describe, expect, it, vi } from "vitest";

// --- Controllable Firebase + AppState fakes ---------------------------------
type FakeUser = { uid: string; emailVerified: boolean; isAnonymous: boolean };

let currentUser: FakeUser | null = null;
let authListener: ((u: FakeUser | null) => Promise<void>) | null = null;
const signInAnonymously = vi.fn(async () => ({ user: { uid: "anon-1" } }));
const unsubscribeAuth = vi.fn();

vi.mock("@react-native-firebase/auth", () => ({
  __esModule: true,
  default: () => ({
    get currentUser() {
      return currentUser;
    },
    onAuthStateChanged: (cb: (u: FakeUser | null) => Promise<void>) => {
      authListener = cb;
      return unsubscribeAuth;
    },
    signInAnonymously,
  }),
}));

const setUserId = vi.fn(async () => {});
const setUserProperty = vi.fn(async () => {});
vi.mock("@react-native-firebase/analytics", () => ({
  __esModule: true,
  default: () => ({ setUserId, setUserProperty }),
}));

let appStateHandler: ((next: string) => void) | null = null;
const appStateRemove = vi.fn();
vi.mock("react-native", () => ({
  AppState: {
    currentState: "background",
    addEventListener: (_event: string, cb: (next: string) => void) => {
      appStateHandler = cb;
      return { remove: appStateRemove };
    },
  },
}));

import { useAuthStore } from "./useAuthStore";

async function flush(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

beforeEach(() => {
  vi.clearAllMocks();
  currentUser = null;
  authListener = null;
  appStateHandler = null;
  useAuthStore.setState({ user: null, isLoading: true });
});

describe("useAuthStore", () => {
  it("starts in loading state with no user", () => {
    expect(useAuthStore.getState()).toMatchObject({ user: null, isLoading: true });
  });

  it("sets the user and clears loading when the auth listener fires", async () => {
    const cleanup = useAuthStore.getState().initAuth();
    const user: FakeUser = { uid: "u1", emailVerified: true, isAnonymous: false };
    await authListener?.(user);
    await flush();
    expect(useAuthStore.getState()).toMatchObject({ user, isLoading: false });
    expect(setUserId).toHaveBeenCalledWith("u1");
    expect(setUserProperty).toHaveBeenCalledWith("email_verified", "true");
    expect(setUserProperty).toHaveBeenCalledWith("is_anonymous", "false");
    cleanup();
  });

  it("falls back to anonymous sign-in when no user is present", async () => {
    const cleanup = useAuthStore.getState().initAuth();
    await authListener?.(null);
    await flush();
    expect(signInAnonymously).toHaveBeenCalledTimes(1);
    // Loading stays on until the listener fires again with the anon user.
    expect(useAuthStore.getState().isLoading).toBe(true);
    await authListener?.({ uid: "anon-1", emailVerified: false, isAnonymous: true });
    await flush();
    expect(useAuthStore.getState()).toMatchObject({
      user: { uid: "anon-1" },
      isLoading: false,
    });
    cleanup();
  });

  it("clears loading even when anonymous sign-in fails", async () => {
    signInAnonymously.mockRejectedValueOnce(new Error("network"));
    const cleanup = useAuthStore.getState().initAuth();
    await authListener?.(null);
    await flush();
    expect(useAuthStore.getState().isLoading).toBe(false);
    cleanup();
  });

  it("does not let analytics failures block the UI state", async () => {
    setUserId.mockRejectedValueOnce(new Error("analytics down"));
    const cleanup = useAuthStore.getState().initAuth();
    const user: FakeUser = { uid: "u2", emailVerified: false, isAnonymous: false };
    await authListener?.(user);
    await flush();
    expect(useAuthStore.getState()).toMatchObject({ user, isLoading: false });
    cleanup();
  });

  it("refreshUser picks up auth().currentUser without spamming re-renders", () => {
    const user: FakeUser = { uid: "u3", emailVerified: true, isAnonymous: false };
    currentUser = user;
    useAuthStore.getState().refreshUser();
    expect(useAuthStore.getState().user).toBe(user);
    // Same reference again — still the same single user object.
    useAuthStore.getState().refreshUser();
    expect(useAuthStore.getState().user).toBe(user);
  });

  it("cleanup unsubscribes the auth listener and AppState subscription", () => {
    const cleanup = useAuthStore.getState().initAuth();
    cleanup();
    expect(unsubscribeAuth).toHaveBeenCalledTimes(1);
    expect(appStateRemove).toHaveBeenCalledTimes(1);
  });

  it("AppState resume guard clears loading from currentUser if the listener stalls", async () => {
    vi.useFakeTimers();
    const cleanup = useAuthStore.getState().initAuth();
    const user: FakeUser = { uid: "u4", emailVerified: false, isAnonymous: false };
    currentUser = user;
    // background -> active while still loading: 2s timer reads currentUser.
    appStateHandler?.("active");
    vi.advanceTimersByTime(2_000);
    expect(useAuthStore.getState()).toMatchObject({ user, isLoading: false });
    cleanup();
    vi.useRealTimers();
  });
});
