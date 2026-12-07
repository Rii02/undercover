import { AuthResult, AuthService, ScoreRepository, StoryStatus, StudentProgress } from './types';
import { supabase } from './supabaseClient';

const CHAPTERS = 6;
const isStatus = (s: unknown): s is StoryStatus => s === 'belum' || s === 'main' || s === 'tamat';
const clampInt = (v: unknown, lo: number, hi: number, d: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d;

interface ProgressRow {
  student_id: string;
  nickname: string;
  current_chapter: number;
  chapters_done: number;
  chapter_errors: number[];
  score: number;
  status: StoryStatus;
  updated_at: string;
}

function sanitize(p: StudentProgress): StudentProgress {
  const errs = Array.from({ length: CHAPTERS }, (_, i) =>
    clampInt(Array.isArray(p.chapterErrors) ? p.chapterErrors[i] : 0, 0, 100000, 0)
  );
  return {
    studentId: p.studentId,
    nickname: typeof p.nickname === 'string' ? p.nickname.slice(0, 12) : '',
    currentChapter: clampInt(p.currentChapter, 1, CHAPTERS, 1),
    chaptersDone: clampInt(p.chaptersDone, 0, CHAPTERS, 0),
    chapterErrors: errs,
    score: Math.max(0, 100 - 5 * errs.reduce((a, b) => a + b, 0)),
    status: isStatus(p.status) ? p.status : 'belum',
    updatedAt: typeof p.updatedAt === 'string' && p.updatedAt ? p.updatedAt : new Date().toISOString()
  };
}

const mapRow = (r: ProgressRow): StudentProgress =>
  sanitize({
    studentId: r.student_id,
    nickname: r.nickname,
    currentChapter: r.current_chapter,
    chaptersDone: r.chapters_done,
    chapterErrors: r.chapter_errors,
    score: r.score,
    status: r.status,
    updatedAt: r.updated_at
  });

export class SupabaseScoreRepository implements ScoreRepository {
  readonly storageLabel = 'Supabase Cloud';
  constructor(private readonly auth: AuthService) {}

  private get client() {
    if (!supabase) throw new Error('Konfigurasi Supabase belum diisi.');
    return supabase;
  }

  async saveProgress(p: StudentProgress): Promise<void> {
    const me = await this.auth.currentUser();
    if (!me || me.role !== 'murid' || me.id !== p.studentId) return;
    const clean = sanitize(p);
    await this.client.from('student_progress').upsert(
      {
        student_id: clean.studentId,
        nickname: clean.nickname,
        current_chapter: clean.currentChapter,
        chapters_done: clean.chaptersDone,
        chapter_errors: clean.chapterErrors,
        score: clean.score,
        status: clean.status,
        updated_at: clean.updatedAt
      },
      { onConflict: 'student_id' }
    );
  }

  async getProgress(studentId: string): Promise<StudentProgress | null> {
    const me = await this.auth.currentUser();
    if (!me || (me.role === 'murid' && me.id !== studentId)) return null;
    const { data, error } = await this.client
      .from('student_progress')
      .select('student_id, nickname, current_chapter, chapters_done, chapter_errors, score, status, updated_at')
      .eq('student_id', studentId)
      .maybeSingle();
    if (error || !data) return null;
    return mapRow(data as ProgressRow);
  }

  async listProgress(): Promise<StudentProgress[]> {
    const me = await this.auth.currentUser();
    if (!me || me.role !== 'guru') return [];
    const { data, error } = await this.client
      .from('student_progress')
      .select('student_id, nickname, current_chapter, chapters_done, chapter_errors, score, status, updated_at');
    if (error || !data) return [];
    return (data as ProgressRow[]).map(mapRow);
  }

  async deleteProgress(studentId: string): Promise<AuthResult<void>> {
    const me = await this.auth.currentUser();
    if (!me || me.role !== 'guru') return { ok: false, error: 'Hanya guru yang dapat menghapus progres.' };
    const { error } = await this.client
      .from('student_progress')
      .delete()
      .eq('student_id', studentId);
    if (error) return { ok: false, error: error.message };
    return { ok: true, value: undefined };
  }
}
