/**
 * Layar masuk / daftar. Dua peran: Murid (masuk ke game) dan Guru (masuk ke rekap skor).
 * Semua teks dari pengguna dipasang lewat textContent/value, tidak pernah innerHTML.
 * Warna memakai variabel tema di index.html (terang/gelap).
 */
import type { AuthService, Role, UserProfile } from '../auth/types';
import { gateSvg } from './GateShapes';

const STYLE_ID = 'loginStyle';
const CSS = `
#loginOverlay{
  position:fixed; inset:0; z-index:1050; overflow:auto;
  background:var(--bg); color:var(--text);
  background-image:
    linear-gradient(to right, rgba(128,145,175,.07) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(128,145,175,.07) 1px, transparent 1px);
  background-size:28px 28px;
  display:flex; justify-content:center;
  padding:max(16px, env(safe-area-inset-top, 0px)) 16px max(72px, env(safe-area-inset-bottom, 16px));
}
#loginCard{
  width:100%; max-width:760px; margin:auto;
  background:var(--panel); border:2px solid var(--wire); border-radius:16px;
  box-shadow:0 18px 50px var(--shadow-lg);
  display:grid; grid-template-columns:minmax(220px, .9fr) 1.25fr;
  overflow:hidden;
}
#loginBrand{
  background:var(--bg); border-right:2px solid var(--off);
  padding:clamp(20px, 3vw, 30px);
  display:flex; flex-direction:column; justify-content:center; gap:18px;
}
#loginBrand .brand-tag{
  display:inline-block; align-self:center;
  font-family:'Courier New', monospace; font-size:.72rem; font-weight:700; letter-spacing:.1em;
  padding:4px 9px; border-radius:6px;
  border:1px solid var(--accent); color:var(--accent-text);
  text-transform:uppercase;
}
#loginBrand .brand-hero{
  display:flex; flex-direction:column; align-items:center; text-align:center; gap:12px;
}
#loginBrand .brand-sprite{
  width:72px; height:72px; border-radius:12px;
  background:var(--panel); border:2px solid var(--accent);
  display:flex; align-items:center; justify-content:center;
  overflow:hidden; box-shadow:0 4px 14px rgba(0,0,0,.25);
}
#loginBrand .brand-sprite-img{
  width:100%; height:100%; object-fit:cover; display:block;
}
#loginBrand h1{
  margin:0; font-size:clamp(1.45rem, 2.4vw, 1.85rem); line-height:1.15; letter-spacing:-.01em;
}
#loginBrand .brand-desc{
  margin:0; font-size:.88rem; line-height:1.5; opacity:.78;
}
#loginBrand .brand-gates{
  display:flex; align-items:center; justify-content:center; gap:10px; padding-top:12px; border-top:1px solid var(--off);
  opacity:.75;
}
#loginBrand .brand-gates svg{ width:42px; height:auto; display:block; }

#loginFormPane{
  padding:clamp(20px, 3vw, 30px);
  display:flex; flex-direction:column; justify-content:center;
}
#loginFormPane .loginSub{ margin:0 0 14px; opacity:.78; font-size:.9rem; }
#loginFormPane .tabs{
  display:grid; grid-template-columns:1fr 1fr; gap:6px;
  padding:4px; border-radius:10px; background:var(--bg); border:1px solid var(--off);
  margin-bottom:16px;
}
#loginFormPane .tabs button{
  background:none; border:none; border-radius:7px; padding:9px 8px;
  color:var(--text); font:inherit; font-weight:700; font-size:.9rem;
  opacity:.68; cursor:pointer; transition:background .15s, color .15s, opacity .15s;
}
#loginFormPane .tabs button[aria-selected="true"]{
  opacity:1; background:var(--accent); color:#2a1900;
}
#loginFormPane .tabs button:focus-visible{ outline:3px solid var(--good); outline-offset:1px; }
#loginFormPane .fld{ margin-bottom:11px; }
#loginFormPane .fld label{ display:block; font-weight:700; font-size:.84rem; margin-bottom:4px; }
#loginFormPane .fld small{ display:block; opacity:.7; font-size:.76rem; margin-top:3px; }
#loginFormPane .fld input{
  width:100%; padding:10px 12px; border-radius:9px;
  border:2px solid var(--wire); background:var(--bg); color:var(--text); font:inherit; font-size:.94rem;
  transition:border-color .15s;
}
#loginFormPane .fld input:focus-visible{ outline:none; border-color:var(--accent); }
#loginFormPane .fld input[aria-invalid="true"]{ border-color:var(--bad); }
#loginFormPane .showpw{ display:inline-flex; align-items:center; gap:8px; font-size:.84rem; margin:0 0 12px; cursor:pointer; opacity:.85; }
#loginFormPane .err{ min-height:1.3em; margin:0 0 10px; color:var(--bad-text); font-weight:700; font-size:.86rem; }
#loginFormPane .go{
  width:100%; padding:12px; border:none; border-radius:10px;
  background:var(--good); color:#08251c; font:inherit; font-weight:800; font-size:1rem;
  cursor:pointer; transition:transform .08s, filter .15s;
}
#loginFormPane .go:hover:not(:disabled){ filter:brightness(1.06); }
#loginFormPane .go:active:not(:disabled){ transform:translateY(1px); }
#loginFormPane .go:disabled{ opacity:.6; cursor:progress; }
#loginFormPane .go:focus-visible{ outline:3px solid var(--accent); outline-offset:2px; }

@media (max-width: 640px){
  #loginCard{ grid-template-columns:1fr; max-width:420px; }
  #loginBrand{ border-right:none; border-bottom:2px solid var(--off); padding:18px 20px; gap:10px; }
  #loginBrand .brand-tag{ align-self:flex-start; }
  #loginBrand .brand-hero{ flex-direction:row; align-items:center; text-align:left; }
  #loginBrand .brand-sprite{ width:56px; height:56px; flex:none; }
  #loginBrand .brand-gates{ display:none; }
}
@media (max-height: 540px){
  #loginOverlay{ padding:10px 14px 10px 64px; }
  #loginCard{ max-height:calc(100dvh - 20px); }
  #loginBrand{ justify-content:center; padding:14px 16px; gap:10px; }
  #loginBrand .brand-sprite{ width:54px; height:54px; }
  #loginBrand .brand-desc{ font-size:.8rem; line-height:1.4; }
  #loginBrand .brand-gates{ display:none; }
  #loginFormPane{ justify-content:flex-start; overflow-y:auto; padding:14px 18px; }
  #loginFormPane .loginSub{ margin:0 0 8px; font-size:.82rem; }
  #loginFormPane .tabs{ margin-bottom:10px; }
  #loginFormPane .tabs button{ padding:7px 8px; font-size:.85rem; }
  #loginFormPane .fields-box:has(.fld:nth-child(3)){
    display:grid; grid-template-columns:1fr 1fr; gap:8px 10px; margin-bottom:8px;
  }
  #loginFormPane .fields-box:has(.fld:nth-child(3)) .fld{ margin-bottom:0; }
  #loginFormPane .fields-box:has(.fld:nth-child(3)) .fld:nth-child(3){ grid-column:1 / -1; }
  #loginFormPane .fld{ margin-bottom:8px; }
  #loginFormPane .fld label{ font-size:.78rem; margin-bottom:2px; }
  #loginFormPane .fld input{ padding:7px 10px; font-size:.86rem; }
  #loginFormPane .fld small{ font-size:.7rem; line-height:1.25; }
  #loginFormPane .showpw{ font-size:.8rem; margin:2px 0 8px; }
  #loginFormPane .err{ margin:0 0 6px; font-size:.8rem; }
  #loginFormPane .go{ padding:10px; font-size:.92rem; }
}
`;

