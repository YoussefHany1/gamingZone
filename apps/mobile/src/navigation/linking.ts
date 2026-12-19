import { getStateFromPath, type LinkingOptions } from "@react-navigation/native";
import { SUPPORTED_LANGUAGES } from "@/src/i18n";
import { logger } from "@/src/lib/logger";
import type { RootStackParamList } from "./navigationTypes";

type NavRoute = { name?: string; params?: Record<string, unknown>; state?: { routes?: NavRoute[] } };

function findRoute(routes: NavRoute[], name: string): NavRoute | null {
  for (const r of routes) {
    if (r.name === name) return r;
    if (r.state?.routes) {
      const found = findRoute(r.state.routes, name);
      if (found) return found;
    }
  }
  return null;
}

export const linking: LinkingOptions<RootStackParamList> = {
  prefixes: ["gaming-zone://", "https://gz1.games"],
  config: {
    screens: {
      MainApp: {
        screens: {
          News: { screens: { NewsDetails: "news/:id" } },
          Settings: {
            screens: {
              UserGamesScreen: "lists/:listId",
              UserProfile: "u/:handle",
            },
          },
        },
      },
    },
  },
  getStateFromPath(path: string, options: Parameters<typeof getStateFromPath>[1]) {
    let cleanPath = path.startsWith("/") ? path.substring(1) : path;
    const localePrefixes = [...SUPPORTED_LANGUAGES].map((lng) => `${lng}/`).sort((a, b) => b.length - a.length);
    for (const prefix of localePrefixes) {
      if (cleanPath.startsWith(prefix)) {
        cleanPath = cleanPath.substring(prefix.length);
        break;
      }
    }

    if (cleanPath.startsWith("lists/")) {
      const state = getStateFromPath(cleanPath, {
        screens: { MainApp: { screens: { Settings: { screens: { UserGamesScreen: "lists/:listId" } } } } },
      } as Parameters<typeof getStateFromPath>[1]);
      if (state) {
        try {
          const userGamesRoute = findRoute(state.routes as NavRoute[], "UserGamesScreen");
          const params = userGamesRoute?.params;
          if (params?.name && !params.listName) params.listName = params.name;
        } catch (e) {
          if (__DEV__) logger.warn("[DeepLink] lists param mapping error:", e);
        }
      }
      return state;
    }

    return getStateFromPath(cleanPath, options);
  },
};