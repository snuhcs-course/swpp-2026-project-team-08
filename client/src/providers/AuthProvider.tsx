// AI-generated with Grok 4.6, 2026-10-15, reviewed by Doyeon Kim
// Changed: 식사 기록·로그인 기능 추가
// AI-generated with Grok 4.6, 2026-10-18, reviewed by Doyeon Kim
// Changed: 마이페이지·자녀 프로필 추가
// AI-generated with GPT-6, 2026-12-01, reviewed by Haechan Jung
// Changed: 가입 후 로그인 실패 구분·시작 시 계정 불일치 초기화

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { authFailure, loginAccount, readCurrentUser, signUpAccount, type AuthFailure } from '../data/api/authApi';
import { clearSession, readSession, saveSession, type AuthSession, type AuthUser } from '../data/storage/authStorage';
import { clearProfile, readCachedOnboarding, saveIncompleteOnboarding } from '../data/storage/profileStorage';

type AuthResult = { ok: true } | { ok: false; error: AuthFailure; accountCreated?: boolean };

type AuthContextValue = {
  status: 'loading' | 'ready';
  session: AuthSession | null;
  loginRequired: boolean;
  signIn: (input: { email: string; password: string }) => Promise<AuthResult>;
  signUp: (input: { email: string; password: string; fullName: string }) => Promise<AuthResult>;
  replaceUser: (user: AuthUser) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthContextValue['status']>('loading');
  const [session, setSession] = useState<AuthSession | null>(null);
  const [loginRequired, setLoginRequired] = useState(false);

  useEffect(() => {
    let active = true;
    void readSession().then(async stored => {
      const cached = stored ? await readCachedOnboarding(stored.user.id).catch(() => null) : null;
      if (cached === 'account-mismatch') {
        await Promise.all([clearSession(), clearProfile()]);
        if (active) setLoginRequired(true);
        return null;
      }
      return stored;
    }).then(
      (stored) => { if (active) { setSession(stored); setStatus('ready'); } },
      () => { if (active) setStatus('ready'); },
    );
    return () => { active = false; };
  }, []);

  const persistLogin = useCallback(async (email: string, password: string) => {
    const tokens = await loginAccount({ email, password });
    const pending = {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: { id: '', email, fullName: '' },
    };
    await saveSession(pending);
    try {
      const user = await readCurrentUser();
      const next = { ...pending, user };
      await saveSession(next);
      setLoginRequired(false);
      setSession(next);
    } catch (error) {
      await clearSession();
      throw error;
    }
  }, []);

  const signIn = useCallback(async (input: { email: string; password: string }): Promise<AuthResult> => {
    try {
      await persistLogin(input.email, input.password);
      return { ok: true };
    } catch (error) {
      return { ok: false, error: authFailure(error) };
    }
  }, [persistLogin]);

  const signUp = useCallback(async (input: { email: string; password: string; fullName: string }): Promise<AuthResult> => {
    try {
      const user = await signUpAccount(input);
      await saveIncompleteOnboarding(user.id).catch(() => undefined);
    } catch (error) {
      return { ok: false, error: authFailure(error) };
    }
    try {
      await persistLogin(input.email, input.password);
      return { ok: true };
    } catch (error) {
      return { ok: false, error: authFailure(error), accountCreated: true };
    }
  }, [persistLogin]);

  const replaceUser = useCallback(async (user: AuthUser) => {
    const current = session ?? await readSession();
    if (!current) throw new Error('Auth session is missing');
    const next = { ...current, user };
    await saveSession(next);
    setSession(next);
  }, [session]);

  const signOut = useCallback(async () => {
    await clearSession();
    setSession(null);
  }, []);

  return (
    <AuthContext.Provider value={{ status, session, loginRequired, signIn, signUp, replaceUser, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('AuthProvider is missing');
  return context;
}
