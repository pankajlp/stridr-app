import { supabase } from './supabase';

/**
 * Native Google Sign-In → Supabase.
 *
 * The flow: the native Google account sheet returns an ID token, which we hand
 * to `supabase.auth.signInWithIdToken`. Supabase validates the token's audience
 * against the Google provider you configured in the dashboard, so the WEB client
 * ID here MUST match the one pasted into Supabase → Auth → Providers → Google.
 *
 * `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` is a public identifier (not a secret) — safe
 * to inline into the client bundle. If it's absent the button stays hidden.
 *
 * The native module is imported lazily inside the call so a build that lacks it
 * (e.g. Expo Go, or before a native rebuild) degrades gracefully instead of
 * crashing at startup — mirrors the expo-image-picker handling in photos.ts.
 */
const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();

export const isGoogleConfigured = Boolean(webClientId);

let configured = false;

export type GoogleResult = { error?: string; cancelled?: boolean };

export async function signInWithGoogle(): Promise<GoogleResult> {
  if (!supabase) return { error: 'Cloud sync is not configured yet.' };
  if (!webClientId) return { error: 'Google sign-in is not configured.' };

  let mod: typeof import('@react-native-google-signin/google-signin');
  try {
    mod = await import('@react-native-google-signin/google-signin');
  } catch {
    return { error: 'Google sign-in is unavailable in this build.' };
  }
  const { GoogleSignin, statusCodes } = mod;

  try {
    if (!configured) {
      GoogleSignin.configure({ webClientId });
      configured = true;
    }
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });

    const response = await GoogleSignin.signIn();
    // v13+ returns { type: 'success' | 'cancelled', data: { idToken, ... } }.
    if ((response as { type?: string }).type === 'cancelled') {
      return { cancelled: true };
    }
    const idToken =
      (response as { data?: { idToken?: string | null } }).data?.idToken ??
      // Fallback for older shapes that returned the token at the top level.
      (response as { idToken?: string | null }).idToken;
    if (!idToken) return { error: 'No ID token returned from Google.' };

    const { error } = await supabase.auth.signInWithIdToken({
      provider: 'google',
      token: idToken,
    });
    return error ? { error: error.message } : {};
  } catch (e) {
    const code = (e as { code?: string })?.code;
    if (
      code === statusCodes.SIGN_IN_CANCELLED ||
      code === statusCodes.IN_PROGRESS
    ) {
      return { cancelled: true };
    }
    return {
      error: e instanceof Error ? e.message : 'Google sign-in failed.',
    };
  }
}
