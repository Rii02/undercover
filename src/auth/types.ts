/**
 * Kontrak akun & rekap skor. Implementasi sekarang: penyimpanan lokal di browser (LocalAuth, LocalScoreRepository).
 * Nanti diganti implementasi Supabase cukup dengan mengubah src/auth/services.ts; UI dan game tidak perlu berubah.
 *
 * Pemetaan ke rancangan basis data (proposal):
 *   UserProfile     -> tabel profil (id = auth.users.id, role, nama, kelas)
 *   StudentProgress -> ProgresChapter (status_selesai & jumlah_kesalahan per chapter) + skor total
 * Semua metode async supaya bentuknya sama dengan pemanggilan jaringan ke Supabase.
 */
export type Role = 'murid' | 'guru';

export interface UserProfile {
  id: string;
  role: Role;
  /** Nama pengguna untuk masuk (huruf kecil). */
  username: string;
  /** Nama lengkap (tampil di rekap guru). */
  nama: string;
  /** Kelas, hanya untuk murid (opsional). */
  kelas?: string;
  createdAt: string;
}

export interface RegisterInput {
  role: Role;
  username: string;
  password: string;
  nama: string;
  kelas?: string;
  /** Kode undangan guru (wajib untuk role guru). */
  inviteCode?: string;
}

export interface LoginInput {
  role: Role;
  username: string;
  password: string;
}

/** Hasil operasi: berhasil membawa nilai, gagal membawa pesan yang aman ditampilkan (dan nama kolom yang bermasalah bila ada). */
export type AuthResult<T> = { ok: true; value: T } | { ok: false; error: string; field?: string };

export interface AuthService {
  /** Keterangan tempat data disimpan, ditampilkan ke pengguna (mis. "Lokal (browser ini)"). */
  readonly storageLabel: string;
  register(input: RegisterInput): Promise<AuthResult<UserProfile>>;
  login(input: LoginInput): Promise<AuthResult<UserProfile>>;
  logout(): Promise<void>;
  currentUser(): Promise<UserProfile | null>;
  /** Daftar semua murid. Hanya boleh oleh guru (selain guru: daftar kosong). */
  listStudents(): Promise<UserProfile[]>;
  /** Hapus akun & data satu murid. Hanya boleh oleh guru. */
  deleteStudent(studentId: string): Promise<AuthResult<void>>;
}

export type StoryStatus = 'belum' | 'main' | 'tamat';

export interface StudentProgress {
  studentId: string;
  /** Nama panggilan karakter Story. */
  nickname: string;
  /** Chapter yang sedang/terakhir dimainkan (1..6). */
  currentChapter: number;
  /** Jumlah chapter yang sudah selesai (0..6). */
  chaptersDone: number;
  /** Jumlah salah EKSEKUSI_BOBOL() per chapter (panjang 6). */
  chapterErrors: number[];
  /** Skor total 0..100 (100 - 5 per kesalahan, minimum 0). */
  score: number;
  status: StoryStatus;
  /** Waktu terakhir progres disimpan (ISO 8601). */
  updatedAt: string;
}

export interface ScoreRepository {
  readonly storageLabel: string;
  /** Simpan/ganti progres satu murid. Murid hanya boleh menyimpan progresnya sendiri. */
  saveProgress(p: StudentProgress): Promise<void>;
  getProgress(studentId: string): Promise<StudentProgress | null>;
  /** Semua progres murid. Hanya boleh oleh guru. */
  listProgress(): Promise<StudentProgress[]>;
  /** Hapus/reset progres satu murid. Hanya boleh oleh guru. */
  deleteProgress(studentId: string): Promise<AuthResult<void>>;
}
