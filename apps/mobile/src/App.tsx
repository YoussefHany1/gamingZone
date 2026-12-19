import React, { useEffect, useMemo, useState, useRef, useCallback } from "react";
import { BackHandler, Platform, ToastAndroid } from "react-native";
import { useAuthStore } from "./store/useAuthStore";
import { useShallow } from "zustand/react/shallow";
import { storage } from "./lib/storage";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import type {
  NavigationContainerRef,
  Theme,
  LinkingOptions,
} from "@react-navigation/native";
import {
  NavigationContainer,
  DefaultTheme,
  DarkTheme,
  getStateFromPath,
} from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { usePcSpecsSync } from "./store/usePcSpecsSync";

import analytics from "@react-native-firebase/analytics";
import * as SplashScreen from "expo-splash-screen";
import * as Localization from "expo-localization";
import * as Updates from "expo-updates";
import { useFonts } from "expo-font";
import { APP_FONTS } from "./utils/fontUtils";
import { I18nManager } from "react-native";
import { useTranslation } from "react-i18next";
import i18n, { SUPPORTED_LANGUAGES } from "./i18n";
import { useIsDark, useThemeColors } from "./hooks/useTheme";
import { useThemeStyles } from "./hooks/useThemeStyles";
import type { ThemeColors } from "./constants/colors";
import Loading from "./Loading";
import UpdateScreen from "./components/UpdateScreen";
import useNotifications from "./hooks/useNotifications";
import useRateApp from "./hooks/useRateApp";
import useUpdateCheck from "./hooks/useUpdateCheck";
import useAppOpenSync from "./hooks/useAppOpenSync";
import { usePresenceHeartbeat } from "./features/social/hooks/usePresenceHeartbeat";
import { useSessionReminders } from "./features/social/hooks/useSessionReminders";
import { useSessionReminderNavigation } from "./features/social/hooks/useSessionReminderNavigation";
import useOTAUpdate from "./hooks/useOTAUpdate";
import { useAuthGateStore } from "./store/useAuthGateStore";
import AuthPromptModal from "./components/AuthPromptModal";
import { SetupWizardScreen, isSetupDone } from "./features/setup";
import { MainAppTabs, AuthStack } from "./navigation/AppNavigator";
import type { RootStackParamList } from "./navigation/navigationTypes";
import OnboardingScreen from "./features/onboarding/screens/OnboardingScreen";
import { ErrorBoundary } from "./components/ErrorBoundary";
import OfflineBanner from "./components/OfflineBanner";
import GamificationOverlay from "./features/gamification/components/GamificationOverlay";
import AlertHost from "./components/ThemedAlert/AlertHost";
import { logger } from "@/src/lib/logger";
import { logScreenNavigation } from "@/src/lib/navigationLogger";

// Global Config
declare const globalThis: {
  RNFB_SILENCE_MODULAR_DEPRECATION_WARNINGS: boolean;
};
globalThis.RNFB_SILENCE_MODULAR_DEPRECATION_WARNINGS = true;

// Navigator
const Stack = createNativeStackNavigator<RootStackParamList>();

// Theme
// Built per-scheme (not at module scope) so a preference change re-renders
// the container. Every color React Navigation actually uses is overridden —
// previously only `background` was, leaving `card`/`text`/`border` on the
// light DefaultTheme values while the app rendered dark.
function buildNavTheme(isDark: boolean, colors: ThemeColors): Theme {
  const base = isDark ? DarkTheme : DefaultTheme;
  return {
    ...base,
    dark: isDark,
    colors: {
      ...base.colors,
      primary: colors.accentText,
      background: colors.background,
      card: colors.background,
      text: colors.text,
      border: colors.border,
      notification: colors.danger,
    },
  };
}

