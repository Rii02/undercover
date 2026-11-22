/**
 * Pengaturan akun mode lokal (sementara, sebelum Supabase).
 *
 * TEACHER_INVITE_CODE: kode yang harus diisi saat mendaftar sebagai guru. Karena berada di kode sisi klien, kode ini TIDAK
 * aman (siapa pun yang membuka kode sumber bisa membacanya). Ganti dengan kode milikmu; saat Supabase dipakai, peran guru
 * diberikan oleh server (mis. kolom role pada tabel profil yang hanya bisa diubah admin), bukan kode di klien.
 */
export const TEACHER_INVITE_CODE = 'GURU-UNDERCOVER';
