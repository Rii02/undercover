/**
 * Layar masuk / daftar. Dua peran: Murid (masuk ke game) dan Guru (masuk ke rekap skor). Semua teks dari pengguna dipasang
 * lewat textContent/value, tidak pernah innerHTML. Warna memakai variabel tema di index.html (terang/gelap).
 *
 * Alur: showLoginScreen() menampilkan overlay penuh dan mengembalikan Promise yang selesai saat akun berhasil masuk/daftar.
 */
import type { AuthService, Role, UserProfile } from '../auth/types';

const STYLE_ID = 'loginStyle';
const CSS = `
#loginOverlay{position:fixed; inset:0; z-index:1050; overflow:auto; background:var(--bg); color:var(--text);
  display:flex; align-items:flex-start; justify-content:center; padding:max(16px, env(safe-area-inset-top, 0px)) 16px 96px}
#loginCard{width:100%; max-width:440px; margin:auto 0; background:var(--panel); border:3px solid var(--accent); border-radius:20px;
  padding:clamp(20px,4vw,32px); box-shadow:0 14px 48px var(--shadow-lg)}
#loginCard h1{margin:0 0 4px; font-size:clamp(1.4rem,3vw,1.8rem); line-height:1.2; text-align:center}
#loginCard .loginSub{margin:0 0 18px; text-align:center; opacity:.75; font-size:.95rem}
#loginCard .seg{display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-bottom:12px}
#loginCard .seg label{display:block; position:relative}
#loginCard .seg input{position:absolute; opacity:0; inset:0; width:100%; height:100%; margin:0; cursor:pointer}
#loginCard .seg span{display:block; text-align:center; padding:10px 8px; border:2px solid var(--wire); border-radius:12px; font-weight:700; background:var(--bg)}
#loginCard .seg input:checked + span{border-color:var(--accent); background:var(--accent); color:#2a1900}
#loginCard .seg input:focus-visible + span{outline:3px solid var(--good); outline-offset:2px}
#loginCard .tabs{display:grid; grid-template-columns:1fr 1fr; border-bottom:2px solid var(--off); margin-bottom:14px}
#loginCard .tabs button{background:none; border:none; border-bottom:3px solid transparent; margin-bottom:-2px; padding:10px 4px; color:var(--text);
  font:inherit; font-weight:700; opacity:.65; cursor:pointer}
#loginCard .tabs button[aria-selected="true"]{opacity:1; border-bottom-color:var(--accent)}
#loginCard .tabs button:focus-visible{outline:3px solid var(--good); outline-offset:-3px; border-radius:6px}
#loginCard .fld{margin-bottom:12px}
#loginCard .fld label{display:block; font-weight:700; font-size:.9rem; margin-bottom:4px}
#loginCard .fld small{display:block; opacity:.7; font-size:.8rem; margin-top:3px}
#loginCard .fld input{width:100%; padding:11px 12px; border-radius:10px; border:2px solid var(--wire); background:var(--bg); color:var(--text); font:inherit}
#loginCard .fld input:focus-visible{outline:3px solid var(--good); outline-offset:1px; border-color:var(--accent)}
#loginCard .fld input[aria-invalid="true"]{border-color:var(--bad)}
#loginCard .showpw{display:flex; align-items:center; gap:8px; font-size:.88rem; margin:-2px 0 12px; cursor:pointer}
#loginCard .err{min-height:1.4em; margin:0 0 10px; color:var(--bad-text); font-weight:700; font-size:.92rem}
#loginCard .go{width:100%; padding:13px; border:none; border-radius:12px; background:var(--good); color:#08251c; font:inherit; font-weight:800; font-size:1.05rem; cursor:pointer}
#loginCard .go:disabled{opacity:.6; cursor:progress}
#loginCard .go:focus-visible{outline:3px solid var(--accent); outline-offset:2px}
#loginCard .where{margin:14px 0 0; text-align:center; font-size:.8rem; opacity:.7}
`;

type Mode = 'masuk' | 'daftar';

