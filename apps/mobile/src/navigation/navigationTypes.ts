import type { NavigatorScreenParams } from "@react-navigation/native";
import type { GamingEvent } from "@/src/types/sharedTypes";

export type HomeStackParamList = {
  HomeScreen: undefined;
  NewsDetails: { id: string } | undefined;
  AIChatScreen: undefined;
  EventDetailsScreen: { event: GamingEvent };
  GameDetails: { gameID: number | string; claimUrl?: string; store?: string };
};

export type NewsStackParamList = {
  NewsScreen: undefined;
  NewsDetails: { id: string } | undefined;
};

export type GamesStackParamList = {
  GamesScreen: { focusSearch?: number } | undefined;
  GameDetails: { gameID: number | string; claimUrl?: string; store?: string };
  GameNewsScreen: { gameName?: string; apiUrl?: string; source?: string } | undefined;
};

export type SettingsStackParamList = {
  SettingsScreen: undefined;
  NotificationSettings: undefined;
  Profile: undefined;
  EditProfile: undefined;
  UserProfile: { uid?: string; handle?: string } | undefined;
  UserGamesScreen: { listId: string; listName: string; ownerId?: string };
  LanguageScreen: undefined;
  ThemeScreen: undefined;
  GameDetails: { gameID: number | string; claimUrl?: string; store?: string };
  ContactScreen: undefined;
  UserListsScreen: { ownerId?: string } | undefined;
  Achievements: undefined;
  PcSpecsScreen: undefined;
  BlockedUsersScreen: undefined;
  AdminDashboard: undefined;
  AdminUserDetail: { uid: string };
};

export type MainTabParamList = {
  Home: undefined;
  News: NavigatorScreenParams<NewsStackParamList> | undefined;
  Games: undefined;
  Settings: NavigatorScreenParams<SettingsStackParamList> | undefined;
  Social: NavigatorScreenParams<SocialStackParamList> | undefined;
};

export type RootStackParamList = {
  MainApp: NavigatorScreenParams<MainTabParamList> | undefined;
  Auth: NavigatorScreenParams<AuthStackParamList> | undefined;
};

export type AuthStackParamList = {
  Register: undefined;
  Login: undefined;
  ForgotPassword: undefined;
};

export type SocialStackParamList = {
  SocialScreen: undefined;
  ChatScreen: { conversationId: string };
  UserProfile: { uid?: string; handle?: string } | undefined;
};