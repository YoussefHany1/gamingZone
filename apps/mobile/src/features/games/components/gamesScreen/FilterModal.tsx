import React, { memo, useCallback, useState } from "react";
import CustomText from "@/src/components/CustomText";
import { Modal, View, Pressable, ScrollView } from "react-native";
import { X } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { useThemeColors } from "@/src/hooks/useTheme";
import { useThemeStyles } from "@/src/hooks/useThemeStyles";
import type {
  GameFilters,
  FilterModalProps,
  SectionProps,
  FilterOption,
} from "../../types";

// Filter data

const YEARS: string[] = Array.from({ length: 35 }, (_, i) => String(2025 - i));

// Exact IGDB genre names (sent as `genre` param to server)
const GENRES: { id: string; label: string }[] = [
  { id: "Role-playing (RPG)", label: "games.filter.genres.rpg" },
  { id: "Shooter", label: "games.filter.genres.shooter" },
  { id: "Fighting", label: "games.filter.genres.fighting" },
  { id: "Music", label: "games.filter.genres.music" },
  { id: "Platform", label: "games.filter.genres.platform" },
  { id: "Puzzle", label: "games.filter.genres.puzzle" },
  { id: "Racing", label: "games.filter.genres.racing" },
  { id: "Real Time Strategy (RTS)", label: "games.filter.genres.rts" },
  { id: "Simulator", label: "games.filter.genres.simulator" },
  { id: "Sport", label: "games.filter.genres.sport" },
  { id: "Strategy", label: "games.filter.genres.strategy" },
  { id: "Turn-based strategy (TBS)", label: "games.filter.genres.turnBased" },
  { id: "Tactical", label: "games.filter.genres.tactical" },
  { id: "Hack and slash/Beat 'em up", label: "games.filter.genres.hackSlash" },
  { id: "Quiz/Trivia", label: "games.filter.genres.quiz" },
  { id: "Adventure", label: "games.filter.genres.adventure" },
  { id: "Indie", label: "games.filter.genres.indie" },
  { id: "Arcade", label: "games.filter.genres.arcade" },
  { id: "MOBA", label: "games.filter.genres.moba" },
];

// Exact IGDB platform names (sent as `platform` param to server)
const PLATFORMS: { id: string; label: string }[] = [
  { id: "PC (Microsoft Windows)", label: "games.filter.platforms.pc" },
  { id: "PlayStation 5", label: "games.filter.platforms.ps5" },
  { id: "PlayStation 4", label: "games.filter.platforms.ps4" },
  { id: "Xbox Series X|S", label: "games.filter.platforms.xboxSeries" },
  { id: "Xbox One", label: "games.filter.platforms.xboxOne" },
  { id: "Nintendo Switch", label: "games.filter.platforms.switch" },
  { id: "Linux", label: "games.filter.platforms.linux" },
  { id: "Mac", label: "games.filter.platforms.mac" },
  { id: "Android", label: "games.filter.platforms.android" },
  { id: "iOS", label: "games.filter.platforms.ios" },
];

const SORT_OPTIONS: FilterOption[] = [
  { id: "relevance", label: "games.filter.sortOptions.relevance" },
  { id: "title", label: "games.filter.sortOptions.title" },
  { id: "release_date", label: "games.filter.sortOptions.release_date" },
  { id: "rating", label: "games.filter.sortOptions.rating" },
];

