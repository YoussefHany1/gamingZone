import React, { useCallback } from "react";
import { Platform, ScrollView, KeyboardAvoidingView } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useThemeStyles } from "@/src/hooks/useThemeStyles";
import { useBottomInset } from "@/src/hooks/useBottomInset";
import ContactEmailField from "../components/contact/ContactEmailField";
import ContactSubmitButton from "../components/contact/ContactSubmitButton";
import FeedbackMessageField from "../components/contact/FeedbackMessageField";
import FeedbackTypeSelector from "../components/contact/FeedbackTypeSelector";
import { useContactForm } from "../hooks/useContactForm";

type RootStackParamList = { ContactScreen: undefined };
type NavProps = NativeStackScreenProps<RootStackParamList, "ContactScreen">;
type Props = { navigation: NavProps["navigation"]; route: NavProps["route"]; onClose?: never } | { onClose: () => void; navigation?: never; route?: never };

const ContactScreen = (props: Props): React.ReactElement => {
  const bottomInset = useBottomInset();
  const styles = useThemeStyles(
    (c) => ({
      container: { flex: 1, backgroundColor: c.background, paddingBottom: bottomInset },
      scrollContent: { padding: 20 },
    }),
    [bottomInset],
  );

  const goBack = useCallback((): void => {
    if ("onClose" in props) {
      props.onClose();
      return;
    }
    props.navigation.goBack();
  }, [props]);

  const { type, setType, message, setMessage, email, setEmail, isSending, submit } =
    useContactForm(goBack);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <FeedbackTypeSelector value={type} onChange={setType} />
        <FeedbackMessageField value={message} onChangeText={setMessage} />
        <ContactEmailField value={email} onChangeText={setEmail} />
        <ContactSubmitButton isSending={isSending} onPress={submit} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

export default ContactScreen;
