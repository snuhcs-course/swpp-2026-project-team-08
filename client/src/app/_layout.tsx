// AI-generated with Grok 4.6, 2026-10-15, reviewed by Doyeon Kim
// Changed: 식사 기록·로그인 기능 추가
// AI-generated with GPT-6, 2026-10-17, reviewed by Haechan Jung
// Changed: 추천 카드·저장된 추천 기능 추가
// AI-generated with Claude Fable 5.2, 2026-11-30, reviewed by Luna Kim
// Changed: Telemetry 경계 컴포넌트 연결
// AI-generated with GPT-6, 2026-12-02, reviewed by Haechan Jung
// Changed: 앱 전체 요청 실패 Alert와 공통 QueryClient 연결

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { Inter_400Regular, Inter_500Medium, Inter_700Bold, Inter_800ExtraBold } from '@expo-google-fonts/inter';
import { Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold } from '@expo-google-fonts/poppins';
import { StyleSheet, View } from 'react-native';
import { QueryClientProvider } from '@tanstack/react-query';
import { createAppQueryClient } from '../data/queries/createAppQueryClient';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { OnboardingProvider } from '../features/onboarding/OnboardingProvider';
import { AuthProvider } from '../providers/AuthProvider';
import { ProfileProvider } from '../providers/ProfileProvider';
import { FontReadyContext } from '../components/FontReadyContext';
import { QueryScopeBoundary } from '../providers/QueryScopeBoundary';
import { TelemetryBoundary } from '../providers/TelemetryBoundary';
import { RequestFailureAlerts } from '../providers/RequestFailureAlerts';
import { colors } from '../util/colors';

const queryClient = createAppQueryClient();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular, Inter_500Medium, Inter_700Bold, Inter_800ExtraBold,
    Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold,
  });
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <FontReadyContext.Provider value={fontsLoaded || !!fontError}>
          <AuthProvider>
            <ProfileProvider>
              <RequestFailureAlerts />
              <QueryScopeBoundary />
              <TelemetryBoundary />
              <OnboardingProvider>
                <View style={styles.root}>
                  <StatusBar style="dark" />
                  <Stack screenOptions={{ headerShown: false, animation: 'none', contentStyle: { backgroundColor: colors.onboardingBackground } }}>
                    <Stack.Screen name="(main)" options={{ animation: 'none' }} />
                  </Stack>
                  {!fontsLoaded && !fontError && <View style={styles.fontGate} />}
                </View>
              </OnboardingProvider>
            </ProfileProvider>
          </AuthProvider>
        </FontReadyContext.Provider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.onboardingBackground },
  fontGate: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.onboardingBackground },
});
