import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { isGoogleConfigured, signInWithGoogle as googleSignIn } from '@/lib/google';
import { syncNow, SyncResult } from '@/sync/sync';
import { ensureProfile, getProfile, updateDisplayName } from '@/lib/social';

type AuthUser = { id: string; email: string | null };
type Status = 'loading' | 'signedOut' | 'signedIn';

type AuthContextValue = {
  configured: boolean;
  googleEnabled: boolean;
  status: Status;
  user: AuthUser | null;
  displayName: string;
  syncing: boolean;
  lastSync: SyncResult | null;
  syncError: string | null;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (email: string, password: string) => Promise<{ error?: string; needsConfirmation?: boolean }>;
  signInWithGoogle: () => Promise<{ error?: string; cancelled?: boolean }>;
  signOut: () => Promise<void>;
  runSync: () => Promise<void>;
  saveDisplayName: (name: string) => Promise<void>;
};

/** Default athlete name derived from an email address. */
function defaultName(email: string | null): string {
  const local = email?.split('@')[0]?.trim();
  if (!local) return 'Athlete';
  return local.charAt(0).toUpperCase() + local.slice(1);
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Status>(
    isSupabaseConfigured ? 'loading' : 'signedOut'
  );
  const [user, setUser] = useState<AuthUser | null>(null);
  const [displayName, setDisplayName] = useState('Athlete');
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<SyncResult | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const userIdRef = useRef<string | null>(null);

  // Create the profile row on first sign-in and load the athlete's name.
  const initProfile = useCallback(async (userId: string, email: string | null) => {
    if (!supabase) return;
    try {
      await ensureProfile(userId, defaultName(email));
      const profile = await getProfile(userId);
      if (profile) setDisplayName(profile.displayName);
    } catch {
      // Non-fatal — social features degrade, core app is unaffected.
    }
  }, []);

  const runSync = useCallback(async () => {
    const uid = userIdRef.current;
    if (!supabase || !uid) return;
    setSyncing(true);
    setSyncError(null);
    try {
      const result = await syncNow(uid);
      setLastSync(result);
    } catch (e) {
      setSyncError(e instanceof Error ? e.message : 'Sync failed');
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let mounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const s = data.session;
      if (s) {
        userIdRef.current = s.user.id;
        setUser({ id: s.user.id, email: s.user.email ?? null });
        setStatus('signedIn');
        void initProfile(s.user.id, s.user.email ?? null);
        void runSync();
      } else {
        setStatus('signedOut');
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      if (session) {
        const first = userIdRef.current !== session.user.id;
        userIdRef.current = session.user.id;
        setUser({ id: session.user.id, email: session.user.email ?? null });
        setStatus('signedIn');
        if (first) {
          void initProfile(session.user.id, session.user.email ?? null);
          void runSync();
        }
      } else {
        userIdRef.current = null;
        setUser(null);
        setDisplayName('Athlete');
        setStatus('signedOut');
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, [runSync, initProfile]);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) return { error: 'Cloud sync is not configured yet.' };
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    return error ? { error: error.message } : {};
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    if (!supabase) return { error: 'Cloud sync is not configured yet.' };
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
    });
    if (error) return { error: error.message };
    // When email confirmation is on, there's no session until the link is clicked.
    const needsConfirmation = !data.session;
    return { needsConfirmation };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    // The native sheet returns an ID token, exchanged for a Supabase session.
    // onAuthStateChange picks up that session (profile + sync run there).
    return googleSignIn();
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
  }, []);

  const saveDisplayName = useCallback(async (name: string) => {
    const uid = userIdRef.current;
    const trimmed = name.trim();
    if (!uid || !trimmed) return;
    setDisplayName(trimmed);
    try {
      await updateDisplayName(uid, trimmed);
    } catch {
      // ignore; name still updates locally
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        configured: isSupabaseConfigured,
        googleEnabled: isSupabaseConfigured && isGoogleConfigured,
        status,
        user,
        displayName,
        syncing,
        lastSync,
        syncError,
        signIn,
        signUp,
        signInWithGoogle,
        signOut,
        runSync,
        saveDisplayName,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
