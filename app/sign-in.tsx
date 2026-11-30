import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '@/auth/AuthContext';
import { useTheme } from '@/useTheme';
import { radius, spacing } from '@/theme';

export default function SignInScreen() {
  const t = useTheme();
  const router = useRouter();
  const { configured, googleEnabled, signIn, signUp, signInWithGoogle } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const onGoogle = async () => {
    setError(null);
    setNotice(null);
    setGoogleBusy(true);
    const res = await signInWithGoogle();
    setGoogleBusy(false);
    if (res.cancelled) return; // user backed out — no error
    if (res.error) {
      setError(res.error);
      return;
    }
    router.back(); // signed in; onAuthStateChange handles profile + sync
  };

  const onSubmit = async () => {
    setError(null);
    setNotice(null);
    if (!email.includes('@') || password.length < 6) {
      setError('Enter a valid email and a password of at least 6 characters.');
      return;
    }
    setBusy(true);
    const res =
      mode === 'signin'
        ? await signIn(email, password)
        : await signUp(email, password);
    setBusy(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    if ('needsConfirmation' in res && res.needsConfirmation) {
      setNotice('Check your email to confirm your account, then sign in.');
      setMode('signin');
      return;
    }
    router.back();
  };

  if (!configured) {
    return (
      <ScrollView
        style={{ backgroundColor: t.bg }}
        contentContainerStyle={styles.container}
      >
        <Text style={[styles.title, { color: t.text }]}>Cloud sync not set up</Text>
        <Text style={[styles.body, { color: t.textMuted }]}>
          Stridr works fully offline right now. To sync activities across devices,
          add your Supabase project keys to a{' '}
          <Text style={{ fontWeight: '700' }}>.env</Text> file:
        </Text>
        <View style={[styles.code, { backgroundColor: t.surfaceAlt }]}>
          <Text style={[styles.codeText, { color: t.text }]}>
            EXPO_PUBLIC_SUPABASE_URL=…{'\n'}EXPO_PUBLIC_SUPABASE_ANON_KEY=…
          </Text>
        </View>
        <Text style={[styles.body, { color: t.textMuted }]}>
          See README.md → “Set up cloud sync” for the 2-minute walkthrough and the
          database schema. Then restart the dev server.
        </Text>
        <Pressable
          onPress={() => router.back()}
          style={[styles.btn, { backgroundColor: t.accent }]}
        >
          <Text style={styles.btnText}>Keep using offline</Text>
        </Pressable>
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: t.bg }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={[styles.title, { color: t.text }]}>
          {mode === 'signin' ? 'Welcome back' : 'Create your account'}
        </Text>
        <Text style={[styles.body, { color: t.textMuted }]}>
          {mode === 'signin'
            ? 'Sign in to sync your activities to the cloud.'
            : 'Sign up to back up and sync your activities across devices.'}
        </Text>

        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder="Email"
          placeholderTextColor={t.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          style={[styles.input, { color: t.text, backgroundColor: t.surface, borderColor: t.border }]}
        />
        <TextInput
          value={password}
          onChangeText={setPassword}
          placeholder="Password"
          placeholderTextColor={t.textMuted}
          secureTextEntry
          style={[styles.input, { color: t.text, backgroundColor: t.surface, borderColor: t.border }]}
        />

        {error ? <Text style={[styles.error, { color: '#E5484D' }]}>{error}</Text> : null}
        {notice ? <Text style={[styles.notice, { color: t.accent }]}>{notice}</Text> : null}

        <Pressable
          onPress={onSubmit}
          disabled={busy}
          style={[styles.btn, { backgroundColor: t.accent }]}
        >
          {busy ? (
            <ActivityIndicator color={t.accentText} />
          ) : (
            <Text style={styles.btnText}>
              {mode === 'signin' ? 'Sign in' : 'Create account'}
            </Text>
          )}
        </Pressable>

        {googleEnabled ? (
          <>
            <View style={styles.dividerRow}>
              <View style={[styles.divider, { backgroundColor: t.border }]} />
              <Text style={[styles.dividerText, { color: t.textMuted }]}>or</Text>
              <View style={[styles.divider, { backgroundColor: t.border }]} />
            </View>
            <Pressable
              onPress={onGoogle}
              disabled={googleBusy || busy}
              style={[
                styles.googleBtn,
                { backgroundColor: t.surface, borderColor: t.border },
              ]}
            >
              {googleBusy ? (
                <ActivityIndicator color={t.text} />
              ) : (
                <>
                  <Ionicons name="logo-google" size={20} color={t.text} />
                  <Text style={[styles.googleText, { color: t.text }]}>
                    Continue with Google
                  </Text>
                </>
              )}
            </Pressable>
          </>
        ) : null}

        <Pressable
          onPress={() => {
            setMode(mode === 'signin' ? 'signup' : 'signin');
            setError(null);
            setNotice(null);
          }}
          style={styles.switch}
        >
          <Text style={{ color: t.textMuted }}>
            {mode === 'signin' ? "Don't have an account? " : 'Already have an account? '}
            <Text style={{ color: t.accent, fontWeight: '700' }}>
              {mode === 'signin' ? 'Sign up' : 'Sign in'}
            </Text>
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md },
  title: { fontSize: 26, fontWeight: '800' },
  body: { fontSize: 15, lineHeight: 21 },
  input: {
    height: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    fontSize: 16,
  },
  btn: {
    height: 54,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
  },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  divider: { flex: 1, height: 1 },
  dividerText: { fontSize: 13, fontWeight: '600' },
  googleBtn: {
    height: 54,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  googleText: { fontSize: 16, fontWeight: '700' },
  switch: { alignItems: 'center', paddingVertical: spacing.md },
  error: { fontSize: 14, fontWeight: '600' },
  notice: { fontSize: 14, fontWeight: '600' },
  code: { padding: spacing.md, borderRadius: radius.md },
  codeText: { fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace', fontSize: 13 },
});
