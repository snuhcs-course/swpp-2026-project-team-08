// AI-generated with Grok 4.6, 2026-10-17, reviewed by Doyeon Kim
// Changed: 마이페이지·자녀 프로필 추가
// AI-generated with GPT-6, 2026-11-03, reviewed by Haechan Jung
// Changed: 언어 전환을 유지하고 시작 언어를 영어로 설정
// AI-generated with GPT-6, 2026-12-01, reviewed by Haechan Jung
// Changed: 자동 조회 안내 제외·오프라인 프로필 복원·저장 정보 없이 온보딩 허용

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { fromOnboardingResponse, readOnboarding, writeOnboarding } from '../data/api/onboardingApi';
import { saveLanguage } from '../data/storage/languageStorage';
import { ApiError, isConnectionError, type RequestFailureOptions } from '../data/network/apiClient';
import { clearProfile, readCachedOnboarding, saveIncompleteOnboarding, saveProfile } from '../data/storage/profileStorage';
import type { ChildProfile, Language } from '../types/profile';
import { useAuth } from './AuthProvider';

type ProfileContextValue = {
  status: 'loading' | 'ready' | 'error';
  profile: ChildProfile | null;
  language: Language;
  connectionFailed: boolean;
  retryLoad: () => Promise<void>;
  commitProfile: (value: ChildProfile) => Promise<void>;
  wipeProfile: () => Promise<void>;
  changeLanguage: (value: Language) => Promise<void>;
};

const ProfileContext = createContext<ProfileContextValue | null>(null);

type ProfileState = {
  userId: string | null;
  status: ProfileContextValue['status'];
  // undefined는 아직 불러오지 않은 값, null은 온보딩 미완료다.
  profile: ChildProfile | null | undefined;
  connectionFailed: boolean;
};

export function ProfileProvider({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const { signOut } = auth;
  const user = auth.session?.user ?? null;
  const userId = user?.id ?? null;
  const [state, setState] = useState<ProfileState>({
    userId: null, status: 'loading', profile: undefined, connectionFailed: false,
  });
  const [language, setLanguage] = useState<Language>('en');
  const languageQueue = useRef<Promise<void>>(Promise.resolve());
  const mounted = useRef(false);
  const loadSequence = useRef(0);

  const load = useCallback(async (options?: RequestFailureOptions) => {
    if (auth.status === 'loading') return;
    const sequence = ++loadSequence.current;
    setState(current => ({
      userId, status: 'loading', connectionFailed: false,
      profile: current.userId === userId ? current.profile : undefined,
    }));
    try {
      if (!user) {
        if (mounted.current && sequence === loadSequence.current) {
          setState({ userId: null, status: 'ready', profile: null, connectionFailed: false });
        }
        return;
      }
      const response = await readOnboarding(options);
      const next = fromOnboardingResponse(response, user);
      if (!mounted.current || sequence !== loadSequence.current) return;
      setState({ userId: user.id, status: 'ready', profile: next, connectionFailed: false });
      await (next ? saveProfile(next) : saveIncompleteOnboarding(user.id)).catch(() => undefined);
    } catch (error) {
      if (!mounted.current || sequence !== loadSequence.current) return;
      if (error instanceof ApiError && error.status === 401) {
        await signOut();
        return;
      }
      if (isConnectionError(error) && user) {
        const cached = await readCachedOnboarding(user.id).catch(() => null);
        if (!mounted.current || sequence !== loadSequence.current) return;
        setState(current => {
          if (current.userId === user.id && current.profile !== undefined) {
            return { ...current, status: 'ready', connectionFailed: false };
          }
          if (cached === 'account-mismatch') {
            return { userId: user.id, status: 'error', profile: undefined, connectionFailed: true };
          }
          return { userId: user.id, status: 'ready', profile: cached?.profile ?? null, connectionFailed: false };
        });
        return;
      }
      if (mounted.current && sequence === loadSequence.current) {
        setState(current => ({ ...current, status: 'error', connectionFailed: isConnectionError(error) }));
      }
    }
  }, [auth.status, signOut, user, userId]);
  const retryLoad = useCallback(() => {
    return load();
  }, [load]);
  useEffect(() => {
    mounted.current = true;
    let active = true;
    if (auth.status === 'ready') {
      void Promise.resolve().then(() => { if (active) void load({ notifyFailure: false }); });
    }
    return () => { active = false; mounted.current = false; loadSequence.current += 1; };
  }, [auth.status, load]);

  const commitProfile = useCallback(async (value: ChildProfile) => {
    if (!user) throw new Error('Auth session is missing');
    const response = await writeOnboarding(value);
    const next = fromOnboardingResponse(response, user);
    if (!next) throw new Error('Onboarding response has no profile');
    setState({ userId: user.id, status: 'ready', profile: next, connectionFailed: false });
    await saveProfile(next).catch(() => undefined);
  }, [user]);
  const wipeProfile = useCallback(async () => {
    await clearProfile();
    setState(current => ({ ...current, profile: null }));
  }, []);
  const changeLanguage = useCallback((value: Language) => {
    const next = languageQueue.current.catch(() => undefined).then(() => saveLanguage(value));
    languageQueue.current = next;
    return next.then(() => setLanguage(value));
  }, []);

  const status = auth.status === 'loading' || state.userId !== userId ? 'loading' : state.status;
  const profile = state.userId === userId && state.profile && user
    ? { ...state.profile, caregiverName: user.fullName, caregiverEmail: user.email }
    : null;

  return (
    <ProfileContext.Provider value={{ status, profile, language, connectionFailed: state.connectionFailed, retryLoad, commitProfile, wipeProfile, changeLanguage }}>
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile() {
  const context = useContext(ProfileContext);
  if (!context) throw new Error('ProfileProvider is missing');
  return context;
}