// Deep Linking Config
const linking: LinkingOptions<RootStackParamList> = {
  prefixes: ["gaming-zone://", "https://gz1.games", "http://gz1.games"],
  config: {
    screens: {
      MainApp: {
        screens: {
          // All news deep links open in the News tab
          News: {
            screens: {
              NewsDetails: "news/:id",
            },
          },
          Settings: {
            screens: {
              UserGamesScreen: "lists/:listId",
              // Shared profile links (the same `/u/{handle}` path the web app
              // serves) open the public profile on mobile too.
              UserProfile: "u/:handle",
            },
          },
        },
      },
    },
  },
  getStateFromPath(path: string, options: Parameters<typeof getStateFromPath>[1]) {
    let cleanPath = path.startsWith("/") ? path.substring(1) : path;

    // Strip a locale prefix (e.g. /en/news/123, /ar/lists/456, /pt-BR/...).
    // Longest prefixes first so "pt-BR/" is preferred over any shorter overlap.
    const localePrefixes = [...SUPPORTED_LANGUAGES]
      .map((lng) => `${lng}/`)
      .sort((a, b) => b.length - a.length);
    for (const prefix of localePrefixes) {
      if (cleanPath.startsWith(prefix)) {
        cleanPath = cleanPath.substring(prefix.length);
        break;
      }
    }

    // lists/:listId → Settings > UserGamesScreen
    if (cleanPath.startsWith("lists/")) {
      const state = getStateFromPath(cleanPath, {
        screens: {
          MainApp: {
            screens: {
              Settings: {
                screens: {
                  UserGamesScreen: "lists/:listId",
                },
              },
            },
          },
        },
      } as Parameters<typeof getStateFromPath>[1]);

      // Map query param "name" → "listName" (what UserGamesScreen expects)
      if (state) {
        try {
          type NavRoute = {
            name?: string;
            params?: Record<string, unknown>;
            state?: { routes?: NavRoute[] };
          };

          const findRoute = (routes: NavRoute[]): NavRoute | null => {
            for (const r of routes) {
              if (r.name === "UserGamesScreen") return r;
              if (r.state?.routes) {
                const found = findRoute(r.state.routes);
                if (found) return found;
              }
            }
            return null;
          };
          const userGamesRoute = findRoute(state.routes as NavRoute[]);
          if (userGamesRoute?.params) {
            const params = userGamesRoute.params;
            // "name" query param → "listName" (required by UserGamesScreen)
            if (params.name && !params.listName) {
              params.listName = params.name;
            }
          }
        } catch (e) {
          if (__DEV__) logger.warn("[DeepLink] lists param mapping error:", e);
        }
      }
      return state;
    }

    // news/:id — let the default config resolve it
    return getStateFromPath(cleanPath, options);
  },
};

// Module-scope promise: attach a no-op catch so a rare failure (e.g. the
// splash module not being linked during an OTA update) can never surface as an
// unhandled promise rejection at cold start. The actual hide is handled in
// App's effect below.
SplashScreen.preventAutoHideAsync().catch(() => {});

function PcSpecsSyncRoot() {
  usePcSpecsSync();
  return null;
}