type Mode = 'masuk' | 'daftar';

interface Field {
  id: string;
  label: string;
  type: 'text' | 'password';
  autocomplete: string;
  placeholder?: string;
  maxLength?: number;
  help?: string;
}

function fieldsFor(role: Role, mode: Mode): Field[] {
  const user: Field = { id: 'username', label: 'Username', type: 'text', autocomplete: 'username', placeholder: 'budi', maxLength: 20 };
  if (mode === 'masuk') return [user, { id: 'password', label: 'Sandi', type: 'password', autocomplete: 'current-password', maxLength: 64 }];
  const nama: Field = { id: 'nama', label: 'Nama lengkap', type: 'text', autocomplete: 'name', placeholder: 'Budi Santoso', maxLength: 40 };
  const pw: Field = { id: 'password', label: 'Sandi', type: 'password', autocomplete: 'new-password', maxLength: 64, help: 'Minimal 6 karakter.' };
  const pw2: Field = { id: 'password2', label: 'Ulangi sandi', type: 'password', autocomplete: 'new-password', maxLength: 64 };
  if (role === 'murid') {
    return [nama, { id: 'kelas', label: 'Kelas', type: 'text', autocomplete: 'off', placeholder: 'X-1', maxLength: 12 },
      { ...user, help: '3–20 karakter: huruf kecil, angka, titik, atau garis bawah.' }, pw, pw2];
  }
  return [nama, { ...user, help: '3–20 karakter: huruf kecil, angka, titik, atau garis bawah.' }, pw, pw2];
}

