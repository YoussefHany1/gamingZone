import { useCallback, useEffect, useRef, useState } from "react";
import { ToastAndroid } from "react-native";
import firestore from "@react-native-firebase/firestore";
import { useTranslation } from "react-i18next";
import type { UserList } from "@/src/types/sharedTypes";
import { useAuthUser } from "@/src/hooks/useAuthUser";
import { refreshUserStats } from "@/src/store/useUserStatsStore";
import { logger } from "@/src/lib/logger";

export function useListSelectionModal(visible: boolean, gameId: string | number | undefined, gameData?: unknown) {
  const [lists, setLists] = useState<UserList[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [isCreating, setIsCreating] = useState<boolean>(false);
  const [newListName, setNewListName] = useState<string>("");
  const [creatingLoading, setCreatingLoading] = useState<boolean>(false);
  const checkedStateRef = useRef<Map<string, boolean>>(new Map());
  const fetchedGameIdRef = useRef<string | number | null>(null);
  const cachedListsRef = useRef<UserList[]>([]);
  const { t } = useTranslation();
  const { user, isAnonymous } = useAuthUser();

  const getDisplayName = useCallback((originalName: string): string => {
    switch (originalName) {
      case "Playing": return t("games.details.listStatus.playing");
      case "Played": return t("games.details.listStatus.played");
      case "Want to Play": return t("games.details.listStatus.wantToPlay");
      case "Rated": return t("games.details.listStatus.rated");
      default: return originalName;
    }
  }, [t]);

  useEffect(() => {
    if (!visible) { setIsCreating(false); setNewListName(""); return; }
    let isMounted = true;
    if (!user) return;
    if (fetchedGameIdRef.current === String(gameId) && cachedListsRef.current.length > 0) {
      const restored = cachedListsRef.current.map((l) => ({ ...l, isChecked: checkedStateRef.current.get(l.id) ?? false }));
      setLists(restored);
      setLoading(false);
      return;
    }
    setLists([]);
    setLoading(true);
    const fetchLists = async () => {
      const listsRef = firestore().collection("users").doc(user.uid).collection("lists");
      try {
        const snapshot = await listsRef.get();
        if (!isMounted) return;
        const initialLists: UserList[] = snapshot.docs.filter((doc) => doc.id !== "rated").map((doc) => ({ id: doc.id, name: doc.data().name as string, isChecked: false }));
        if (gameId === undefined || gameId === null || gameId === "") {
          if (!isMounted) return;
          cachedListsRef.current = initialLists; fetchedGameIdRef.current = String(gameId ?? ""); setLists(initialLists); setLoading(false); return;
        }
        const checkedLists = await Promise.all(initialLists.map(async (list) => {
          try {
            const snap = await listsRef.doc(list.id).collection("games").where(firestore.FieldPath.documentId(), "==", String(gameId)).limit(1).get();
            return { ...list, isChecked: !snap.empty };
          } catch (err) { logger.error(`[ListSelectionModal] Error checking list "${list.id}":`, err); return { ...list, isChecked: false }; }
        }));
        if (!isMounted) return;
        cachedListsRef.current = checkedLists; fetchedGameIdRef.current = String(gameId);
        checkedStateRef.current = new Map(checkedLists.map((l) => [l.id, l.isChecked]));
        setLists(checkedLists); setLoading(false);
      } catch (error) { logger.error("[ListSelectionModal] Error fetching lists:", error); if (isMounted) setLoading(false); }
    };
    void fetchLists();
    return () => { isMounted = false; };
  }, [visible, gameId, user]);

  const toggleList = useCallback(async (listId: string): Promise<void> => {
    if (!user) return;
    const targetListIndex = lists.findIndex((l) => l.id === listId);
    if (targetListIndex === -1) return;
    const currentStatus = lists[targetListIndex]?.isChecked ?? false;
    const newStatus = !currentStatus;
    const updatedLists = lists.map((l, i) => (i === targetListIndex ? { ...l, isChecked: newStatus } : l));
    setLists(updatedLists); checkedStateRef.current.set(listId, newStatus); cachedListsRef.current = updatedLists;
    const gameRef = firestore().collection("users").doc(user.uid).collection("lists").doc(listId).collection("games").doc(String(gameId));
    try {
      if (newStatus) await gameRef.set((gameData as object | undefined) ?? { gameId: String(gameId), addedAt: firestore.FieldValue.serverTimestamp() });
      else await gameRef.delete();
      refreshUserStats(user.uid);
    } catch (error) {
      logger.error("Error toggling list:", error);
      const revertLists = lists.map((l, i) => (i === targetListIndex ? { ...l, isChecked: currentStatus } : l));
      setLists(revertLists); checkedStateRef.current.set(listId, currentStatus); cachedListsRef.current = revertLists;
    }
  }, [lists, gameId, gameData, user]);

  const handleCreateList = useCallback(async (): Promise<void> => {
    if (!user) return;
    if (isAnonymous) { ToastAndroid.show(t("common.loginRequired") || "Login required", ToastAndroid.LONG); return; }
    const trimmedName = newListName.trim();
    if (!trimmedName) return;
    if (lists.some((list) => list.name.toLowerCase() === trimmedName.toLowerCase())) {
      ToastAndroid.show(t("userLists.errors.listAlreadyExists") || "A list with this name already exists", ToastAndroid.LONG); return;
    }
    setCreatingLoading(true);
    try {
      const newListRef = firestore().collection("users").doc(user.uid).collection("lists").doc();
      const listData = { name: trimmedName, type: "custom", createdAt: firestore.FieldValue.serverTimestamp() };
      await newListRef.set(listData);
      setLists((prev) => [...prev, { id: newListRef.id, name: listData.name, isChecked: false }]);
      setNewListName(""); setIsCreating(false);
    } catch (error) { logger.error("Error creating list:", error); ToastAndroid.show(t("userLists.errors.couldNotCreateList"), ToastAndroid.LONG); }
    finally { setCreatingLoading(false); }
  }, [lists, newListName, t, user, isAnonymous]);

  return { lists, loading, isCreating, setIsCreating, newListName, setNewListName, creatingLoading, t, isAnonymous, getDisplayName, toggleList, handleCreateList };
}