function App(): React.ReactElement | null {
  const [fontsLoaded, fontError] = useFonts(APP_FONTS);
  const { t } = useTranslation();

  const isDark = useIsDark();
  const colors = useThemeColors();
  const navTheme = useMemo(() => buildNavTheme(isDark, colors), [isDark, colors]);
  const styles = useThemeStyles((c) => ({
    container: {
      flex: 1,
      backgroundColor: c.background,
    },
  }));

  const { user, loading, initAuth } = useAuthStore(
    useShallow((state) => ({
      user: state.user,
      loading: state.isLoading,
      initAuth: state.initAuth,
    })),
  );

  const [showOnboarding, setShowOnboarding] = useState<boolean>(false);

  const routeNameRef = useRef<string | undefined>(undefined);
  const navigationRef = useRef<NavigationContainerRef<RootStackParamList>>(null);

  useEffect(() => {
    const cleanup = initAuth();
    return cleanup;
  }, [initAuth]);

  useEffect(() => {
    if (loading) return;
    (async () => {
      // MMKV reads are synchronous — no await needed
      const langSet = storage.getString("@language_set");
      if (!langSet) {
        const locales = Localization.getLocales();
        const locale = locales[0];
        const deviceLang = locale?.languageCode?.split("-")[0]?.toLowerCase();
        const deviceRegion = (
          locale?.regionCode ??
          locale?.languageTag?.split("-")[1] ??
          locale?.languageCode?.split("-")[1] ??
          ""
        ).toUpperCase();
        const sysLang: "ar" | "en" | "es" | "fr" | "hi" | "pt-BR" | "pt-PT" =
          deviceLang === "ar"
            ? "ar"
            : deviceLang === "es"
              ? "es"
              : deviceLang === "fr"
                ? "fr"
                : deviceLang === "hi"
                  ? "hi"
                  : deviceLang === "pt"
                    ? deviceRegion === "BR"
                      ? "pt-BR"
                      : "pt-PT"
                    : "en";

        storage.set("@language_set", "true");
        storage.set("@language", sysLang);

        if (sysLang === "ar" && !I18nManager.isRTL) {
          I18nManager.allowRTL(true);
          I18nManager.forceRTL(true);
          await i18n.changeLanguage("ar");
          // Defer reload to avoid ANR on slow devices — give the main thread
          // time to finish its current frame before triggering a full JS reload.
          setTimeout(async () => {
            try {
              await Updates.reloadAsync();
            } catch (e) {
              logger.warn("Failed to reload", e);
            }
          }, 300);
          return;
        } else if (sysLang !== "ar" && I18nManager.isRTL) {
          I18nManager.allowRTL(false);
          I18nManager.forceRTL(false);
          await i18n.changeLanguage(sysLang);
          setTimeout(async () => {
            try {
              await Updates.reloadAsync();
            } catch (e) {
              logger.warn("Failed to reload", e);
            }
          }, 300);
          return;
        } else {
          await i18n.changeLanguage(sysLang);
        }
      }

      const seen = storage.getString("@onboarding_done");
      if (!seen) {
        setShowOnboarding(true);
      }
    })();
  }, [loading]);

  useEffect(() => {
    if (!loading && (fontsLoaded || fontError)) {
      // Wrap in try/catch to handle the Android NullPointerException
      // that occurs when SurfaceControl is released before hideAsync completes.
      // Adding a small delay ensures the Activity's drawing phase is fully ready.
      const timer = setTimeout(() => {
        SplashScreen.hideAsync().catch((e) => {
          if (__DEV__) logger.warn("[SplashScreen] hideAsync failed:", e);
        });
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [loading, fontsLoaded, fontError]);

  useNotifications(user);
  // Reminder scheduling lives at the root so a reboot's cleared OS alarms are
  // re-armed by the first Firestore session snapshot — independent of which
  // screen the user lands on.
  useSessionReminders(user);
  // Session reminder taps (cold-start included) open the session's chat.
  useSessionReminderNavigation(navigationRef);
  usePresenceHeartbeat(user);

  const otaState = useOTAUpdate();

  // Non-urgent startup hooks: these already use runAfterInteractions internally,
  // so they're naturally deferred past first paint. Kept as direct calls for
  // hook ordering safety; the internal deferral keeps them off the startup path.
  useRateApp();
  useUpdateCheck();
  // useAppOpenSync also defers internally + now checks AppState between steps.
  useAppOpenSync(user);

  const authGateVisible = useAuthGateStore((s) => s.visible);
  const dismissAuthGate = useAuthGateStore((s) => s.dismiss);
  const closeAuthGate = useAuthGateStore((s) => s.close);
  const onAuthenticated = useAuthGateStore((s) => s.onAuthenticated);
  const setWizardHold = useAuthGateStore((s) => s.setWizardHold);
  const consumePendingAction = useAuthGateStore((s) => s.consumePendingAction);
  const prevIsSignedInRef = useRef(false);
  const [showSetupWizard, setShowSetupWizard] = useState(false);

  // When a guest becomes signed-in while the gate flow is active, resume/hold pending action.
  useEffect(() => {
    const wasSignedIn = prevIsSignedInRef.current;
    const nowSignedIn = !!user && !user.isAnonymous;
    prevIsSignedInRef.current = nowSignedIn;
    if (!wasSignedIn && nowSignedIn) {
      onAuthenticated();
    }
  }, [user, onAuthenticated]);

  // Show quick setup for signed-in users who haven't completed it yet.
  useEffect(() => {
    if (loading || showOnboarding) return;
    if (user && !user.isAnonymous && !isSetupDone(user.uid)) {
      setWizardHold(true);
      setShowSetupWizard(true);
    } else {
      setShowSetupWizard(false);
      setWizardHold(false);
    }
  }, [user, loading, showOnboarding, setWizardHold]);

  const handleSetupDone = useCallback(() => {
    setShowSetupWizard(false);
    setWizardHold(false);
    // Resume any pending action that was held for the wizard.
    consumePendingAction();
  }, [setWizardHold, consumePendingAction]);

  const handleAuthPromptSignIn = useCallback(() => {
    closeAuthGate();
    navigationRef.current?.navigate("Auth", { screen: "Login" });
  }, [closeAuthGate]);

  const handleAuthPromptSignUp = useCallback(() => {
    closeAuthGate();
    navigationRef.current?.navigate("Auth", { screen: "Register" });
  }, [closeAuthGate]);

  const handleNavigationReady = useCallback(() => {
    routeNameRef.current = navigationRef.current?.getCurrentRoute()?.name;
    logScreenNavigation(navigationRef);
  }, []);

  const handleStateChange = useCallback(async () => {
    const previousRouteName = routeNameRef.current;
    const currentRouteName = navigationRef.current?.getCurrentRoute()?.name;

    logScreenNavigation(navigationRef);

    if (previousRouteName !== currentRouteName && currentRouteName) {
      await analytics().logScreenView({
        screen_name: currentRouteName,
        screen_class: currentRouteName,
      });
    }
    routeNameRef.current = currentRouteName;
  }, []);

  // Android hardware/soft back button handling
  useEffect(() => {
    let lastBackPress = 0;
    const backHandler = BackHandler.addEventListener("hardwareBackPress", () => {
      const canGoBack = navigationRef.current?.canGoBack() ?? false;
      if (canGoBack) {
        navigationRef.current?.goBack();
        return true; // prevent default (exit app)
      }

      const now = Date.now();
      if (now - lastBackPress < 2000) {
        BackHandler.exitApp();
        return true;
      }
      lastBackPress = now;
      if (Platform.OS === "android") {
        ToastAndroid.show(t("common.pressBackAgainToExit"), ToastAndroid.SHORT);
      }
      return true;
    });

    return () => backHandler.remove();
  }, [navigationRef, t]);

  const handleOnboardingDone = useCallback(async () => {
    storage.set("@onboarding_done", "true");
    setShowOnboarding(false);
  }, []);

  // Show OTA update progress screen only once an update is actually downloading/applying.
  // "checking" runs in the background so a slow/hung network never blocks launch.
  if (otaState.status === "downloading" || otaState.status === "ready") {
    const progress = otaState.status === "downloading" ? otaState.progress : 1;
    return (
      <ErrorBoundary sectionLabel="Update">
        <SafeAreaProvider>
          <GestureHandlerRootView style={styles.container}>
            <StatusBar style={isDark ? "light" : "dark"} />
            <UpdateScreen progress={progress} />
          </GestureHandlerRootView>
        </SafeAreaProvider>
      </ErrorBoundary>
    );
  }

  if (loading || (!fontsLoaded && !fontError)) {
    return (
      <ErrorBoundary sectionLabel="Loading">
        <SafeAreaProvider>
          <GestureHandlerRootView style={styles.container}>
            <StatusBar style={isDark ? "light" : "dark"} />
            <Loading />
          </GestureHandlerRootView>
        </SafeAreaProvider>
      </ErrorBoundary>
    );
  }

  if (showOnboarding) {
    return (
      <ErrorBoundary sectionLabel="Onboarding">
        <SafeAreaProvider>
          <GestureHandlerRootView style={styles.container}>
            <StatusBar style={isDark ? "light" : "dark"} />
            <OfflineBanner />
            <OnboardingScreen onDone={handleOnboardingDone} />
          </GestureHandlerRootView>
        </SafeAreaProvider>
      </ErrorBoundary>
    );
  }

  if (showSetupWizard) {
    return (
      <ErrorBoundary sectionLabel="Setup">
        <SafeAreaProvider>
          <GestureHandlerRootView style={styles.container}>
            <StatusBar style={isDark ? "light" : "dark"} />
            <SetupWizardScreen onDone={handleSetupDone} />
          </GestureHandlerRootView>
        </SafeAreaProvider>
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary sectionLabel="Root">
      <SafeAreaProvider>
        <GestureHandlerRootView style={styles.container}>
          <StatusBar style={isDark ? "light" : "dark"} />
          <OfflineBanner />
          <PcSpecsSyncRoot />

          <NavigationContainer
            ref={navigationRef}
            theme={navTheme}
            linking={linking}
            onReady={handleNavigationReady}
            onStateChange={handleStateChange}
          >
            {/* التعديل: إزالة الـ Suspense المحيط بـ الـ Navigator لعدم الحاجة إليه الآن */}
            <Stack.Navigator
              id="root"
              screenOptions={{
                headerShown: false,
                freezeOnBlur: true,
                gestureEnabled: true,
              }}
            >
              <Stack.Screen name="MainApp" component={MainAppTabs} />
              <Stack.Screen name="Auth" component={AuthStack} />
            </Stack.Navigator>
          </NavigationContainer>

          {/* XP awards and level-ups are reported wherever the user happens to be. */}
          <GamificationOverlay />
          {/* Global themed Alert replacement, driven by useAlertStore. */}
          <AlertHost />
          <AuthPromptModal
            visible={authGateVisible}
            onDismiss={dismissAuthGate}
            onSignIn={handleAuthPromptSignIn}
            onSignUp={handleAuthPromptSignUp}
          />
        </GestureHandlerRootView>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}

export default App;
