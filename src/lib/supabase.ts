import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * Supabase is configured via public env vars (Expo inlines EXPO_PUBLIC_* at
 * build time). If they're absent the app still runs fully offline as a guest —
 * `supabase` is null and the UI shows a "connect an account" state instead of
 * crashing.
 */
const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();

export const isSupabaseConfigured = Boolean(url && anonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(url!, anonKey!, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        // RN has no URL to parse a session out of.
        detectSessionInUrl: false,
      },
    })
  : null;

/** Row shape of the `activities` table in Supabase. */
export type RemoteActivity = {
  id: string;
  user_id: string;
  sport: string;
  title: string;
  started_at: number;
  moving_seconds: number;
  elapsed_seconds: number;
  distance_meters: number;
  elevation_gain: number;
  path: unknown; // jsonb
  photos?: unknown; // jsonb array of image URIs
  updated_at: number;
  deleted: boolean;
};
