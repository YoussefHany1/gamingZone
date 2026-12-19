import { useCallback, useEffect, useRef, useState } from "react";
import { I18nManager } from "react-native";
import * as Localization from "expo-localization";
import * as Updates from "expo-updates";
import i18n from "@/src/i18n";
import { storage } from "@/src/lib/storage";
import { logger } from "@/src/lib/logger";

export function useAppBootstrap(loading: boolean) {
  const [showOnboarding, setShowOnboarding] = useState(false);

  useEffect(() => {
    if (loading) return;
    void (async () => {
      try {
        const langSet = storage.getString("@language_set");
        if (!langSet) {
          const locales = Localization.getLocales();
          const locale = locales[0];
          const deviceLang = locale?.languageCode?.split("-")[0]?.toLowerCase();
          const deviceRegion = (locale?.regionCode ?? locale?.languageTag?.split("-")[1] ?? locale?.languageCode?.split("-")[1] ?? "").toUpperCase();
          const sysLang: "ar" | "en" | "es" | "fr" | "hi" | "pt-BR" | "pt-PT" =
            deviceLang === "ar" ? "ar" :
            deviceLang === "es" ? "es" :
            deviceLang === "fr" ? "fr" :
            deviceLang === "hi" ? "hi" :
            deviceLang === "pt" ? (deviceRegion === "BR" ? "pt-BR" : "pt-PT") : "en";

          storage.set("@language_set", "true");
          storage.set("@language", sysLang);
          if (sysLang === "ar" && !I18nManager.isRTL) {
            I18nManager.allowRTL(true);
            I18nManager.forceRTL(true);
            await i18n.changeLanguage("ar");
            setTimeout(() => { void Updates.reloadAsync().catch((e) => { logger.warn("Failed to reload", e); }); }, 300);
            return;
          }
          if (sysLang !== "ar" && I18nManager.isRTL) {
            I18nManager.allowRTL(false);
            I18nManager.forceRTL(false);
            await i18n.changeLanguage(sysLang);
            setTimeout(() => { void Updates.reloadAsync().catch((e) => { logger.warn("Failed to reload", e); }); }, 300);
            return;
          }
          await i18n.changeLanguage(sysLang);
        }
        const seen = storage.getString("@onboarding_done");
        if (!seen) setShowOnboarding(true);
      } catch (e) {
        logger.warn("[App] language/bootstrap init failed", e);
      }
    })();
  }, [loading]);

  const finishOnboarding = useCallback(() => {
    storage.set("@onboarding_done", "true");
    setShowOnboarding(false);
  }, []);

  return { showOnboarding, finishOnboarding };
}