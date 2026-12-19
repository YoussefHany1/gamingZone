import { useEffect } from "react";
import { runAfterInteractions } from "@/src/utils/runAfterInteractions";
import messaging from "@react-native-firebase/messaging";
import auth from "@react-native-firebase/auth";
import type { FirebaseMessagingTypes } from "@react-native-firebase/messaging";
import * as Notifications from "expo-notifications";
import type { FirebaseAuthTypes } from "@react-native-firebase/auth";
import { useTranslation } from "react-i18next";
import NotificationService from "@/src/services/notificationService";
import { SESSION_REMINDERS_CHANNEL_ID } from "@/src/features/social/lib/sessionReminderScheduler";
import { DARK_COLORS } from "../constants/colors";
import { logger } from "@/src/lib/logger";

/**
 * Handles all FCM setup for the authenticated user:
 *   - Creates/updates the Android notification channels (news, social, session reminders)
 *   - Requests permission
 *   - Saves / refreshes the FCM token in Firestore
 *   - Syncs topic subscriptions from stored preferences
 *   - Presents foreground messages as local Expo notifications
 */

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const NEWS_CHANNEL_ID = "news_notifications" as const;
const SOCIAL_CHANNEL_ID = "social_notifications" as const;
// Created here; consumed by the local session-reminder scheduler (see
// sessionReminderScheduler.ts) so reminders have independent OS-level controls.

/**
 * Channel *id* is fixed at module scope, but the display name follows the
 * active language — Android updates an existing channel's name when it is
 * re-submitted with the same id, so a language switch refreshes the label.
 */
function useNewsChannelName(): string {
  const { t } = useTranslation();
  return t("notifications.newsChannelName");
}

/**
 * Like the news channel name above, the reminders channel display name
 * follows the active language; including it in the setup effect's deps is
 * what re-creates the channel on a language switch.
 */
function useSessionRemindersChannelName(): string {
  const { t } = useTranslation();
  return t("notifications.sessionRemindersChannelName");
}

// `name` is omitted from the base: it is supplied per-call from i18n.
const NEWS_CHANNEL_BASE: Omit<Notifications.NotificationChannelInput, "name"> = {
  importance: Notifications.AndroidImportance.MAX,
  vibrationPattern: [0, 250, 250, 250],
  // Brand color for the LED — intentionally not themed, since the channel is
  // created once at the OS level and reused regardless of the app's palette.
  lightColor: DARK_COLORS.textMuted,
  lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  enableVibrate: true,
  enableLights: true,
  showBadge: true,
  bypassDnd: false,
};

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type Unsubscribe = () => void;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Extracts the notification image URL from the remote message, checking
 * Android-specific fields, then the generic notification object, then data.
 */
function extractImageUrl(
  remoteMessage: FirebaseMessagingTypes.RemoteMessage,
): string | undefined {
  return (
    (remoteMessage.notification?.android as { imageUrl?: string } | undefined)
      ?.imageUrl ?? (remoteMessage.data?.["thumbnail"] as string | undefined)
  );
}

// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

