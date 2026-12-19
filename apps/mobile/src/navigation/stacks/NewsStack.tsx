import React, { memo } from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { NewsScreen, NewsDetailsScreen as NewsDetails } from "@/src/features/news";
import type { NewsStackParamList } from "../navigationTypes";
import { HIDDEN_HEADER_OPTIONS } from "../navigationOptions";

const NewsStackNav = createNativeStackNavigator<NewsStackParamList>();

export const NewsStack = memo(() => (
  <NewsStackNav.Navigator id="NewsStack" screenOptions={HIDDEN_HEADER_OPTIONS}>
    <NewsStackNav.Screen name="NewsScreen" component={NewsScreen} />
    <NewsStackNav.Screen name="NewsDetails" component={NewsDetails} />
  </NewsStackNav.Navigator>
));
NewsStack.displayName = "NewsStack";
