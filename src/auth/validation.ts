/** Validasi input form akun. Fungsi murni (mudah diuji). Hasil: nilai yang sudah dibersihkan atau pesan galat berbahasa Indonesia. */
export type Checked<T> = { ok: true; value: T } | { ok: false; error: string };

const CONTROL = /[\u0000-\u001f\u007f<>]/g;

export function checkUsername(raw: string): Checked<string> {
  const v = raw.trim().toLowerCase();
  if (!/^[a-z0-9_.]{3,20}$/.test(v)) return { ok: false, error: 'Username 3–20 karakter: huruf kecil, angka, titik, atau garis bawah.' };
  return { ok: true, value: v };
}

export function checkPassword(pw: string): Checked<string> {
  if (pw.length < 6) return { ok: false, error: 'Sandi minimal 6 karakter.' };
  if (pw.length > 64) return { ok: false, error: 'Sandi maksimal 64 karakter.' };
  return { ok: true, value: pw };
}

export function checkNama(raw: string): Checked<string> {
  const v = raw.replace(CONTROL, '').replace(/\s+/g, ' ').trim();
  if (v.length < 2 || v.length > 40) return { ok: false, error: 'Nama lengkap 2–40 karakter.' };
  return { ok: true, value: v };
}

/** Kelas boleh kosong. */
export function checkKelas(raw: string): Checked<string> {
  const v = raw.replace(CONTROL, '').replace(/\s+/g, ' ').trim();
  if (v.length > 12) return { ok: false, error: 'Kelas maksimal 12 karakter (mis. X-1).' };
  return { ok: true, value: v };
}