interface Field { id: string; label: string; type: 'text' | 'password'; autocomplete: string; placeholder?: string; maxLength?: number; help?: string }

function fieldsFor(role: Role, mode: Mode): Field[] {
  const user: Field = { id: 'username', label: 'Username', type: 'text', autocomplete: 'username', placeholder: 'mis. budi_01', maxLength: 20 };
  if (mode === 'masuk') return [user, { id: 'password', label: 'Sandi', type: 'password', autocomplete: 'current-password', maxLength: 64 }];
  const nama: Field = { id: 'nama', label: 'Nama lengkap', type: 'text', autocomplete: 'name', placeholder: 'mis. Budi Santoso', maxLength: 40 };
  const pw: Field = { id: 'password', label: 'Sandi', type: 'password', autocomplete: 'new-password', maxLength: 64, help: 'Minimal 6 karakter.' };
  const pw2: Field = { id: 'password2', label: 'Ulangi sandi', type: 'password', autocomplete: 'new-password', maxLength: 64 };
  if (role === 'murid') {
    return [nama, { id: 'kelas', label: 'Kelas (boleh dikosongkan)', type: 'text', autocomplete: 'off', placeholder: 'mis. X-1', maxLength: 12 },
      { ...user, help: '3–20 karakter: huruf kecil, angka, titik, atau garis bawah.' }, pw, pw2];
  }
  return [nama, { ...user, help: '3–20 karakter: huruf kecil, angka, titik, atau garis bawah.' }, pw, pw2,
    { id: 'kode', label: 'Kode guru', type: 'password', autocomplete: 'off', help: 'Kode diberikan oleh pengelola game.' }];
}

function make<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

