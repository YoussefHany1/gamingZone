import React, { memo } from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { LoginScreen, RegisterScreen, ForgotPasswordScreen } from "@/src/features/auth";
import type { AuthStackParamList } from "../navigationTypes";
import { HIDDEN_HEADER_OPTIONS } from "../navigationOptions";

const AuthStackNav = createNativeStackNavigator<AuthStackParamList>();

export const AuthStack = memo(() => (
  <AuthStackNav.Navigator id="AuthStack" screenOptions={HIDDEN_HEADER_OPTIONS}>
    <AuthStackNav.Screen name="Register" component={RegisterScreen} />
    <AuthStackNav.Screen name="Login" component={LoginScreen} />
    <AuthStackNav.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
  </AuthStackNav.Navigator>
));
AuthStack.displayName = "AuthStack";
