import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../types/database';

const rawUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const rawKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

const hasValidUrl = rawUrl.startsWith('http://') || rawUrl.startsWith('https://');
export const isSupabaseConfigured = Boolean(hasValidUrl && rawKey.length > 0);

function initSupabase(): SupabaseClient<Database> | null {
  if (!isSupabaseConfigured) return null;
  try {
    return createClient<Database>(rawUrl, rawKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
  } catch {
    return null;
  }
}

export const supabase: SupabaseClient<Database> | null = initSupabase();