export function showLoginScreen(auth: AuthService): Promise<UserProfile> {
  if (!document.getElementById(STYLE_ID)) {
    const st = make('style'); st.id = STYLE_ID; st.textContent = CSS; document.head.appendChild(st);
  }
  document.getElementById('loginOverlay')?.remove();

  return new Promise<UserProfile>(resolve => {
    let role: Role = 'murid';
    let mode: Mode = 'masuk';

    const overlay = make('div'); overlay.id = 'loginOverlay';
    overlay.setAttribute('role', 'dialog'); overlay.setAttribute('aria-modal', 'true'); overlay.setAttribute('aria-labelledby', 'loginTitle');
    const form = make('form'); form.id = 'loginCard'; form.noValidate = true;

    const title = make('h1', undefined, '🕵️ Undercover'); title.id = 'loginTitle';
    const sub = make('p', 'loginSub');

    // ---- peran (radio asli, supaya bisa dipakai dengan keyboard dan pembaca layar)
    const seg = make('div', 'seg'); seg.setAttribute('role', 'radiogroup'); seg.setAttribute('aria-label', 'Peran');
    const roleInputs: Record<Role, HTMLInputElement> = {} as Record<Role, HTMLInputElement>;
    (['murid', 'guru'] as Role[]).forEach(r => {
      const lab = make('label'); const inp = make('input'); inp.type = 'radio'; inp.name = 'role'; inp.value = r; inp.checked = r === role;
      inp.addEventListener('change', () => { role = r; render(); });
      lab.append(inp, make('span', undefined, r === 'murid' ? '🎓 Murid' : '🧑‍🏫 Guru'));
      roleInputs[r] = inp; seg.appendChild(lab);
    });

    // ---- tab masuk/daftar
    const tabs = make('div', 'tabs'); tabs.setAttribute('role', 'tablist');
    const tabBtn: Record<Mode, HTMLButtonElement> = {} as Record<Mode, HTMLButtonElement>;
    (['masuk', 'daftar'] as Mode[]).forEach(m => {
      const b = make('button', undefined, m === 'masuk' ? 'Masuk' : 'Daftar'); b.type = 'button'; b.setAttribute('role', 'tab');
      b.addEventListener('click', () => { mode = m; render(); });
      tabBtn[m] = b; tabs.appendChild(b);
    });

    const fieldsBox = make('div');
    const showPw = make('label', 'showpw'); const showPwCb = make('input'); showPwCb.type = 'checkbox';
    showPw.append(showPwCb, make('span', undefined, 'Tampilkan sandi'));
    showPwCb.addEventListener('change', () => {
      form.querySelectorAll<HTMLInputElement>('input[data-pw="1"]').forEach(i => { i.type = showPwCb.checked ? 'text' : 'password'; });
    });
    const err = make('p', 'err'); err.setAttribute('role', 'alert'); err.setAttribute('aria-live', 'assertive');
    const go = make('button', 'go'); go.type = 'submit';
    const where = make('p', 'where', `💾 Akun dan skor tersimpan: ${auth.storageLabel}.`);

    form.append(title, sub, seg, tabs, fieldsBox, showPw, err, go, where);
    overlay.appendChild(form);

    const input = (id: string) => form.querySelector<HTMLInputElement>(`#f_${id}`);
    const val = (id: string) => input(id)?.value ?? '';

    function setError(msg: string, fieldId?: string): void {
      err.textContent = msg;
      form.querySelectorAll('input[aria-invalid]').forEach(i => i.removeAttribute('aria-invalid'));
      if (fieldId) { const i = input(fieldId); if (i) { i.setAttribute('aria-invalid', 'true'); i.focus(); } }
    }

    function render(): void {
      roleInputs[role].checked = true;
      sub.textContent = mode === 'masuk'
        ? (role === 'murid' ? 'Masuk untuk bermain.' : 'Masuk untuk melihat rekap skor siswa.')
        : (role === 'murid' ? 'Buat akun murid baru.' : 'Buat akun guru (perlu kode guru).');
      (['masuk', 'daftar'] as Mode[]).forEach(m => tabBtn[m].setAttribute('aria-selected', String(m === mode)));
      go.textContent = mode === 'masuk' ? 'Masuk' : 'Daftar dan masuk';
      fieldsBox.textContent = '';
      fieldsFor(role, mode).forEach(f => {
        const wrap = make('div', 'fld'); const lab = make('label', undefined, f.label); lab.htmlFor = `f_${f.id}`;
        const inp = make('input'); inp.id = `f_${f.id}`; inp.name = f.id; inp.type = f.type; inp.setAttribute('autocomplete', f.autocomplete);
        inp.setAttribute('autocapitalize', 'none'); inp.spellcheck = false;
        if (f.type === 'password') inp.dataset.pw = '1';
        if (f.placeholder) inp.placeholder = f.placeholder;
        if (f.maxLength) inp.maxLength = f.maxLength;
        wrap.append(lab, inp);
        if (f.help) wrap.appendChild(make('small', undefined, f.help));
        fieldsBox.appendChild(wrap);
      });
      showPwCb.checked = false;
      showPw.style.display = fieldsFor(role, mode).some(f => f.type === 'password') ? '' : 'none';
      setError('');
      (input('nama') ?? input('username'))?.focus();
    }

    form.addEventListener('submit', async ev => {
      ev.preventDefault();
      if (go.disabled) return;
      setError('');
      const username = val('username'), password = val('password');
      if (mode === 'daftar' && password !== val('password2')) { setError('Kedua sandi tidak sama.', 'password2'); return; }
      if (mode === 'masuk' && (!username.trim() || !password)) { setError('Isi username dan sandi.', username.trim() ? 'password' : 'username'); return; }
      go.disabled = true;
      try {
        const res = mode === 'masuk'
          ? await auth.login({ role, username, password })
          : await auth.register({ role, username, password, nama: val('nama'), kelas: val('kelas'), inviteCode: val('kode') });
        if (!res.ok) { setError(res.error, res.field); return; }
        overlay.remove();
        document.body.style.overflow = '';
        resolve(res.value);
      } catch {
        setError('Terjadi kesalahan. Coba lagi.');
      } finally {
        go.disabled = false;
      }
    });

    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden';
    render();
  });
}
