import React, { memo, useMemo } from "react";
import type { ComponentType } from "react";
import { Pressable } from "react-native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import type { NativeStackNavigationOptions, NativeStackScreenProps } from "@react-navigation/native-stack";
import { CirclePlus } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import CustomText from "@/src/components/CustomText";
import { useThemeColors } from "@/src/hooks/useTheme";
import { GameDetailsScreen as GameDetails } from "@/src/features/games";
import {
  SettingsScreen,
  NotificationScreen as NotificationSettings,
  ProfileScreen as Profile,
  EditProfileScreen,
  LanguageSelectScreen as LanguageScreen,
  ThemeScreen,
  ContactScreen,
  BlockedUsersScreen,
} from "@/src/features/settings";
import PcSpecsScreen from "@/src/features/pcSpecs/screens/PcSpecsScreen";
import { UserGamesScreen, UserListsScreen } from "@/src/features/lists";
import { AchievementsScreen } from "@/src/features/gamification";
import AdminDashboardScreen from "@/src/features/admin/screens/AdminDashboardScreen";
import AdminUserDetailScreen from "@/src/features/admin/screens/AdminUserDetailScreen";
import { UserProfileScreen } from "@/src/features/social";
import type { SettingsStackParamList } from "../navigationTypes";
import { HIDDEN_HEADER_OPTIONS } from "../navigationOptions";

const SettingsStackNav = createNativeStackNavigator<SettingsStackParamList>();

const SettingsGameDetailsScreen = GameDetails as unknown as ComponentType<
  NativeStackScreenProps<SettingsStackParamList, "GameDetails">
>;
const SettingsUserGamesScreenTyped = UserGamesScreen as unknown as ComponentType<
  NativeStackScreenProps<SettingsStackParamList, "UserGamesScreen">
>;

function useSettingsHeaderOptions(): NativeStackNavigationOptions {
  const colors = useThemeColors();
  return useMemo(
    () => ({
      headerStyle: { backgroundColor: colors.background },
      headerTintColor: colors.text,
      headerTitle: ({ children }: { children: string }) => (
        <CustomText style={{ fontSize: 18, fontWeight: "bold", color: colors.text }}>
          {children}
        </CustomText>
      ),
      animation: "slide_from_right",
      freezeOnBlur: true,
    }),
    [colors],
  );
}

export const SettingsStack = memo(() => {
  const { t } = useTranslation();
  const settingsHeaderOptions = useSettingsHeaderOptions();
  const colors = useThemeColors();
  const screenTitles = useMemo(
    () => ({
      notificationSettings: { title: t("navigation.titles.notificationSettings") },
      profile: { title: t("navigation.titles.profile") },
      editProfile: { title: t("navigation.titles.accountSettings") },
      userGames: { title: t("navigation.titles.gamesList") },
      language: { title: t("settings.menu.changeLanguage") },
      theme: { title: t("settings.theme.title") },
      contact: { title: t("settings.contact.title") },
      userLists: { title: t("navigation.titles.myLists") },
      achievements: { title: t("gamification.achievementsTitle") },
      pcSpecs: { title: t("navigation.titles.pcSpecs") },
      userProfile: { title: t("social.profile.title") },
      blockedUsers: { title: t("social.blockedUsers.title") },
      adminDashboard: { title: t("navigation.titles.adminDashboard") },
      adminUserDetail: { title: t("navigation.titles.adminUserDetail") },
    }),
    [t],
  );

  return (
    <SettingsStackNav.Navigator id="SettingsStack" screenOptions={settingsHeaderOptions}>
      <SettingsStackNav.Screen name="SettingsScreen" component={SettingsScreen} options={HIDDEN_HEADER_OPTIONS} />
      <SettingsStackNav.Screen name="NotificationSettings" component={NotificationSettings} options={screenTitles.notificationSettings} />
      <SettingsStackNav.Screen name="Profile" component={Profile} options={screenTitles.profile} />
      <SettingsStackNav.Screen name="EditProfile" component={EditProfileScreen} options={screenTitles.editProfile} />
      <SettingsStackNav.Screen name="UserProfile" component={UserProfileScreen} options={screenTitles.userProfile} />
      <SettingsStackNav.Screen
        name="UserGamesScreen"
        component={SettingsUserGamesScreenTyped}
        options={({ navigation: nav, route }) => ({
          title: (route.params as { listName?: string } | undefined)?.listName ?? screenTitles.userGames.title,
          headerRight: () => (
            <Pressable
              onPress={() => nav.getParent()?.navigate("Games")}
              style={({ pressed }) => [{ marginRight: 4, padding: 10, minWidth: 48, minHeight: 48, alignItems: "center", justifyContent: "center" }, pressed && { opacity: 0.85 }]}
              android_ripple={{ color: "rgba(128,128,128,0.25)", borderless: false }}
              accessibilityRole="button"
              accessibilityLabel={t("lists.addGame")}
            >
              <CirclePlus size={28} color={colors.text} />
            </Pressable>
          ),
        })}
      />
      <SettingsStackNav.Screen name="LanguageScreen" component={LanguageScreen} options={screenTitles.language} />
      <SettingsStackNav.Screen name="ThemeScreen" component={ThemeScreen} options={screenTitles.theme} />
      <SettingsStackNav.Screen name="GameDetails" component={SettingsGameDetailsScreen} options={HIDDEN_HEADER_OPTIONS} />
      <SettingsStackNav.Screen name="ContactScreen" component={ContactScreen} options={screenTitles.contact} />
      <SettingsStackNav.Screen name="UserListsScreen" component={UserListsScreen} options={screenTitles.userLists} />
      <SettingsStackNav.Screen name="Achievements" component={AchievementsScreen} options={screenTitles.achievements} />
      <SettingsStackNav.Screen name="PcSpecsScreen" component={PcSpecsScreen} options={screenTitles.pcSpecs} />
      <SettingsStackNav.Screen name="BlockedUsersScreen" component={BlockedUsersScreen} options={screenTitles.blockedUsers} />
      <SettingsStackNav.Screen name="AdminDashboard" component={AdminDashboardScreen} options={screenTitles.adminDashboard} />
      <SettingsStackNav.Screen name="AdminUserDetail" component={AdminUserDetailScreen} options={screenTitles.adminUserDetail} />
    </SettingsStackNav.Navigator>
  );
});
SettingsStack.displayName = "SettingsStack";
