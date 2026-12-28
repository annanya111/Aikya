import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import type { UserProfile } from '@aikya/shared';
import { getBrowserSupabaseClient, isSupabaseClientConfigured, setCachedAccessToken } from '../lib/supabase';
import { accountApi } from '../lib/accountApi';
import { useRoomStore } from '../stores/useRoomStore';

interface AuthContextValue {
  configured: boolean;
  loading: boolean;
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  favourites: string[];
  emailVerified: boolean;
  authNotice: string | null;
  refreshProfile: () => Promise<void>;
  refreshFavourites: () => Promise<void>;
  toggleFavourite: (gameSlug: string) => Promise<void>;
  signIn: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  signUp: (email: string, password: string, displayName: string, username: string) => Promise<{ ok: boolean; needsVerification?: boolean; error?: string }>;
  signOut: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<{ ok: boolean; error?: string }>;
  updatePassword: (newPassword: string) => Promise<{ ok: boolean; error?: string }>;
  deleteAccount: () => Promise<{ ok: boolean; error?: string }>;
  clearNotice: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Independent AuthProvider — mounted outside CallProvider so auth state
 * changes, sign-ins, or token refreshes never disrupt an active WebRTC call.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const configured = isSupabaseClientConfigured();
  const [loading, setLoading] = useState(configured);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [favourites, setFavourites] = useState<string[]>([]);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const loadAccountData = useCallback(async () => {
    try {
      const [p, favs, prefs] = await Promise.all([
        accountApi.getProfile(),
        accountApi.listFavourites(),
        accountApi.getPreferences(),
      ]);
      setProfile(p);
      setFavourites(favs);
      useRoomStore.getState().applyRemotePreferences(prefs);
    } catch {
      // Backend might be offline or account unconfigured; leave guest mode unaffected
    }
  }, []);

  useEffect(() => {
    if (!configured) {
      setLoading(false);
      return;
    }

    let mounted = true;
    let unsubscribe: (() => void) | null = null;

    void getBrowserSupabaseClient().then((sb) => {
      if (!mounted) return;
      if (!sb) {
        setLoading(false);
        return;
      }

      void sb.auth.getSession().then(({ data }) => {
        if (!mounted) return;
        const next = data.session ?? null;
        setSession(next);
        setCachedAccessToken(next?.access_token ?? null);
        if (next) void loadAccountData();
        setLoading(false);
      });

      const { data: sub } = sb.auth.onAuthStateChange((event, next) => {
        if (!mounted) return;
        setSession(next ?? null);
        setCachedAccessToken(next?.access_token ?? null);
        if (event === 'SIGNED_OUT') {
          setProfile(null);
          setFavourites([]);
        } else if (next && (event === 'SIGNED_IN' || event === 'USER_UPDATED')) {
          void loadAccountData();
        }
      });

      unsubscribe = () => sub.subscription.unsubscribe();
    });

    return () => {
      mounted = false;
      unsubscribe?.();
    };
  }, [configured, loadAccountData]);

  const refreshProfile = useCallback(async () => {
    if (!session) return;
    try {
      const p = await accountApi.getProfile();
      setProfile(p);
    } catch {
      setAuthNotice('Could not refresh profile right now.');
    }
  }, [session]);

  const refreshFavourites = useCallback(async () => {
    if (!session) return;
    try {
      const favs = await accountApi.listFavourites();
      setFavourites(favs);
    } catch {
      // non-fatal
    }
  }, [session]);

  const toggleFavourite = useCallback(
    async (gameSlug: string) => {
      if (!session) return;
      const isFav = favourites.includes(gameSlug);
      try {
        const next = isFav
          ? await accountApi.removeFavourite(gameSlug)
          : await accountApi.addFavourite(gameSlug);
        setFavourites(next);
      } catch {
        setAuthNotice('Could not update favourite game.');
      }
    },
    [favourites, session],
  );

  const signIn = useCallback(async (email: string, password: string) => {
    const sb = await getBrowserSupabaseClient();
    if (!sb) return { ok: false, error: 'Account sign-in is not configured yet. You can continue as a guest.' };
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }, []);

  const signUp = useCallback(
    async (email: string, password: string, displayName: string, username: string) => {
      const sb = await getBrowserSupabaseClient();
      if (!sb) return { ok: false, error: 'Account registration is not configured yet. You can continue as a guest.' };
      const { data, error } = await sb.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            display_name: displayName.trim(),
            username: username.trim().toLowerCase(),
          },
          emailRedirectTo: `${window.location.origin}/dashboard`,
        },
      });
      if (error) return { ok: false, error: error.message };
      return { ok: true, needsVerification: !data.session };
    },
    [],
  );

  const signOut = useCallback(async () => {
    const sb = await getBrowserSupabaseClient();
    setCachedAccessToken(null);
    setSession(null);
    setProfile(null);
    setFavourites([]);
    if (sb) await sb.auth.signOut();
  }, []);

  const requestPasswordReset = useCallback(async (email: string) => {
    const sb = await getBrowserSupabaseClient();
    if (!sb) return { ok: false, error: 'Password recovery requires Supabase configuration.' };
    const { error } = await sb.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }, []);

  const updatePassword = useCallback(async (newPassword: string) => {
    const sb = await getBrowserSupabaseClient();
    if (!sb) return { ok: false, error: 'Account service is not configured.' };
    const { error } = await sb.auth.updateUser({ password: newPassword });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }, []);

  const deleteAccount = useCallback(async () => {
    try {
      await accountApi.deleteAccount();
      await signOut();
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Could not delete account.' };
    }
  }, [signOut]);

  const user = session?.user ?? null;
  const emailVerified = Boolean(user?.email_confirmed_at);

  return (
    <AuthContext.Provider
      value={{
        configured,
        loading,
        session,
        user,
        profile,
        favourites,
        emailVerified,
        authNotice,
        refreshProfile,
        refreshFavourites,
        toggleFavourite,
        signIn,
        signUp,
        signOut,
        requestPasswordReset,
        updatePassword,
        deleteAccount,
        clearNotice: () => setAuthNotice(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
