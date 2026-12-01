// AI-generated with GPT-6, 2026-12-02, reviewed by Haechan Jung
// Changed: 기기 저장 확인·수동 제출 화면의 공통 헤더와 스크롤 틀

import type { ReactNode } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Language } from '../types/profile';
import { colors } from '../util/colors';
import { copyFor } from '../util/strings';
import { AppHeader, topBarStyles } from './AppHeader';

export function DeviceSavedLayout({ title, language, saving, onBack, children }: {
  title: string; language: Language; saving: boolean; onBack: () => void; children: ReactNode;
}) {
  return <SafeAreaView style={styles.root} edges={['top', 'bottom']}>
    <AppHeader title={title} backLabel={copyFor(language).common.back} onBack={onBack} disabled={saving} />
    <ScrollView contentContainerStyle={styles.content}>{children}</ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.homeBackground },
  content: { ...topBarStyles.content, paddingBottom: 14, gap: 10, flexGrow: 1 },
});
