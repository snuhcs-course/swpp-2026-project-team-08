// AI-generated with Claude Fable 5.2, 2026-11-30, reviewed by Luna Kim
// Changed: 필수 동의 이후에만 Telemetry를 켜고 화면 진입·앱 이탈을 기록

import { useGlobalSearchParams, useSegments } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { firebaseTelemetrySink } from '../data/device/firebaseTelemetry';
import {
  installTelemetrySink,
  setTelemetryAccess,
  trackTelemetryExit,
  trackTelemetryScreen,
} from '../data/device/telemetry';
import { telemetryScreenName } from '../rules/telemetry';
import { useAuth } from './AuthProvider';
import { useProfile } from './ProfileProvider';

installTelemetrySink(firebaseTelemetrySink);

/**
 * Collects usage events and crash reports only for a signed-in caregiver whose
 * profile carries the required privacy consent, and stops when that ends.
 */
export function TelemetryBoundary() {
  const auth = useAuth();
  const { status, profile } = useProfile();
  const segments = useSegments();
  const params = useGlobalSearchParams();
  const userId = auth.session?.user.id || null;
  const consented = !!userId && !!profile?.consent.accountPrivacy;
  // While the session or profile is still loading, keep the previous setting.
  const settled = auth.status === 'ready' && status !== 'loading';
  const screen = telemetryScreenName(segments, params);

  useEffect(() => {
    if (settled) setTelemetryAccess(consented ? userId : null);
  }, [settled, consented, userId]);

  useEffect(() => {
    if (settled && consented) trackTelemetryScreen(screen);
  }, [settled, consented, screen]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') trackTelemetryExit('left_app');
    });
    return () => subscription.remove();
  }, []);

  return null;
}
