import React from "react";
import { Pressable, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { useTranslation } from "react-i18next";
import CustomText from "@/src/components/CustomText";
import GameBottomSheet from "../GameBottomSheet";
import GamerAvatar from "../GamerAvatar";
type MemberProfile = { displayName?: string | null | undefined; photoURL?: string | null | undefined };
type Member = { uid: string; profile?: MemberProfile | undefined };

type Props = {
  visible: boolean;
  onClose: () => void;
  members: Member[];
  styles: {
    headerName: StyleProp<TextStyle>;
    groupMember: StyleProp<ViewStyle>;
    headerText: StyleProp<ViewStyle>;
    headerSubtitle: StyleProp<TextStyle>;
  };
};

export default function ChatMembersSheet({ visible, onClose, members, styles }: Props): React.ReactElement {
  const { t } = useTranslation();
  return (
    <GameBottomSheet visible={visible} onClose={onClose} name="ConversationMembersSheet" file="src/features/social/screens/ChatScreen.tsx">
      <CustomText style={styles.headerName}>{t("social.chats.members")}</CustomText>
      {members.map(({ uid: memberUid, profile }) => (
        <Pressable
          key={memberUid}
          style={({ pressed }) => [styles.groupMember, pressed && { opacity: 0.85 }]}
          onPress={onClose}
          android_ripple={{ color: "rgba(128,128,128,0.25)", borderless: false }}
          accessibilityRole="button"
        >
          <GamerAvatar photoURL={profile?.photoURL} size={38} />
          <View style={styles.headerText}>
            <CustomText style={styles.headerName}>{profile?.displayName ?? t("social.groups.fallback")}</CustomText>
            <CustomText style={styles.headerSubtitle}>{t("social.chats.member")}</CustomText>
          </View>
        </Pressable>
      ))}
    </GameBottomSheet>
  );
}
