import React, { memo } from "react";
import { View } from "react-native";
import CustomText from "@/src/components/CustomText";
import { Check, CircleCheck, FileText, Languages, Mic, Monitor } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useThemeColors } from "@/src/hooks/useTheme";
import { useThemeStyles } from "@/src/hooks/useThemeStyles";
import { useSharedStyles } from "./shared";
import { COLUMN_KEYS, type GameLanguageTableProps, type ColumnKey } from "../../types";
import type { LucideIcon } from "lucide-react-native";

const COLUMN_ICONS: Record<ColumnKey, LucideIcon> = {
  Audio: Mic,
  Subtitles: FileText,
  Interface: Monitor,
};

const COLUMN_I18N_KEYS: Record<ColumnKey, string> = {
  Audio: "games.details.languages.audio",
  Subtitles: "games.details.languages.subtitles",
  Interface: "games.details.languages.interface",
};

/** Fallback map for environments where Intl.DisplayNames is unavailable. */
const LANGUAGE_NAME_FALLBACK: Record<string, string> = {
  ar: "Arabic",
  en: "English",
  fr: "French",
  de: "German",
  es: "Spanish",
  it: "Italian",
  ja: "Japanese",
  ko: "Korean",
  ru: "Russian",
  pt: "Portuguese",
  zh: "Chinese",
};

/** English region names used to disambiguate regional language variants. */
const REGION_NAMES: Record<string, string> = {
  BR: "Brazil",
  ES: "Spain",
  MX: "Mexico",
  PT: "Portugal",
  CN: "China",
  TW: "Taiwan",
  US: "United States",
  GB: "United Kingdom",
  CA: "Canada",
};

/** Returns the English display name for a BCP-47 language code, or null. */
function getLanguageDisplayName(code: string): string | null {
  try {
    // Intl.DisplayNames is available on modern React Native hermes builds
    const DisplayNames = (
      Intl as unknown as {
        DisplayNames?: new (locales: string[], options: { type: "language" }) => {
          of: (code: string) => string | undefined;
        };
      }
    ).DisplayNames;
    return DisplayNames ? new DisplayNames(["en"], { type: "language" }).of(code) ?? null : null;
  } catch {
    return LANGUAGE_NAME_FALLBACK[code] ?? null;
  }
}

const GameLanguageTable: React.FC<GameLanguageTableProps> = ({ languageList }) => {
  const colors = useThemeColors();
  const sharedStyles = useSharedStyles();
  const styles = useThemeStyles((c) => ({
    container: {
      width: "100%",
      marginTop: 20,
    },
    tableHeader: {
      flexDirection: "row",
      borderBottomWidth: 1,
      borderBottomColor: c.accentText,
      paddingVertical: 10,
      marginTop: 10,
      alignItems: "flex-end",
    },
    langHeaderCell: {
      flex: 2,
      marginLeft: 8,
    },
    iconHeaderCell: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    headerCellLabel: {
      color: c.textMuted,
      marginTop: 2,
    },
    tableRow: {
      flexDirection: "row",
      paddingVertical: 12,
      alignItems: "center",
      borderBottomWidth: 0.5,
      borderBottomColor: c.border,
    },
    langCell: {
      flex: 2,
      color: c.text,
      fontSize: 15,
      fontWeight: "500",
      marginLeft: 8,
    },
    langCellHighlighted: {
      fontWeight: "bold",
      color: c.text,
    },
    checkCell: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    filledCheck: {
      width: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: c.accent,
      alignItems: "center",
      justifyContent: "center",
    },
  }));

  const { t, i18n } = useTranslation();

  // Build the English display name(s) for the app's current language so we can
  // bold the matching row. Regional variants (e.g. pt-BR) are matched exactly
  // against their region-suffixed name to avoid bolding both Portuguese rows.
  const appLang = i18n.language ?? "en";
  const appLangParts = appLang.split("-");
  const appLangBase = appLangParts[0] ?? "en";
  const appLangRegion = appLangParts[1] ?? undefined;
  const appLangBaseName = getLanguageDisplayName(appLangBase);
  const appLangRegionName =
    appLangRegion && appLangBaseName
      ? `${appLangBaseName} (${REGION_NAMES[appLangRegion.toUpperCase()] ?? appLangRegion})`
      : null;

  if (languageList.length === 0) return null;

  return (
    <View style={styles.container}>
      <CustomText style={sharedStyles.sectionHeader}>
        {t("games.details.languages.title")}
      </CustomText>

      {/* Table header */}
      <View style={styles.tableHeader}>
        <View style={styles.langHeaderCell}>
          <Languages size={18} color={colors.accentText} />
          <CustomText style={styles.headerCellLabel}>
            {t("games.details.languages.Language")}
          </CustomText>
        </View>

        {COLUMN_KEYS.map((key) => {
          const Icon = COLUMN_ICONS[key];
          return (
            <View key={key} style={styles.iconHeaderCell}>
              <Icon size={18} color={colors.accentText} />
              <CustomText style={styles.headerCellLabel}>
                {t(COLUMN_I18N_KEYS[key])}
              </CustomText>
            </View>
          );
        })}
      </View>

      {/* Table body */}
      {languageList.map((lang, index) => {
        const isAppLanguage = appLangRegionName
          ? lang.name === appLangRegionName
          : !!appLangBaseName && lang.name.includes(appLangBaseName);

        return (
          <View
            key={lang.name}
            style={[
              styles.tableRow,
              {
                backgroundColor: index % 2 === 0 ? colors.stripe : "transparent",
              },
            ]}
          >
            <CustomText
              style={[styles.langCell, isAppLanguage && styles.langCellHighlighted]}
            >
              {t(`games.details.languages.names.${lang.name}`, lang.name)}
            </CustomText>

            {COLUMN_KEYS.map((key) => (
              <View key={key} style={styles.checkCell}>
                {lang[key] &&
                  (isAppLanguage ? (
                    <View style={styles.filledCheck}>
                      <Check size={12} color={colors.onAccent} strokeWidth={2.8} />
                    </View>
                  ) : (
                    <CircleCheck size={20} color={colors.accentText} />
                  ))}
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
};

export default memo(GameLanguageTable);
