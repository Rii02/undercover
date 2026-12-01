import { AuthResult, AuthService, LoginInput, RegisterInput, Role, UserProfile } from './types';
import { checkKelas, checkNama, checkPassword, checkUsername } from './validation';
import { TEACHER_INVITE_CODE } from './config';
import { supabase } from './supabaseClient';

/**
 * Karena UI login memakai username + sandi (bukan email), setiap username dipetakan ke email sintetis.
 * Pastikan di Supabase Dashboard -> Authentication -> Providers -> Email, opsi "Confirm email" DIMATIKAN
 * agar murid dan guru bisa langsung login setelah mendaftar.
 */
const toEmail = (username: string): string => `${username.trim().toLowerCase()}@undercover.local`;

interface ProfileRow {
  id: string;
  role: Role;
  username: string;
  nama: string;
  kelas: string | null;
  created_at: string;
}

const mapProfile = (r: ProfileRow): UserProfile => {
  const p: UserProfile = {
    id: r.id,
    role: r.role,
    username: r.username,
    nama: r.nama,
    createdAt: r.created_at
  };
  if (r.kelas) p.kelas = r.kelas;
  return p;
};

export class SupabaseAuthService implements AuthService {
  readonly storageLabel = 'Supabase Cloud';

  private get client() {
    if (!supabase) throw new Error('Konfigurasi Supabase belum diisi.');
    return supabase;
  }

  async register(input: RegisterInput): Promise<AuthResult<UserProfile>> {
    const nama = checkNama(input.nama);
    if (!nama.ok) return { ok: false, error: nama.error, field: 'nama' };

    let kelas = '';
    if (input.role === 'murid') {
      const k = checkKelas(input.kelas ?? '');
      if (!k.ok) return { ok: false, error: k.error, field: 'kelas' };
      kelas = k.value;
    }

    const username = checkUsername(input.username);
    if (!username.ok) return { ok: false, error: username.error, field: 'username' };

    const password = checkPassword(input.password);
    if (!password.ok) return { ok: false, error: password.error, field: 'password' };

    if (input.role === 'guru' && input.inviteCode && input.inviteCode.trim() !== TEACHER_INVITE_CODE) {
      return { ok: false, error: 'Kode guru salah.', field: 'kode' };
    }

    const { data, error } = await this.client.auth.signUp({
      email: toEmail(username.value),
      password: password.value,
      options: {
        data: {
          role: input.role,
          username: username.value,
          nama: nama.value,
          kelas: kelas || null,
          inviteCode: input.inviteCode?.trim() || ''
        }
      }
    });

    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes('already registered') || msg.includes('already exists')) {
        return { ok: false, error: 'Username sudah dipakai. Pilih yang lain.', field: 'username' };
      }
      if (msg.includes('kode guru')) return { ok: false, error: 'Kode guru salah.', field: 'kode' };
      return { ok: false, error: error.message };
    }

    if (!data.user) return { ok: false, error: 'Pendaftaran gagal. Coba lagi.' };

    const profile = await this.fetchProfile(data.user.id);
    if (profile) return { ok: true, value: profile };

    return {
      ok: true,
      value: {
        id: data.user.id,
        role: input.role,
        username: username.value,
        nama: nama.value,
        ...(kelas ? { kelas } : {}),
        createdAt: new Date().toISOString()
      }
    };
  }

  async login(input: LoginInput): Promise<AuthResult<UserProfile>> {
    const username = input.username.trim().toLowerCase();
    const { data, error } = await this.client.auth.signInWithPassword({
      email: toEmail(username),
      password: input.password
    });

    if (error || !data.user) {
      return { ok: false, error: 'Username, sandi, atau peran tidak cocok.' };
    }

    const profile = await this.fetchProfile(data.user.id);
    if (!profile) {
      await this.client.auth.signOut();
      return { ok: false, error: 'Profil pengguna tidak ditemukan di database.' };
    }

    if (profile.role !== input.role) {
      await this.client.auth.signOut();
      return {
        ok: false,
        error: input.role === 'guru'
          ? 'Akun murid tidak dapat masuk melalui halaman /guru.'
          : 'Akun guru tidak dapat masuk melalui halaman murid. Gunakan alamat /guru.',
        field: 'username'
      };
    }

    return { ok: true, value: profile };
  }

  async logout(): Promise<void> {
    await this.client.auth.signOut();
  }

  async currentUser(): Promise<UserProfile | null> {
    const { data } = await this.client.auth.getUser();
    if (!data.user) return null;
    return this.fetchProfile(data.user.id);
  }

  async listStudents(): Promise<UserProfile[]> {
    const me = await this.currentUser();
    if (!me || me.role !== 'guru') return [];
    const { data, error } = await this.client
      .from('profiles')
      .select('id, role, username, nama, kelas, created_at')
      .eq('role', 'murid')
      .order('nama', { ascending: true });
    if (error || !data) return [];
    return (data as ProfileRow[]).map(mapProfile);
  }

  private async fetchProfile(id: string): Promise<UserProfile | null> {
    const { data, error } = await this.client
      .from('profiles')
      .select('id, role, username, nama, kelas, created_at')
      .eq('id', id)
      .maybeSingle();
    if (error || !data) return null;
    return mapProfile(data as ProfileRow);
  }
}
