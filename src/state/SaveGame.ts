import type { TimeSlot, HouseStatus } from './GameState';

/**
 * Penyimpanan progres di localStorage supaya refresh halaman tidak mengembalikan pemain ke menu awal.
 * Yang disimpan: mode (menu/story/sim), chapter, slot waktu, catatan observasi, status kasus, & apakah briefing sudah dibaca.
 * Yang TIDAK disimpan: posisi pemain/NPC, isi interior, dan progres minigame — pemain kembali ke titik awal peta chapter itu.
 */
export type GameMode = 'menu' | 'story' | 'sim';

export interface SaveData {
  v: 1;
  mode: GameMode;
  chapterIndex: number;
  slotIdx: number;
  observationLog: Record<TimeSlot, HouseStatus | null>;
  caseSolved: boolean;
  briefingSeen: boolean;
  /** Ada Story yang belum tamat (dipakai tombol "Lanjutkan Story" di menu). Opsional utk kompatibilitas simpanan lama. */
  storyInProgress?: boolean;
  /** Nama panggilan pemain (karakter Story). Opsional utk kompatibilitas simpanan lama. */
  playerName?: string;
  /** Jumlah salah menekan EKSEKUSI_BOBOL() per chapter (indeks = chapterIndex). Skor dihitung dari sini. */
  chapterErrors?: number[];
  /** Skor total saat disimpan (hanya catatan; saat dimuat skor dihitung ulang dari chapterErrors). */
  score?: number;
  /** Story sudah tamat (sampai Mission Complete). Dipakai rekap guru; opsional utk kompatibilitas simpanan lama. */
  storyCompleted?: boolean;
  /** Timestamp lokal terakhir disimpan (ms epoch), dipakai pembanding sinkronisasi lintas perangkat. */
  updatedAt?: number;
}

const BASE_KEY = 'detektifBakso.save.v1';
/** Simpanan dipisah per akun (komputer sekolah dipakai bergantian). Tanpa akun (mis. uji/harness) dipakai kunci dasar. */
let userId: string | null = null;
const key = (): string => (userId ? `${BASE_KEY}:${userId}` : BASE_KEY);

export const SaveGame = {
  /** Pilih akun pemilik simpanan; panggil setelah login, sebelum game dimulai. */
  useUser(id: string | null): void { userId = id; },
  read(): SaveData | null {
    try {
      const raw = localStorage.getItem(key());
      if (!raw) return null;
      const d = JSON.parse(raw);
      if (!d || d.v !== 1 || !['menu', 'story', 'sim'].includes(d.mode)) return null;
      if (!Number.isInteger(d.chapterIndex) || !Number.isInteger(d.slotIdx)) return null;
      return d as SaveData;
    } catch {
      return null; // storage diblokir / data rusak -> mulai dari menu
    }
  },
  write(d: SaveData): void {
    try { localStorage.setItem(key(), JSON.stringify({ ...d, updatedAt: d.updatedAt ?? Date.now() })); } catch { /* abaikan: mis. mode privat */ }
  },
  clear(): void {
    try { localStorage.removeItem(key()); } catch { /* abaikan */ }
  }
};