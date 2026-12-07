/**
 * AuthService lokal: akun disimpan di localStorage browser (hash sandi + garam, tidak pernah sandi asli), sesi di sessionStorage
 * (tab ditutup = keluar; aman untuk komputer sekolah yang dipakai bergantian).
 *
 * Batasan (karena belum ada server): akun dan skor hanya ada di browser/perangkat ini, dan pembatasan "hanya guru" hanya
 * dijaga di sisi klien. Keamanan sebenarnya baru ada saat Supabase Auth + Row Level Security dipakai.
 */
import { AuthService, AuthResult, LoginInput, RegisterInput, Role, UserProfile } from './types';
import { makePasswordRecord, verifyPasswordRecord } from './hash';
import { checkKelas, checkNama, checkPassword, checkUsername } from './validation';
import { TEACHER_INVITE_CODE } from './config';

interface StoredAccount extends UserProfile { passwordRecord: string }

const ACCOUNTS_KEY = 'undercover.accounts.v1';
const SESSION_KEY = 'undercover.session.v1';
const GENERIC_LOGIN_ERROR = 'Username, sandi, atau peran tidak cocok.';
const NO_STORAGE = 'Penyimpanan browser tidak tersedia (mode privat?). Akun tidak bisa dibuat atau dipakai.';

const newId = (): string =>
  typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID()
    : 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

const isRole = (r: unknown): r is Role => r === 'murid' || r === 'guru';

function readAccounts(): StoredAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return arr.filter((a): a is StoredAccount =>
      a && typeof a.id === 'string' && isRole(a.role) && typeof a.username === 'string' && typeof a.nama === 'string'
      && typeof a.passwordRecord === 'string');
  } catch { return []; }
}

function writeAccounts(list: StoredAccount[]): boolean {
  try { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list)); return true; } catch { return false; }
}

const publicProfile = (a: StoredAccount): UserProfile => {
  const p: UserProfile = { id: a.id, role: a.role, username: a.username, nama: a.nama, createdAt: a.createdAt };
  if (a.kelas) p.kelas = a.kelas;
  return p;
};

function setSession(id: string): void { try { sessionStorage.setItem(SESSION_KEY, id); } catch { /* sesi tidak tersimpan: login ulang saat refresh */ } }
function getSession(): string | null { try { return sessionStorage.getItem(SESSION_KEY); } catch { return null; } }

export class LocalAuthService implements AuthService {
  readonly storageLabel = 'Lokal (browser ini)';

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
    const accounts = readAccounts();
    if (accounts.some(a => a.username === username.value)) return { ok: false, error: 'Username sudah dipakai. Pilih yang lain.', field: 'username' };
    const acc: StoredAccount = {
      id: newId(), role: input.role, username: username.value, nama: nama.value, ...(kelas ? { kelas } : {}),
      createdAt: new Date().toISOString(), passwordRecord: makePasswordRecord(password.value)
    };
    if (!writeAccounts([...accounts, acc])) return { ok: false, error: NO_STORAGE };
    setSession(acc.id);
    return { ok: true, value: publicProfile(acc) };
  }

  async login(input: LoginInput): Promise<AuthResult<UserProfile>> {
    const username = input.username.trim().toLowerCase();
    const acc = readAccounts().find(a => a.username === username);
    // Akun tidak ada: tetap menghitung hash supaya waktu respons sama dan keberadaan username tidak terbaca.
    const good = verifyPasswordRecord(input.password, acc ? acc.passwordRecord : makePasswordRecord('dummy-password'));
    if (!acc || !good) return { ok: false, error: GENERIC_LOGIN_ERROR };
    if (acc.role !== input.role) {
      // Sandi benar, tapi salah halaman login (murid di /guru atau guru di /).
      return {
        ok: false,
        error: input.role === 'guru'
          ? 'Akun murid tidak dapat masuk melalui halaman /guru.'
          : 'Akun guru tidak dapat masuk melalui halaman murid. Gunakan alamat /guru.',
        field: 'username'
      };
    }
    setSession(acc.id);
    return { ok: true, value: publicProfile(acc) };
  }

  async logout(): Promise<void> {
    try { sessionStorage.removeItem(SESSION_KEY); } catch { /* abaikan */ }
  }

  async currentUser(): Promise<UserProfile | null> {
    const id = getSession();
    if (!id) return null;
    const acc = readAccounts().find(a => a.id === id);
    return acc ? publicProfile(acc) : null;
  }

  async listStudents(): Promise<UserProfile[]> {
    const me = await this.currentUser();
    if (!me || me.role !== 'guru') return [];   // hanya guru (dijaga sisi klien; di Supabase dijaga RLS)
    return readAccounts().filter(a => a.role === 'murid').map(publicProfile);
  }

  async deleteStudent(studentId: string): Promise<AuthResult<void>> {
    const me = await this.currentUser();
    if (!me || me.role !== 'guru') return { ok: false, error: 'Hanya guru yang dapat menghapus akun murid.' };
    const accounts = readAccounts();
    const target = accounts.find(a => a.id === studentId && a.role === 'murid');
    if (!target) return { ok: false, error: 'Data murid tidak ditemukan.' };
    if (!writeAccounts(accounts.filter(a => a.id !== studentId))) return { ok: false, error: NO_STORAGE };
    try { localStorage.removeItem(`detektifBakso.save.v1:${studentId}`); } catch { /* abaikan */ }
    return { ok: true, value: undefined };
  }
}
