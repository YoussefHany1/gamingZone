import React, { useState, useCallback } from "react";
import CustomText from "@/src/components/CustomText";
import {
  Modal,
  View,
  Pressable,
  ActivityIndicator,
  ToastAndroid,
  KeyboardAvoidingView,
} from "react-native";
import { useTranslation } from "react-i18next";
import { X } from "lucide-react-native";
import { SteamIcon } from "@/src/components/icons/StoreIcons";
import auth from "@react-native-firebase/auth";
import firestore from "@react-native-firebase/firestore";
import { useThemeColors } from "@/src/hooks/useTheme";
import { useThemeStyles } from "@/src/hooks/useThemeStyles";
import type { Props, SteamGame, IgdbGame } from "@/src/features/settings/types";
import CustomTextInput from "@/src/components/CustomTextInput";
import { logger } from "@/src/lib/logger";
import {
  fetchOwnedGames,
  fetchSteamWishlist,
  mapSteamAppsToIgdb,
  resolveSteamVanityUrl,
} from "@/src/services/api/steamApi";

export type SteamLinkModalProps = Props;

export default function SteamLinkModal({ visible, onClose }: Props) {
  const { t } = useTranslation();
  const [steamInput, setSteamInput] = useState("");
  const [loading, setLoading] = useState(false);
  const colors = useThemeColors();

  const styles = useThemeStyles((c) => ({
    keyboardAvoiding: {
      flex: 1,
    },
    overlay: {
      flex: 1,
      backgroundColor: c.overlay,
      justifyContent: "center",
      alignItems: "center",
    },
    modalContent: {
      width: "90%",
      backgroundColor: c.background,
      padding: 24,
      borderRadius: 16,
      elevation: 5,
    },
    closeBtn: {
      alignSelf: "flex-end",
    },
    logo: {
      alignSelf: "center",
      marginBottom: 10,
    },
    title: {
      color: c.text,
      fontSize: 20,
      fontWeight: "bold",
      textAlign: "center",
      marginBottom: 10,
    },
    description: {
      color: c.textSubtle,
      fontSize: 14,
      textAlign: "center",
      marginBottom: 20,
    },
    input: {
      backgroundColor: c.surface,
      color: c.text,
      padding: 12,
      borderRadius: 8,
      marginBottom: 15,
    },
    syncBtn: {
      backgroundColor: c.accent,
      padding: 14,
      borderRadius: 8,
      alignItems: "center",
    },
    syncBtnText: {
      color: c.onAccent,
      fontWeight: "bold",
      fontSize: 16,
    },
  }));

  const resolveSteamId = async (input: string): Promise<string | null> => {
    const trimmed = input.trim();
    if (/^\d{17}$/.test(trimmed)) return trimmed;

    const profilesMatch = trimmed.match(/profiles\/(\d{17})/);
    if (profilesMatch?.[1]) return profilesMatch[1];

    let vanity = trimmed;
    const idMatch = trimmed.match(/id\/([^/?#]+)/);
    if (idMatch?.[1]) {
      vanity = idMatch[1];
    } else {
      vanity = vanity.replace(/\/$/, "");
      if (vanity.includes("/")) {
        const parts = vanity.split("/");
        vanity = parts[parts.length - 1] ?? "";
      }
    }

    return resolveSteamVanityUrl(vanity);
  };

  const cleanInput = () => {
    setSteamInput("");
    setLoading(false);
  };

  const handleSync = useCallback(async () => {
    if (!steamInput.trim()) {
      ToastAndroid.show(
        t("settings.profile.steam.errors.empty") || "Please enter a Steam ID",
        ToastAndroid.SHORT,
      );
      return;
    }

    const uid = auth().currentUser?.uid;
    if (!uid) return;

    setLoading(true);

    try {
      logger.debug("==> Steam Sync Started");

      const steamId = await resolveSteamId(steamInput.trim());
      if (!steamId) {
        ToastAndroid.show(
          t("settings.profile.steam.errors.resolveFailed") || "Could not find user",
          ToastAndroid.LONG,
        );
        setLoading(false);
        return;
      }

      let ownedData;
      try {
        ownedData = await fetchOwnedGames(steamId);
      } catch (err) {
        const status = (err as { status?: number }).status;
        if (status === 403) {
          ToastAndroid.show(
            t("settings.profile.steam.errors.privateProfile") || "Profile private",
            ToastAndroid.LONG,
          );
          setLoading(false);
          return;
        }
        throw err;
      }

      const rawGames: SteamGame[] = ownedData.games || [];
      const gamesToProcess = rawGames.filter((g) => g.playtime_forever > 0);

      const appIdsToMap = gamesToProcess.map((g) => g.appid);
      let mappedGames: IgdbGame[] = [];
      if (appIdsToMap.length > 0) {
        mappedGames = await mapSteamAppsToIgdb(appIdsToMap);
      }

      const wishlistAppIds = await fetchSteamWishlist(steamId);
      const playedAppIdSet = new Set(gamesToProcess.map((g) => Number(g.appid)));
      const uniqueWishlistAppIds = Array.from(
        new Set(
          wishlistAppIds.filter(
            (appid) => Number.isFinite(appid) && !playedAppIdSet.has(Number(appid)),
          ),
        ),
      );

      let wishlistMappedGames: IgdbGame[] = [];
      if (uniqueWishlistAppIds.length > 0) {
        wishlistMappedGames = await mapSteamAppsToIgdb(uniqueWishlistAppIds);
      }

      const db = firestore();
      const listsRef = db.collection("users").doc(uid).collection("lists");

      const listIds = ["playing", "played", "wantToPlay"];
      const listNames = [
        t("games.details.listStatus.playing") || "Playing",
        t("games.details.listStatus.played") || "Played",
        t("games.details.listStatus.wantToPlay") || "Want to Play",
      ];

      const batchListCreate = db.batch();
      listIds.forEach((id, i) => {
        batchListCreate.set(
          listsRef.doc(id),
          {
            name: listNames[i],
            type: "default",
            createdAt: firestore.FieldValue.serverTimestamp(),
          },
          { merge: true },
        );
      });
      await batchListCreate.commit();

      const batchLimit = 400;
      let writeBatch = db.batch();
      let opCount = 0;
      let totalImported = 0;

      for (const igdbG of mappedGames) {
        const steamG = gamesToProcess.find(
          (g) => String(g.appid) === String(igdbG.steam_appid),
        );
        if (!steamG) continue;

        let targetList = "played";
        if ((steamG.playtime_2weeks || 0) > 0) {
          targetList = "playing";
        }

        const gameDocRef = listsRef
          .doc(targetList)
          .collection("games")
          .doc(String(igdbG.id));

        writeBatch.set(
          gameDocRef,
          {
            id: igdbG.id,
            name: igdbG.name,
            cover_image_id: igdbG.cover_image_id,
            release_date: igdbG.release_date,
            addedAt: firestore.FieldValue.serverTimestamp(),
            steamPlaytimeForever: steamG.playtime_forever,
          },
          { merge: true },
        );

        opCount++;
        totalImported++;

        if (opCount >= batchLimit) {
          await writeBatch.commit();
          writeBatch = db.batch();
          opCount = 0;
        }
      }

      for (const igdbG of wishlistMappedGames) {
        const gameDocRef = listsRef
          .doc("wantToPlay")
          .collection("games")
          .doc(String(igdbG.id));

        writeBatch.set(
          gameDocRef,
          {
            id: igdbG.id,
            name: igdbG.name,
            cover_image_id: igdbG.cover_image_id,
            release_date: igdbG.release_date,
            addedAt: firestore.FieldValue.serverTimestamp(),
          },
          { merge: true },
        );

        opCount++;
        totalImported++;

        if (opCount >= batchLimit) {
          await writeBatch.commit();
          writeBatch = db.batch();
          opCount = 0;
        }
      }

      if (opCount > 0) {
        await writeBatch.commit();
      }

      if (totalImported === 0) {
        ToastAndroid.show(
          t("settings.profile.steam.errors.privateProfile") || "No games found",
          ToastAndroid.LONG,
        );
        setLoading(false);
        return;
      }

      ToastAndroid.show(
        (t("settings.profile.steam.success") || "Imported {{count}} games!").replace(
          "{{count}}",
          totalImported.toString(),
        ),
        ToastAndroid.LONG,
      );

      cleanInput();
      onClose();
    } catch (e) {
      logger.error("[SteamLinkModal] Steam import failed", e);
      ToastAndroid.show(
        t("settings.profile.steam.errors.fetchFailed") || "Sync failed",
        ToastAndroid.LONG,
      );
      setLoading(false);
    }
  }, [steamInput, t, onClose]);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.keyboardAvoiding} behavior="padding">
        <View style={styles.overlay}>
          <View style={styles.modalContent}>
            <Pressable
              onPress={onClose}
              style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.85 }]}
              android_ripple={{
                color: "rgba(128,128,128,0.25)",
                borderless: true,
                radius: 20,
              }}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              accessibilityRole="button"
              accessibilityLabel={t("common.close")}
            >
              <X size={24} color={colors.text} />
            </Pressable>

            <View style={styles.logo}>
              <SteamIcon size={50} fill={colors.text} />
            </View>
            <CustomText style={styles.title}>
              {t("settings.profile.steam.modal.title") || "Sync Your Steam Library"}
            </CustomText>
            <CustomText style={styles.description}>
              {t("settings.profile.steam.modal.instructions") ||
                "Ensure your profile is public."}
            </CustomText>

            <CustomTextInput
              style={styles.input}
              placeholder={
                t("settings.profile.steam.modal.placeholder") ||
                "e.g., username, profile link or Steam ID"
              }
              placeholderTextColor={colors.textSubtle}
              value={steamInput}
              onChangeText={setSteamInput}
            />

            <CustomText style={styles.description}>
              {t("settings.profile.steam.modal.privacy") ||
                "Please ensure your Steam Profile and Game Details are set to 'Public' in your privacy settings."}
            </CustomText>

            <Pressable
              style={({ pressed }) => [styles.syncBtn, pressed && { opacity: 0.85 }]}
              android_ripple={{ color: "rgba(255,255,255,0.18)", borderless: false }}
              onPress={handleSync}
              disabled={loading}
              accessibilityRole="button"
            >
              {loading ? (
                <ActivityIndicator color={colors.text} />
              ) : (
                <CustomText style={styles.syncBtnText}>
                  {t("settings.profile.steam.modal.syncBtn") || "Sync Games"}
                </CustomText>
              )}
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