function make<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function buildIconBadge(): HTMLDivElement {
  const wrap = make('div', 'brand-sprite');
  const img = make('img', 'brand-sprite-img');
  img.src = '/icons/icon-192.png';
  img.alt = 'Ikon Undercover';
  wrap.appendChild(img);
  return wrap;
}

export function showLoginScreen(auth: AuthService, role: Role = 'murid'): Promise<UserProfile> {
  if (!document.getElementById(STYLE_ID)) {
    const st = make('style'); st.id = STYLE_ID; st.textContent = CSS; document.head.appendChild(st);
  }
  document.getElementById('loginOverlay')?.remove();

  return new Promise<UserProfile>(resolve => {
    let mode: Mode = 'masuk';

    const overlay = make('div'); overlay.id = 'loginOverlay';
    overlay.setAttribute('role', 'dialog'); overlay.setAttribute('aria-modal', 'true'); overlay.setAttribute('aria-labelledby', 'loginTitle');
    const card = make('div'); card.id = 'loginCard';

    // ---- Panel kiri: identitas game
    const brand = make('aside'); brand.id = 'loginBrand';
    const tag = make('span', 'brand-tag', role === 'guru' ? 'PORTAL GURU' : 'MISI PENYAMARAN');
    const hero = make('div', 'brand-hero');
    const title = make('h1', undefined, role === 'guru' ? 'Undercover' : 'Undercover'); title.id = 'loginTitle';
    const desc = make('p', 'brand-desc', role === 'guru'
      ? 'Pantau progres chapter dan rekap skor gerbang logika seluruh siswa.'
      : 'Kasus Kejahatan Siber — menyamar, amati target, dan pecahkan rangkaian gerbang logika.');
    hero.append(buildIconBadge(), title, desc);

    const gates = make('div', 'brand-gates');
    gates.setAttribute('aria-hidden', 'true');
    (['AND', 'XOR', 'NOT'] as const).forEach(g => {
      const slot = make('span');
      slot.innerHTML = gateSvg(g, { fill: 'var(--off)', bubbleFill: 'var(--panel)' });
      gates.appendChild(slot);
    });
    brand.append(tag, hero, gates);

    // ---- Panel kanan: form masuk / daftar
    const form = make('form'); form.id = 'loginFormPane'; form.noValidate = true;
    const sub = make('p', 'loginSub');

    const tabs = make('div', 'tabs'); tabs.setAttribute('role', 'tablist');
    const tabBtn: Record<Mode, HTMLButtonElement> = {} as Record<Mode, HTMLButtonElement>;
    (['masuk', 'daftar'] as Mode[]).forEach(m => {
      const b = make('button', undefined, m === 'masuk' ? 'Masuk' : 'Daftar'); b.type = 'button'; b.setAttribute('role', 'tab');
      b.addEventListener('click', () => { mode = m; render(); });
      tabBtn[m] = b; tabs.appendChild(b);
    });

    const fieldsBox = make('div', 'fields-box');
    const showPw = make('label', 'showpw'); const showPwCb = make('input'); showPwCb.type = 'checkbox';
    showPw.append(showPwCb, make('span', undefined, 'Tampilkan sandi'));
    showPwCb.addEventListener('change', () => {
      form.querySelectorAll<HTMLInputElement>('input[data-pw="1"]').forEach(i => { i.type = showPwCb.checked ? 'text' : 'password'; });
    });
    const err = make('p', 'err'); err.setAttribute('role', 'alert'); err.setAttribute('aria-live', 'assertive');
    const go = make('button', 'go'); go.type = 'submit';

    form.append(sub, tabs, fieldsBox, showPw, err, go);
    card.append(brand, form);
    overlay.appendChild(card);

    const input = (id: string) => form.querySelector<HTMLInputElement>(`#f_${id}`);
    const val = (id: string) => input(id)?.value ?? '';

    function setError(msg: string, fieldId?: string): void {
      err.textContent = msg;
      form.querySelectorAll('input[aria-invalid]').forEach(i => i.removeAttribute('aria-invalid'));
      if (fieldId) { const i = input(fieldId); if (i) { i.setAttribute('aria-invalid', 'true'); i.focus(); } }
    }

    function render(): void {
      sub.textContent = mode === 'masuk'
        ? (role === 'murid' ? 'Masuk ke akun untuk melanjutkan misi.' : 'Masuk untuk melihat rekap skor siswa.')
        : (role === 'murid' ? 'Buat akun murid baru.' : 'Buat akun guru baru.');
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
