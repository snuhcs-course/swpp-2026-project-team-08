// AI-generated with GPT-6, 2026-11-26, reviewed by Seoyeon Heo
// Changed: Safe Food 기능 제거
// AI-generated with Grok 4.6, 2026-10-17, reviewed by Doyeon Kim
// Changed: 마이페이지·자녀 프로필 추가
// AI-generated with Claude Sonnet 5.5, 2026-11-02, reviewed by Jaemin Kim
// Changed: 채식 제한 필드가 없는 예전 프로필 캐시 거부
// AI-generated with GPT-6, 2026-11-15, reviewed by Haechan Jung
// Changed: 프로필 음식 없음 상태 유효성 확인
// AI-generated with GPT-6, 2026-12-01, reviewed by Haechan Jung
// Changed: 온보딩 저장 정보 복원과 계정 불일치 구분

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ChildProfile } from '../../types/profile';

const PROFILE_KEY = 'nurturebites.profile.v1';

function parseProfile(parsed: unknown): ChildProfile {
  if (!parsed || typeof parsed !== 'object') throw new Error('Invalid profile');
  const profile = parsed as Record<string, unknown>;
  if (typeof profile.id !== 'string' || typeof profile.caregiverName !== 'string'
    || typeof profile.caregiverEmail !== 'string' || typeof profile.childName !== 'string'
    || typeof profile.ageRange !== 'string' || typeof profile.updatedAt !== 'string'
    || !Array.isArray(profile.allergies) || !Array.isArray(profile.restrictions)
    || !Array.isArray(profile.vegetarianRestrictions)) throw new Error('Invalid profile');
  return parsed as ChildProfile;
}

async function readStoredProfile(): Promise<unknown> {
  const value = await AsyncStorage.getItem(PROFILE_KEY);
  return value ? JSON.parse(value) as unknown : null;
}

function isIncomplete(value: unknown): value is { userId: string; profile: null } {
  return !!value && typeof value === 'object' && 'userId' in value
    && typeof value.userId === 'string' && 'profile' in value && value.profile === null;
}

export async function readProfile(): Promise<ChildProfile | null> {
  const value = await readStoredProfile();
  return value === null || isIncomplete(value) ? null : parseProfile(value);
}

export async function readCachedOnboarding(userId: string): Promise<{ profile: ChildProfile | null } | 'account-mismatch' | null> {
  const value = await readStoredProfile();
  if (value === null) return null;
  if (isIncomplete(value)) return value.userId === userId ? { profile: null } : 'account-mismatch';
  if (typeof value === 'object' && 'id' in value && typeof value.id === 'string'
    && value.id !== userId) return 'account-mismatch';
  const profile = parseProfile(value);
  if (!profile.childName.trim() || !profile.ageRange
    || profile.consent?.accountPrivacy !== true || profile.consent?.photoAnalysis !== true
    || !profile.allergies.length) return null;
  return { profile };
}

export async function saveIncompleteOnboarding(userId: string): Promise<void> {
  await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify({ userId, profile: null }));
}

export async function saveProfile(profile: ChildProfile): Promise<void> {
  await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
}

export async function clearProfile(): Promise<void> {
  await AsyncStorage.removeItem(PROFILE_KEY);
}
