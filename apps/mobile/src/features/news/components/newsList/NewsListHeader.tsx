import { memo } from "react";
import CustomText from "@/src/components/CustomText";
import DropdownPicker from "../DropdownPicker";
import PlatformFilterChips from "../PlatformFilterChips";
import { useThemeStyles } from "@/src/hooks/useThemeStyles";
import type { NewsPlatformFilter } from "../../lib/articlePlatforms";
import type { RssFeedSource } from "../../types";

export const NewsListHeader = memo(function NewsListHeader({
  category,
  t,
  showDropdown,
  selectedItem,
  websitesList,
  onChangeFeed,
  showHeaderTitle,
  showPlatformFilter,
  platform,
  onPlatformChange,
}: {
  category?: string | undefined;
  t: (key: string, opts?: object) => string;
  showDropdown?: boolean | undefined;
  selectedItem?: RssFeedSource | null | undefined;
  websitesList: RssFeedSource[];
  onChangeFeed?: ((item: RssFeedSource) => void) | undefined;
  showHeaderTitle?: boolean | undefined;
  showPlatformFilter?: boolean | undefined;
  platform?: NewsPlatformFilter | undefined;
  onPlatformChange?: ((value: NewsPlatformFilter) => void) | undefined;
}) {
  const safeCategory = category ? String(category).toLowerCase() : "";
  const translatedCategory = safeCategory ? t(`news.tabs.${safeCategory}`) : "";
  const headerTitle = translatedCategory
    ? t("news.latestHeader", { category: translatedCategory })
    : "";

  const styles = useThemeStyles((c) => ({
    header: {
      textAlign: "center",
      alignSelf: "center",
      fontSize: 24,
      fontWeight: "bold",
      backgroundColor: c.accent,
      paddingHorizontal: 60,
      paddingVertical: 10,
      marginTop: 15,
      borderRadius: 16,
      color: c.onAccent,
    },
  }));

  return (
    <>
      {showHeaderTitle && headerTitle ? (
        <CustomText style={styles.header}>{headerTitle}</CustomText>
      ) : null}
      {showDropdown !== false && (
        <DropdownPicker
          category={category ?? ""}
          value={selectedItem ?? null}
          websites={websitesList}
          onChange={(item) => onChangeFeed?.(item)}
        />
      )}
      {showPlatformFilter && onPlatformChange && (
        <PlatformFilterChips value={platform ?? "all"} onChange={onPlatformChange} />
      )}
    </>
  );
});