const useNotifications = (user: FirebaseAuthTypes.User | null | undefined): void => {
  const newsChannelName = useNewsChannelName();
  const sessionRemindersChannelName = useSessionRemindersChannelName();
  const { i18n, t } = useTranslation();

  const uid = user && !user.isAnonymous ? user.uid : undefined;
  const isAnonymous = user?.isAnonymous ?? false;

  // ---------------------------------------------------------------------------
  // Effect A — Android channel display names follow the active language.
  // Re-submitting a channel with the same id updates its name on Android, so
  // this only needs to run when channel names / language change. It never
  // touches Firestore or FCM.
  // ---------------------------------------------------------------------------
  useEffect(() => {
    const setupChannels = async (): Promise<void> => {
      try {
        await Notifications.setNotificationChannelAsync(NEWS_CHANNEL_ID, {
          ...NEWS_CHANNEL_BASE,
          name: newsChannelName,
        });
        await Notifications.setNotificationChannelAsync(SOCIAL_CHANNEL_ID, {
          ...NEWS_CHANNEL_BASE,
          name: t("notifications.socialChannelName"),
        });
        await Notifications.setNotificationChannelAsync(SESSION_REMINDERS_CHANNEL_ID, {
          ...NEWS_CHANNEL_BASE,
          name: sessionRemindersChannelName,
        });
      } catch (error) {
        logger.error("[useNotifications] Channel setup error:", error);
      }
    };
    setupChannels();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newsChannelName, sessionRemindersChannelName]);

  // ---------------------------------------------------------------------------
  // Effect B — Auth-bound session work: permission, token registration,
  // preference sync, and token-refresh listener. Anchored solely to uid (set
  // only for signed-in, non-anonymous users) so a language change does not
  // re-request permission, re-save the token, or re-sync preferences.
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (!uid) return;

    let cancelled = false;
    let unsubscribeOnMessage: Unsubscribe | undefined;
    let unsubscribeTokenRefresh: Unsubscribe | undefined;

    /**
     * True while `user` is still the signed-in (non-anonymous) Firebase user.
     * Guards every async step so a logout mid-setup can never fire Firestore
     * requests with a stale uid / mismatched auth token.
     */
    const isSessionValid = (): boolean => {
      const currentUser = auth().currentUser;
      return !!currentUser && !currentUser.isAnonymous && currentUser.uid === uid;
    };

    const setup = async (): Promise<void> => {
      try {
        const authStatus = await messaging().requestPermission();
        const isAuthorized =
          authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
          authStatus === messaging.AuthorizationStatus.PROVISIONAL;

        if (!isAuthorized) return;

        // Bail out if the session changed while requesting permission.
        if (cancelled || !isSessionValid()) return;

        // Register token and sync topic subscriptions with stored preferences.
        const token = await messaging().getToken();
        if (cancelled || !isSessionValid()) return;
        await NotificationService.saveFCMToken(uid, token);
        if (cancelled || !isSessionValid()) return;
        await NotificationService.saveUserLanguage(uid, i18n.language);

        const preferences = await NotificationService.getUserPreferences(uid);
        if (cancelled || !isSessionValid()) return;
        await NotificationService.syncUserPreferences(uid, preferences);
        if (cancelled || !isSessionValid()) return;

        // Keep the stored token current when FCM rotates it.
        unsubscribeTokenRefresh = messaging().onTokenRefresh(async (newToken: string) => {
          if (cancelled || !isSessionValid()) return;
          await NotificationService.saveFCMToken(uid, newToken);
        });

        // Foreground message presentation — skips data-only messages.
        unsubscribeOnMessage = messaging().onMessage(
          async (remoteMessage: FirebaseMessagingTypes.RemoteMessage) => {
            if (cancelled || !isSessionValid()) return;
            try {
              const title =
                remoteMessage.notification?.title ??
                (remoteMessage.data?.["title"] as string | undefined);

              // Skip data-only messages without a visible title.
              if (!title) return;

              const body =
                remoteMessage.notification?.body ??
                (remoteMessage.data?.["body"] as string | undefined) ??
                "";

              const imageUrl = extractImageUrl(remoteMessage);

              await Notifications.scheduleNotificationAsync({
                content: {
                  title,
                  body,
                  data: (remoteMessage.data as Record<string, unknown>) ?? {},
                  sound: true,
                  badge: 1,
                  categoryIdentifier: NEWS_CHANNEL_ID,
                  ...(imageUrl && {
                    attachments: [
                      {
                        url: imageUrl,
                        identifier: "news-image",
                        type: "image",
                        typeHint: "image",
                      },
                    ],
                  }),
                },
                trigger: null,
              });
            } catch (err) {
              logger.error(
                "[useNotifications] Failed to present foreground notification:",
                err,
              );
            }
          },
        );
      } catch (error) {
        logger.error("[useNotifications] FCM setup error:", error);
      }
    };

    // Defer until after startup interactions so it doesn't compete with first render.
    const task = runAfterInteractions(() => {
      setup();
    });

    return () => {
      cancelled = true;
      task.cancel();
      unsubscribeOnMessage?.();
      unsubscribeTokenRefresh?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  // ---------------------------------------------------------------------------
  // Effect C — Foreground message listener is cheap and independent of
  // Firestore/FCM sync, so it is owned by the auth-bound effect above (same
  // lifecycle/cleanup). Guests keep foreground presentation while skipping
  // the Effect B sync path entirely.
  // ---------------------------------------------------------------------------
  useEffect(() => {
    if (!user || !isAnonymous) return;

    let cancelled = false;

    const unsubscribeOnMessage = messaging().onMessage(
      async (remoteMessage: FirebaseMessagingTypes.RemoteMessage) => {
        if (cancelled) return;
        try {
          const title =
            remoteMessage.notification?.title ??
            (remoteMessage.data?.["title"] as string | undefined);

          // Skip data-only messages without a visible title.
          if (!title) return;

          const body =
            remoteMessage.notification?.body ??
            (remoteMessage.data?.["body"] as string | undefined) ??
            "";

          const imageUrl = extractImageUrl(remoteMessage);

          await Notifications.scheduleNotificationAsync({
            content: {
              title,
              body,
              data: (remoteMessage.data as Record<string, unknown>) ?? {},
              sound: true,
              badge: 1,
              categoryIdentifier: NEWS_CHANNEL_ID,
              ...(imageUrl && {
                attachments: [
                  {
                    url: imageUrl,
                    identifier: "news-image",
                    type: "image",
                    typeHint: "image",
                  },
                ],
              }),
            },
            trigger: null,
          });
        } catch (err) {
          logger.error(
            "[useNotifications] Failed to present foreground notification:",
            err,
          );
        }
      },
    );

    return () => {
      cancelled = true;
      unsubscribeOnMessage();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);
};

export default useNotifications;
