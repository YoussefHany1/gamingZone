import React, { memo } from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useTranslation } from "react-i18next";
import { ChatScreen, SocialScreen, UserProfileScreen } from "@/src/features/social";
import type { SocialStackParamList } from "../navigationTypes";
import { HIDDEN_HEADER_OPTIONS } from "../navigationOptions";

const SocialStackNav = createNativeStackNavigator<SocialStackParamList>();

export const SocialStack = memo(() => {
  const { t } = useTranslation();
  return (
    <SocialStackNav.Navigator id="SocialStack" screenOptions={HIDDEN_HEADER_OPTIONS}>
      <SocialStackNav.Screen name="SocialScreen" component={SocialScreen} />
      <SocialStackNav.Screen name="ChatScreen" component={ChatScreen} />
      <SocialStackNav.Screen
        name="UserProfile"
        component={UserProfileScreen}
        options={{ title: t("social.profile.title"), headerShown: true }}
      />
    </SocialStackNav.Navigator>
  );
});
SocialStack.displayName = "SocialStack";
