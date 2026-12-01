import { createClient, SupabaseClient } from '@supabase/supabase-js';

const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? '';
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? '';

export const hasSupabaseConfig = Boolean(url && anonKey);

/**
 * Klien Supabase (dibuat hanya jika VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY tersedia di .env).
 * Sesi disimpan di sessionStorage agar konsisten dengan komputer sekolah yang dipakai bergantian.
 */
export const supabase: SupabaseClient | null = hasSupabaseConfig
  ? createClient(url, anonKey, {
      auth: {
        storage: typeof window !== 'undefined' ? window.sessionStorage : undefined,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false
      }
    })
  : null;
