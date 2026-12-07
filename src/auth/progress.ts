/** Menyusun StudentProgress dari GameState dan menyambungkan penyimpanan otomatis ke ScoreRepository. */
import type { GameState } from '../state/GameState';
import { CHAPTERS } from '../state/Chapters';
import { SaveGame, type SaveData } from '../state/SaveGame';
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

/**
 * Tarik progres terbaru dari repositori cloud (Supabase) lalu perbarui SaveGame lokal
 * bila progres cloud lebih maju atau lebih baru daripada simpanan lokal di perangkat ini.
 */
export async function syncProgressFromCloud(user: UserProfile, repo: ScoreRepository): Promise<void> {
  let cloud: StudentProgress | null = null;
  try {
    cloud = await repo.getProgress(user.id);
  } catch {
    return;
  }
  if (!cloud || cloud.status === 'belum') return;

  const local = SaveGame.read();
  const maxChapterIdx = Math.max(0, CHAPTERS.length - 1);
  const cloudChapterIdx = Math.min(maxChapterIdx, Math.max(cloud.currentChapter - 1, cloud.chaptersDone));
  const cloudRank = cloud.status === 'tamat' ? 100 : cloudChapterIdx;
  const localRank = !local ? -1 : local.storyCompleted ? 100 : local.storyInProgress ? local.chapterIndex : -1;

  const cloudTime = Date.parse(cloud.updatedAt) || 0;
  const localTime = local?.updatedAt ?? 0;
  const cloudErrSum = cloud.chapterErrors.reduce((a, b) => a + b, 0);
  const localErrSum = (local?.chapterErrors ?? []).reduce((a, b) => a + b, 0);

  const shouldApplyCloud =
    !local ||
    cloudRank > localRank ||
    (localTime > 0 && cloudTime > localTime + 2000) ||
    (cloudRank === localRank && (cloudErrSum > localErrSum || (!!cloud.nickname && !local.playerName)));

  if (!shouldApplyCloud) return;

  const sameChapter = local && local.storyInProgress && !local.storyCompleted && local.chapterIndex === cloudChapterIdx;
  const emptyLog: SaveData['observationLog'] = { Pagi: null, Siang: null, Sore: null, Malam: null };

  const synced: SaveData = cloud.status === 'tamat'
    ? {
        v: 1,
        mode: 'menu',
        chapterIndex: 0,
        slotIdx: 0,
        observationLog: emptyLog,
        caseSolved: false,
        briefingSeen: false,
        storyInProgress: false,
        storyCompleted: true,
        playerName: cloud.nickname || local?.playerName || '',
        chapterErrors: [...cloud.chapterErrors],
        score: cloud.score,
        updatedAt: cloudTime || Date.now()
      }
    : {
        v: 1,
        mode: local?.mode === 'menu' ? 'menu' : 'story',
        chapterIndex: cloudChapterIdx,
        slotIdx: sameChapter ? local.slotIdx : 0,
        observationLog: sameChapter ? { ...local.observationLog } : emptyLog,
        caseSolved: sameChapter ? local.caseSolved : false,
        briefingSeen: sameChapter ? local.briefingSeen : false,
        storyInProgress: true,
        storyCompleted: false,
        playerName: cloud.nickname || local?.playerName || '',
        chapterErrors: [...cloud.chapterErrors],
        score: cloud.score,
        updatedAt: cloudTime || Date.now()
      };

  SaveGame.write(synced);
}
