// AI-generated with GPT-6, 2026-11-30, reviewed by Haechan Jung
// Changed: 공통 연결 실패 화면과 선택적 재시도 버튼

import { Feather } from '@expo/vector-icons';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Language } from '../types/profile';
import { colors } from '../util/colors';
import { fonts } from '../util/fonts';
import { copyFor } from '../util/strings';
import { AppButton } from './AppButton';

type Props = {
  language: Language;
  onRetry?: () => void;
  retrying?: boolean;
};

export function ConnectionErrorView({ language, onRetry, retrying = false }: Props) {
  const copy = copyFor(language);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.panel}>
        <View style={styles.icon} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Feather name="wifi-off" size={32} color={colors.homePrimary} />
        </View>
        <Text accessibilityRole="header" style={styles.title}>{copy.connectionError.title}</Text>
        <Text style={styles.message}>{copy.connectionError.message}</Text>
        {onRetry && (
          <AppButton
            variant="suggestion"
            label={retrying ? copy.connectionError.retrying : copy.common.retry}
            onPress={onRetry}
            disabled={retrying}
            icon={retrying ? <ActivityIndicator color={colors.homeMuted} /> : undefined}
            style={styles.retry}
          />
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.homeBackground },
  content: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  panel: { width: '100%', maxWidth: 400, alignItems: 'center' },
  icon: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.homeSelected, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  title: { fontFamily: fonts.poppinsSemiBold, fontSize: 22, lineHeight: 32, color: colors.homeText, textAlign: 'center' },
  message: { fontFamily: fonts.interRegular, fontSize: 16, lineHeight: 24, color: colors.homeMuted, textAlign: 'center', marginTop: 8 },
  retry: { alignSelf: 'stretch', marginTop: 24 },
});
