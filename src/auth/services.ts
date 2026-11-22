/**
 * Titik pertukaran penyimpanan: seluruh UI dan game memakai `auth` dan `scoreRepo` dari sini.
 * Untuk pindah ke Supabase nanti: buat SupabaseAuthService (implements AuthService) dan SupabaseScoreRepository
 * (implements ScoreRepository), lalu ganti dua baris di bawah. Tidak ada kode lain yang perlu diubah.
 */
import { AuthService, ScoreRepository } from './types';
import { LocalAuthService } from './LocalAuth';
import { LocalScoreRepository } from './LocalScoreRepository';

const localAuth = new LocalAuthService();

export const auth: AuthService = localAuth;
export const scoreRepo: ScoreRepository = new LocalScoreRepository(localAuth);
