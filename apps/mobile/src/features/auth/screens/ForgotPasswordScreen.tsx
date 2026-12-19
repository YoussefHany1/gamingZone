import React, { memo } from "react";
import CustomText from "@/src/components/CustomText";
import {
  View,
  ScrollView,
  KeyboardAvoidingView,
  Keyboard,
  TouchableWithoutFeedback,
  Platform,
} from "react-native";
import { ImageBackground } from "expo-image";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTranslation } from "react-i18next";
import { useThemeStyles } from "@/src/hooks/useThemeStyles";
import AuthLogo from "../components/AuthLogo";
import AuthPrimaryButton from "../components/AuthPrimaryButton";
import AuthOutlineButton from "../components/AuthOutlineButton";
import AuthEmailInput from "../components/AuthEmailInput";
import { useForgotPasswordForm } from "../hooks/useForgotPasswordForm";
import type { AuthScreenProps } from "../types";

const ForgotPasswordScreen: React.FC<AuthScreenProps<"ForgotPassword">> = memo(
  ({ navigation }) => {
    const { t } = useTranslation();
    const { email, setEmail, error, markTouched, loading, handleResetPassword, handleGoBack } =
      useForgotPasswordForm({ navigation });

    const styles = useThemeStyles((c) => ({
      background: {
        flex: 1,
        width: "100%",
        height: "100%",
        backgroundColor: c.background,
      },
      keyboardView: { flex: 1 },
      container: { flexGrow: 1, justifyContent: "center", padding: 20 },
      innerContent: { flex: 1, justifyContent: "center" },
      emailInput: { marginBottom: 25 },
      title: {
        fontSize: 22,
        fontWeight: "bold",
        color: c.text,
        textAlign: "center",
        marginBottom: 20,
      },
      sendButton: {
        marginBottom: 20,
        marginHorizontal: 10,
      },
    }));

    return (
      <ImageBackground
        source={require("@/assets/background.webp")}
        style={styles.background}
        contentFit="cover"
        cachePolicy="memory-disk"
      >
        {/* Android relies on `adjustResize`; pair with padding behavior. */}
        <KeyboardAvoidingView
          style={styles.keyboardView}
          behavior={Platform.OS === "android" ? "padding" : undefined}
        >
          <SafeAreaView style={styles.keyboardView}>
            <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
              <ScrollView
                contentContainerStyle={styles.container}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                <View style={styles.innerContent}>
                  <AuthLogo size={250} />

                  <CustomText style={styles.title}>
                    {t("auth.forgotPassword.title")}
                  </CustomText>

                  <AuthEmailInput
                    placeholder={t("auth.emailPlaceholder")}
                    value={email}
                    onChangeText={setEmail}
                    onBlur={markTouched}
                    error={error}
                    autoComplete="email"
                    textContentType="emailAddress"
                    returnKeyType="go"
                    onSubmitEditing={handleResetPassword}
                    containerStyle={styles.emailInput}
                  />

                  <AuthPrimaryButton
                    label={t("auth.forgotPassword.sendButton")}
                    onPress={handleResetPassword}
                    loading={loading}
                    disabled={loading}
                    accessibilityHint={t("auth.a11y.sendResetHint")}
                    containerStyle={styles.sendButton}
                  />

                  <AuthOutlineButton
                    label={t("auth.forgotPassword.backToLogin")}
                    onPress={handleGoBack}
                    accessibilityHint={t("auth.a11y.backToLoginHint")}
                  />
                </View>
              </ScrollView>
            </TouchableWithoutFeedback>
          </SafeAreaView>
        </KeyboardAvoidingView>
      </ImageBackground>
    );
  },
);

ForgotPasswordScreen.displayName = "ForgotPasswordScreen";

export default ForgotPasswordScreen;