const FilterSection = memo<SectionProps>(
  ({ title, items, selected, onSelect, hideAny }) => {
    const { t } = useTranslation();
    const normalizedItems: FilterOption[] =
      typeof items[0] === "string"
        ? (items as string[]).map((s) => ({ id: s, label: s }))
        : (items as FilterOption[]);

    const styles = useThemeStyles((c) => ({
      wrapper: { marginBottom: 20 },
      title: {
        color: c.textMuted,
        fontSize: 13,
        fontWeight: "700",
        letterSpacing: 1,
        textTransform: "uppercase",
        marginBottom: 10,
      },
      row: { flexDirection: "row", paddingBottom: 4 },
      chip: {
        borderRadius: 20,
        borderWidth: 1,
        borderColor: c.accent,
        paddingHorizontal: 14,
        paddingVertical: 7,
        marginRight: 8,
        backgroundColor: "transparent",
      },
      chipActive: {
        backgroundColor: c.accent,
        borderColor: c.accent,
      },
      chipText: { color: c.textSubtle, fontSize: 13, fontWeight: "500" },
      chipTextActive: { color: c.onAccent, fontWeight: "700" },
    }));

    return (
      <View style={styles.wrapper}>
        <CustomText style={styles.title}>{title}</CustomText>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.row}
        >
          {/* "Any" chip — hidden for sections that always need a selection (e.g. Sort) */}
          {!hideAny && (
            <Pressable
              style={({ pressed }) => [
                styles.chip,
                selected === null && styles.chipActive,
                pressed && { opacity: 0.85 },
              ]}
              onPress={() => onSelect(null)}
              hitSlop={{ top: 4, bottom: 4, left: 2, right: 2 }}
              android_ripple={{ color: "rgba(128,128,128,0.25)", borderless: false }}
              accessibilityRole="button"
              accessibilityState={{ selected: selected === null }}
              accessibilityLabel={`${title}: ${t("games.filter.any")}`}
            >
              <CustomText
                style={[styles.chipText, selected === null && styles.chipTextActive]}
              >
                {t("games.filter.any")}
              </CustomText>
            </Pressable>
          )}

          {normalizedItems.map((item) => {
            const isActive = selected === item.id;
            return (
              <Pressable
                key={item.id}
                style={({ pressed }) => [
                  styles.chip,
                  isActive && styles.chipActive,
                  pressed && { opacity: 0.85 },
                ]}
                onPress={() => {
                  // FIX: For Sort section (hideAny=true), pressing active chip resets to "relevance"
                  // instead of null, which would break the API.
                  if (hideAny) {
                    onSelect(isActive ? "relevance" : item.id);
                  } else {
                    onSelect(isActive ? null : item.id);
                  }
                }}
                hitSlop={{ top: 4, bottom: 4, left: 2, right: 2 }}
                android_ripple={{ color: "rgba(128,128,128,0.25)", borderless: false }}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
                accessibilityLabel={`${title}: ${t(item.label)}`}
              >
                <CustomText style={[styles.chipText, isActive && styles.chipTextActive]}>
                  {t(item.label)}
                </CustomText>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    );
  },
);
FilterSection.displayName = "FilterSection";

// Main

function FilterModal({ visible, filters, onApply, onClose }: FilterModalProps) {
  const { t } = useTranslation();
  const colors = useThemeColors();

  const styles = useThemeStyles((c) => ({
    backdrop: {
      flex: 1,
      backgroundColor: c.overlay,
    },
    sheet: {
      backgroundColor: c.backgroundDeep,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      paddingTop: 12,
      paddingHorizontal: 20,
      paddingBottom: 26,
      maxHeight: "75%",
    },
    handle: {
      alignSelf: "center",
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: c.accent,
      marginBottom: 16,
    },
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 20,
    },
    headerTitle: {
      color: c.text,
      fontSize: 18,
      fontWeight: "700",
    },
    body: {
      paddingBottom: 12,
    },
    footer: {
      flexDirection: "row",
      gap: 12,
      marginTop: 8,
    },
    resetBtn: {
      flex: 1,
      paddingVertical: 13,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: c.accent,
      alignItems: "center",
    },
    resetText: {
      color: c.accentText,
      fontWeight: "600",
      fontSize: 15,
    },
    applyBtn: {
      flex: 2,
      paddingVertical: 13,
      borderRadius: 14,
      backgroundColor: c.accent,
      alignItems: "center",
    },
    applyText: {
      color: c.onAccent,
      fontWeight: "700",
      fontSize: 15,
    },
  }));

  // Local draft state – changes are only applied when user taps "Apply"
  const [draft, setDraft] = useState<GameFilters>(filters);

  // Sync draft when modal opens
  const handleShow = useCallback(() => {
    setDraft(filters);
  }, [filters]);

  const handleApply = useCallback(() => {
    onApply(draft);
    onClose();
  }, [draft, onApply, onClose]);

  const handleReset = useCallback(() => {
    const empty: GameFilters = {
      year: null,
      genre: null,
      platform: null,
      sort: "relevance",
    };
    setDraft(empty);
    onApply(empty);
    onClose();
  }, [onApply, onClose]);

  const activeCount =
    (draft.year ? 1 : 0) +
    (draft.genre ? 1 : 0) +
    (draft.platform ? 1 : 0) +
    (draft.sort && draft.sort !== "relevance" ? 1 : 0);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onShow={handleShow}
      onRequestClose={onClose}
      accessibilityViewIsModal
    >
      {/* Backdrop */}
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={t("common.close")}
      />

      {/* Sheet */}
      <View style={styles.sheet}>
        {/* Handle */}
        <View style={styles.handle} />

        {/* Header */}
        <View style={styles.header}>
          <CustomText style={styles.headerTitle}>{t("games.filter.title")}</CustomText>
          <Pressable
            onPress={onClose}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            android_ripple={{ color: "rgba(128,128,128,0.25)", borderless: true, radius: 22 }}
            accessibilityRole="button"
            accessibilityLabel={t("common.close")}
          >
            <X size={22} color={colors.textMuted} />
          </Pressable>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.body}
        >
          <FilterSection
            title={t("games.filter.sort")}
            items={SORT_OPTIONS}
            selected={draft.sort}
            onSelect={(v) => setDraft((prev) => ({ ...prev, sort: v }))}
            hideAny
          />
          <FilterSection
            title={t("games.filter.year")}
            items={YEARS}
            selected={draft.year}
            onSelect={(v) => setDraft((prev) => ({ ...prev, year: v }))}
          />
          <FilterSection
            title={t("games.filter.genre")}
            items={GENRES}
            selected={draft.genre}
            onSelect={(v) => setDraft((prev) => ({ ...prev, genre: v }))}
          />
          <FilterSection
            title={t("games.filter.platform")}
            items={PLATFORMS}
            selected={draft.platform}
            onSelect={(v) => setDraft((prev) => ({ ...prev, platform: v }))}
          />
        </ScrollView>

        {/* Footer buttons */}
        <View style={styles.footer}>
          <Pressable
            style={({ pressed }) => [styles.resetBtn, pressed && { opacity: 0.85 }]}
            onPress={handleReset}
            android_ripple={{ color: "rgba(128,128,128,0.25)", borderless: false }}
            accessibilityRole="button"
          >
            <CustomText style={styles.resetText}>{t("games.filter.reset")}</CustomText>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.applyBtn, pressed && { opacity: 0.85 }]}
            onPress={handleApply}
            android_ripple={{ color: "rgba(255,255,255,0.18)", borderless: false }}
            accessibilityRole="button"
          >
            <CustomText style={styles.applyText}>
              {t("games.filter.apply")}
              {activeCount > 0 ? ` (${activeCount})` : ""}
            </CustomText>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
export default memo(FilterModal);
