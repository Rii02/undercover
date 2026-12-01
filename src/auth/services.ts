/**
 * Titik pertukaran penyimpanan: seluruh UI dan game memakai `auth` dan `scoreRepo` dari sini.
 * Otomatis memakai Supabase jika VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY disetel di `.env`,
 * dan fallback ke penyimpanan lokal (localStorage) jika belum dikonfigurasi.
 */
import { AuthService, ScoreRepository } from './types';
import { LocalAuthService } from './LocalAuth';
import { LocalScoreRepository } from './LocalScoreRepository';
import { hasSupabaseConfig } from './supabaseClient';
import { SupabaseAuthService } from './SupabaseAuth';
import { SupabaseScoreRepository } from './SupabaseScoreRepository';

const localAuth = new LocalAuthService();
const supaAuth = hasSupabaseConfig ? new SupabaseAuthService() : null;

export const auth: AuthService = supaAuth ?? localAuth;
export const scoreRepo: ScoreRepository = supaAuth
  ? new SupabaseScoreRepository(supaAuth)
  : new LocalScoreRepository(localAuth);
