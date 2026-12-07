/**
 * ScoreRepository lokal: progres tiap murid disimpan di localStorage (satu catatan per murid). Pembatasan akses di sisi klien
 * saja; di Supabase dijaga Row Level Security (murid hanya baris miliknya, guru semua baris).
 */
import { AuthResult, ScoreRepository, StudentProgress, StoryStatus } from './types';
import { LocalAuthService } from './LocalAuth';

const KEY = 'undercover.progress.v1';
const CHAPTERS = 6;

const isStatus = (s: unknown): s is StoryStatus => s === 'belum' || s === 'main' || s === 'tamat';
const clampInt = (v: unknown, lo: number, hi: number, d: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d;

/** Bersihkan satu catatan dari penyimpanan (data rusak/diubah tangan tidak boleh merusak rekap). */
function sanitize(x: any): StudentProgress | null {
  if (!x || typeof x.studentId !== 'string') return null;
  const errs = Array.from({ length: CHAPTERS }, (_, i) => clampInt(Array.isArray(x.chapterErrors) ? x.chapterErrors[i] : 0, 0, 100000, 0));
  return {
    studentId: x.studentId,
    nickname: typeof x.nickname === 'string' ? x.nickname.slice(0, 12) : '',
    currentChapter: clampInt(x.currentChapter, 1, CHAPTERS, 1),
    chaptersDone: clampInt(x.chaptersDone, 0, CHAPTERS, 0),
    chapterErrors: errs,
    score: Math.max(0, 100 - 5 * errs.reduce((a, b) => a + b, 0)),   // skor selalu dihitung ulang dari kesalahan
    status: isStatus(x.status) ? x.status : 'belum',
    updatedAt: typeof x.updatedAt === 'string' ? x.updatedAt : ''
  };
}

function readAll(): Record<string, StudentProgress> {
  try {
    const raw = localStorage.getItem(KEY);
    const obj = raw ? JSON.parse(raw) : {};
    const out: Record<string, StudentProgress> = {};
    if (obj && typeof obj === 'object') for (const k of Object.keys(obj)) { const p = sanitize(obj[k]); if (p) out[p.studentId] = p; }
    return out;
  } catch { return {}; }
}

export class LocalScoreRepository implements ScoreRepository {
  readonly storageLabel = 'Lokal (browser ini)';
  constructor(private readonly auth: LocalAuthService) {}

  async saveProgress(p: StudentProgress): Promise<void> {
    const me = await this.auth.currentUser();
    if (!me || me.role !== 'murid' || me.id !== p.studentId) return;   // murid hanya menyimpan progresnya sendiri
    const clean = sanitize(p);
    if (!clean) return;
    const all = readAll();
    all[clean.studentId] = clean;
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* penyimpanan penuh/diblokir: abaikan, game tetap jalan */ }
  }

  async getProgress(studentId: string): Promise<StudentProgress | null> {
    const me = await this.auth.currentUser();
    if (!me || (me.role === 'murid' && me.id !== studentId)) return null;
    return readAll()[studentId] ?? null;
  }

  async listProgress(): Promise<StudentProgress[]> {
    const me = await this.auth.currentUser();
    if (!me || me.role !== 'guru') return [];
    return Object.values(readAll());
  }

  async deleteProgress(studentId: string): Promise<AuthResult<void>> {
    const me = await this.auth.currentUser();
    if (!me || me.role !== 'guru') return { ok: false, error: 'Hanya guru yang dapat menghapus progres.' };
    const all = readAll();
    delete all[studentId];
    try {
      localStorage.setItem(KEY, JSON.stringify(all));
      localStorage.removeItem(`detektifBakso.save.v1:${studentId}`);
      return { ok: true, value: undefined };
    } catch {
      return { ok: false, error: 'Gagal menyimpan perubahan ke penyimpanan lokal.' };
    }
  }
}
