import { useCallback, useState } from "react";
import { Alert } from "@/src/lib/alert";
import { showToast } from "@/src/lib/toast";
import type { TFunction } from "i18next";
import { createPlaySession, proposeSlot } from "../lib/sessionService";
import { validateSessionUrl } from "../lib/sessionLink";
import type { PlaySession } from "./usePlaySessions";
import type { SessionActionErrorHandler } from "./useSessionActions";
import type { SocialSegment } from "../lib/socialList";
import { logger } from "@/src/lib/logger";

export type SessionFormState = {
  conversationId: string;
  gameName: string;
  gameId: string | number;
  startsAt: Date;
  /** Optional party-room link attached at creation time. */
  linkLabel: string;
  linkUrl: string;
  sessionId?: string;
};

const HOUR_MS = 60 * 60 * 1000;

type Args = {
  t: TFunction;
  sessions: PlaySession[];
  conversations: Array<{ id: string }>;
  setSegment: (segment: SocialSegment) => void;
  setFriendMenuUid: (uid: string | null) => void;
  getOrCreateDirectConversation: (targetUid: string) => Promise<string>;
};

export function useSocialSessionFlow({
  t,
  sessions,
  conversations,
  setSegment,
  setFriendMenuUid,
  getOrCreateDirectConversation,
}: Args) {
  const [sessionBusy, setSessionBusy] = useState(false);
  const [sessionForm, setSessionForm] = useState<SessionFormState | null>(null);
  const [invitingToSession, setInvitingToSession] = useState(false);

  const submitSession = useCallback(async () => {
    if (!sessionForm || sessionBusy) return;
    if (!sessionForm.conversationId) {
      Alert.alert(t("social.errors.chat"));
      return;
    }
    if (!sessionForm.gameName.trim()) {
      Alert.alert(t("social.sessions.selectGameFirst"));
      return;
    }
    let initialLink: { label: string | null; url: string } | null = null;
    if (sessionForm.linkUrl.trim() && !sessionForm.sessionId) {
      const url = validateSessionUrl(sessionForm.linkUrl);
      if (!url) {
        Alert.alert(t("social.sessions.links.invalidUrl"));
        return;
      }
      initialLink = { label: sessionForm.linkLabel.trim() || null, url };
    }
    setSessionBusy(true);
    try {
      let id =
        sessionForm.sessionId ??
        sessions.find(
          (session) =>
            session.conversationId === sessionForm.conversationId &&
            session.status === "proposed",
        )?.id;
      if (!id) {
        id = (
          await createPlaySession({
            conversationId: sessionForm.conversationId,
            gameId: sessionForm.gameId,
            gameName: sessionForm.gameName,
            ...(initialLink ? { links: [initialLink] } : {}),
          })
        ).sessionId;
      }
      await proposeSlot(id, sessionForm.startsAt.getTime());
      setSessionForm(null);
      showToast(t("social.sessions.scheduled"));
    } catch (error) {
      logger.warn("submitSession failed", error);
      Alert.alert(t("social.sessions.actionFailed"));
    } finally {
      setSessionBusy(false);
    }
  }, [sessionBusy, sessionForm, sessions, t]);

  const handleSessionError = useCallback<SessionActionErrorHandler>(() => {
    showToast(t("social.sessions.actionFailed"));
  }, [t]);

  const handleSchedule = useCallback((session: PlaySession) => {
    setSessionForm({
      conversationId: session.conversationId,
      gameId: session.gameId,
      gameName: session.gameName,
      startsAt: new Date(Date.now() + HOUR_MS),
      linkLabel: "",
      linkUrl: "",
      sessionId: session.id,
    });
  }, []);

  const inviteToSession = useCallback(
    async (targetUid: string) => {
      setInvitingToSession(true);
      try {
        const conversationId = await getOrCreateDirectConversation(targetUid);
        setSessionForm({
          conversationId,
          gameName: "",
          gameId: "",
          startsAt: new Date(Date.now() + HOUR_MS),
          linkLabel: "",
          linkUrl: "",
        });
        setSegment("sessions");
        setFriendMenuUid(null);
      } catch {
        showToast(t("social.errors.chat"));
      } finally {
        setInvitingToSession(false);
      }
    },
    [getOrCreateDirectConversation, setFriendMenuUid, setSegment, t],
  );

  const openSessionForm = useCallback(() => {
    setSessionForm({
      conversationId: conversations[0]?.id ?? "",
      gameName: "",
      gameId: "",
      startsAt: new Date(Date.now() + HOUR_MS),
      linkLabel: "",
      linkUrl: "",
    });
  }, [conversations]);

  const closeSessionForm = useCallback(() => setSessionForm(null), []);

  return {
    sessionBusy,
    sessionForm,
    setSessionForm,
    invitingToSession,
    submitSession,
    handleSessionError,
    handleSchedule,
    inviteToSession,
    openSessionForm,
    closeSessionForm,
  };
}