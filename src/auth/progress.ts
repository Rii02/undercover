/** Menyusun StudentProgress dari GameState dan menyambungkan penyimpanan otomatis ke ScoreRepository. */
import type { GameState } from '../state/GameState';
import type { ScoreRepository, StoryStatus, StudentProgress, UserProfile } from './types';

/** Status Story: belum pernah mulai (tanpa nama panggilan & tidak berjalan) / sedang main / tamat. */
export function storyStatus(s: Pick<GameState, 'storyCompleted' | 'storyInProgress' | 'playerName'>): StoryStatus {
  if (s.storyCompleted) return 'tamat';
  if (s.storyInProgress) return 'main';
  return 'belum';
}

/** Jumlah chapter selesai: semua bila Story tamat; selain itu chapter sebelum yang sekarang, ditambah yang sekarang jika sudah dilaporkan ke Bos. */
export function chaptersDone(s: Pick<GameState, 'storyCompleted' | 'chapterIndex' | 'missionReported'>, total = 6): number {
  if (s.storyCompleted) return total;
  return Math.min(total, s.chapterIndex + (s.missionReported ? 1 : 0));
}

export function buildProgress(
  s: Pick<GameState, 'storyCompleted' | 'storyInProgress' | 'playerName' | 'chapterIndex' | 'missionReported' | 'chapterErrors' | 'score'>,
  user: UserProfile, now = new Date()
): StudentProgress {
  return {
    studentId: user.id,
    nickname: s.playerName,
    currentChapter: s.chapterIndex + 1,
    chaptersDone: chaptersDone(s),
    chapterErrors: [...s.chapterErrors],
    score: s.score,
    status: storyStatus(s),
    updatedAt: now.toISOString()
  };
}

/**
 * Setiap GameState.save() menyalin progres ke repositori (hanya jika ada perubahan, dan hanya setelah murid mulai Story;
 * Mode Simulasi tidak punya skor sehingga tidak dicatat). Kegagalan penyimpanan tidak boleh mengganggu game.
 */
export function attachProgressSync(state: GameState, user: UserProfile, repo: ScoreRepository): void {
  let last = '';
  state.onSave = () => {
    const p = buildProgress(state, user);
    if (p.status === 'belum') return;
    const sig = JSON.stringify({ ...p, updatedAt: '' });
    if (sig === last) return;
    last = sig;
    repo.saveProgress(p).catch(() => { /* abaikan */ });
  };
}
