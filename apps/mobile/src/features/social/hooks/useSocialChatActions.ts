import { useCallback, useMemo, useState } from "react";
import { showToast } from "@/src/lib/toast";
import type { TFunction } from "i18next";
import type { Conversation } from "@gaming-zone/core";
import { useChatMenu, fallbackConversation } from "./useChatMenu";
import type { ConversationUserState } from "./useConversationList";
import {
  createGroupConversation,
  getOrCreateDirectConversation,
  setGroupMembers,
  updateGroupConversation,
} from "../lib/friendService";

type Args = {
  uid: string;
  t: TFunction;
  navigation: { navigate: (screen: string, params: { conversationId: string }) => void };
  conversations: Conversation[];
  conversationSettings: Record<string, ConversationUserState>;
};

export function useSocialChatActions({ uid, t, navigation, conversations, conversationSettings }: Args) {
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [newChatBusy, setNewChatBusy] = useState(false);
  const [groupOpen, setGroupOpen] = useState(false);
  const [groupSettingsId, setGroupSettingsId] = useState<string | null>(null);
  const [groupSettingsBusy, setGroupSettingsBusy] = useState(false);

  const createGroup = useCallback(
    async (title: string, memberUids: string[]): Promise<void> => {
      const conversationId = await createGroupConversation(title, memberUids);
      navigation.navigate("ChatScreen", { conversationId });
    },
    [navigation],
  );

  const openChat = useCallback((conversationId: string) => {
    navigation.navigate("ChatScreen", { conversationId });
  }, [navigation]);

  const openDirectMessage = useCallback(
    async (targetUid: string) => {
      try {
        const conversationId = await getOrCreateDirectConversation(targetUid);
        navigation.navigate("ChatScreen", { conversationId });
      } catch {
        showToast(t("social.errors.chat"));
      }
    },
    [navigation, t],
  );

  const startNewChat = useCallback(
    async (targetUid: string) => {
      setNewChatBusy(true);
      try {
        const conversationId = await getOrCreateDirectConversation(targetUid);
        setNewChatOpen(false);
        navigation.navigate("ChatScreen", { conversationId });
      } catch {
        showToast(t("social.errors.chat"));
      } finally {
        setNewChatBusy(false);
      }
    },
    [navigation, t],
  );

  const resolveChatMenuConversation = useCallback(
    (conversationId: string): Conversation =>
      conversations.find((item) => item.id === conversationId) ?? fallbackConversation(conversationId),
    [conversations],
  );

  const chatMenu = useChatMenu({ uid, resolveConversation: resolveChatMenuConversation, userStates: conversationSettings });

  const openGroupSettings = useCallback((conversationId: string) => {
    chatMenu.closeMenu();
    setGroupSettingsId(conversationId);
  }, [chatMenu]);

  const groupSettingsConversation = useMemo(() => {
    if (!groupSettingsId) return null;
    return conversations.find((item) => item.id === groupSettingsId) ?? null;
  }, [conversations, groupSettingsId]);

  const renameGroup = useCallback((conversationId: string, title: string) => {
    if (!title.trim()) return;
    setGroupSettingsBusy(true);
    void updateGroupConversation(conversationId, { title })
      .then(() => showToast(t("social.groups.renameSuccess")))
      .catch(() => showToast(t("social.groups.error")))
      .finally(() => setGroupSettingsBusy(false));
  }, [t]);

  const changeGroupMembers = useCallback((conversationId: string, memberUids: string[], action: "add" | "remove") => {
    setGroupSettingsBusy(true);
    void setGroupMembers(conversationId, memberUids, action)
      .then(() => showToast(t("social.groups.renameSuccess")))
      .catch(() => showToast(t("social.groups.error")))
      .finally(() => setGroupSettingsBusy(false));
  }, [t]);

  return {
    newChatOpen,
    setNewChatOpen,
    newChatBusy,
    groupOpen,
    setGroupOpen,
    groupSettingsId,
    setGroupSettingsId,
    groupSettingsBusy,
    groupSettingsConversation,
    createGroup,
    openChat,
    openDirectMessage,
    startNewChat,
    chatMenu,
    openGroupSettings,
    renameGroup,
    changeGroupMembers,
  };
}