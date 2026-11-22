/**
 * Dasbor guru: rekap skor semua murid (nama, kelas, nama karakter, progres chapter, kesalahan, skor, status, terakhir main),
 * dengan pencarian, filter kelas/status, urutan kolom, rincian kesalahan per chapter, dan ekspor CSV.
 *
 * Data diambil lewat AuthService (daftar murid) + ScoreRepository (progres) sehingga sumbernya bisa diganti ke Supabase tanpa
 * mengubah file ini. Semua teks dari pengguna dipasang lewat textContent (nama murid tidak pernah dianggap HTML).
 */
import type { AuthService, ScoreRepository, StudentProgress, StoryStatus, UserProfile } from '../auth/types';
import { toCsv } from '../auth/csv';
import { currentTheme, toggleTheme } from './ThemeToggle';

const STYLE_ID = 'teacherStyle';
const TOTAL_CHAPTERS = 6;

const CSS = `
#teacherOverlay{position:fixed; inset:0; z-index:1050; overflow:auto; background:var(--bg); color:var(--text); padding:max(14px, env(safe-area-inset-top, 0px)) 14px 96px}
#teacherOverlay .tWrap{max-width:1240px; margin:0 auto}
#teacherOverlay header{display:flex; flex-wrap:wrap; gap:10px 16px; align-items:center; justify-content:space-between; margin-bottom:12px}
#teacherOverlay h1{margin:0; font-size:clamp(1.3rem,3vw,1.8rem)}
#teacherOverlay .who{margin:2px 0 0; opacity:.75; font-size:.9rem}
#teacherOverlay .btns{display:flex; flex-wrap:wrap; gap:8px}
#teacherOverlay .btn{padding:9px 14px; border-radius:10px; border:2px solid var(--wire); background:var(--panel); color:var(--text); font:inherit; font-weight:700; cursor:pointer}
#teacherOverlay .btn:hover{border-color:var(--accent)}
#teacherOverlay .btn:focus-visible,#teacherOverlay select:focus-visible,#teacherOverlay input:focus-visible{outline:3px solid var(--good); outline-offset:2px}
#teacherOverlay .btn.primary{background:var(--accent); border-color:var(--accent); color:#2a1900}
#teacherOverlay .note{margin:0 0 12px; padding:10px 12px; border-radius:10px; border:2px solid var(--accent); background:var(--panel); font-size:.88rem}
#teacherOverlay .stats{display:grid; grid-template-columns:repeat(auto-fit,minmax(130px,1fr)); gap:10px; margin-bottom:12px}
#teacherOverlay .stat{background:var(--panel); border:2px solid var(--off); border-radius:12px; padding:10px 12px}
#teacherOverlay .stat b{display:block; font-size:1.5rem; line-height:1.2}
#teacherOverlay .stat span{font-size:.8rem; opacity:.75}
#teacherOverlay .ctl{display:flex; flex-wrap:wrap; gap:8px; margin-bottom:10px}
#teacherOverlay .ctl input,#teacherOverlay .ctl select{padding:9px 10px; border-radius:10px; border:2px solid var(--wire); background:var(--panel); color:var(--text); font:inherit}
#teacherOverlay .ctl input{flex:1 1 220px; min-width:160px}
#teacherOverlay .tbox{overflow-x:auto; border:2px solid var(--off); border-radius:12px; background:var(--panel)}
#teacherOverlay table{width:100%; border-collapse:collapse; font-size:.92rem; min-width:820px}
#teacherOverlay caption{position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0)}
#teacherOverlay th,#teacherOverlay td{padding:9px 10px; text-align:left; border-bottom:1px solid var(--off); vertical-align:middle}
#teacherOverlay th{background:var(--bg); font-size:.8rem; white-space:nowrap; position:sticky; top:0}
#teacherOverlay th button{all:unset; cursor:pointer; font-weight:800; padding:2px 0}
#teacherOverlay th button:hover{color:var(--accent-text)}
#teacherOverlay th button:focus-visible{outline:3px solid var(--good); outline-offset:2px; border-radius:4px}
#teacherOverlay td small{display:block; opacity:.65}
#teacherOverlay .num{text-align:right; font-variant-numeric:tabular-nums}
#teacherOverlay .bar{display:inline-block; vertical-align:middle; width:70px; height:8px; border-radius:99px; background:var(--off); overflow:hidden; margin-right:6px}
#teacherOverlay .bar i{display:block; height:100%; background:var(--good)}
#teacherOverlay .badge{display:inline-block; padding:2px 9px; border-radius:99px; font-weight:800; font-size:.8rem; border:2px solid currentColor}
#teacherOverlay .good{color:var(--good-text)} #teacherOverlay .warn{color:var(--warn-text)} #teacherOverlay .bad{color:var(--bad-text)} #teacherOverlay .muted{color:var(--text); opacity:.6}
#teacherOverlay tr.detail td{background:var(--bg); font-size:.85rem}
#teacherOverlay .chips{display:flex; flex-wrap:wrap; gap:6px}
#teacherOverlay .chip{padding:3px 9px; border-radius:8px; border:1px solid var(--wire); background:var(--panel)}
#teacherOverlay .empty{padding:26px 14px; text-align:center; opacity:.75}
`;

type SortKey = 'nama' | 'kelas' | 'progres' | 'kesalahan' | 'skor' | 'status' | 'terakhir';
interface Row { s: UserProfile; p: StudentProgress | null }

const STATUS_LABEL: Record<StoryStatus, string> = { belum: 'Belum mulai', main: 'Sedang main', tamat: 'Tamat' };
const STATUS_ORDER: Record<StoryStatus, number> = { tamat: 2, main: 1, belum: 0 };

const totalErrors = (p: StudentProgress | null): number => (p ? p.chapterErrors.reduce((a, b) => a + b, 0) : 0);
const statusOf = (r: Row): StoryStatus => r.p?.status ?? 'belum';
const fmtDate = (iso: string | undefined): string => {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
};

function make<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

export interface TeacherDashboardOptions {
  user: UserProfile;
  auth: AuthService;
  scores: ScoreRepository;
  onLogout: () => void;
}

export function showTeacherDashboard(o: TeacherDashboardOptions): void {
  if (!document.getElementById(STYLE_ID)) { const st = make('style'); st.id = STYLE_ID; st.textContent = CSS; document.head.appendChild(st); }
  document.getElementById('teacherOverlay')?.remove();

  let rows: Row[] = [];
  let sortKey: SortKey = 'nama', sortDir: 1 | -1 = 1;
  let query = '', kelasFilter = '', statusFilter = '';
  const open = new Set<string>();

  const overlay = make('div'); overlay.id = 'teacherOverlay';
  overlay.setAttribute('role', 'main');
  const wrap = make('div', 'tWrap');
  overlay.appendChild(wrap);

  // ---- header
  const header = make('header');
  const titleBox = make('div');
  titleBox.append(make('h1', undefined, '📊 Rekap Skor Siswa'), make('p', 'who', `Masuk sebagai ${o.user.nama} (guru)`));
  const btns = make('div', 'btns');
  const bTheme = make('button', 'btn'); bTheme.type = 'button';
  const refreshTheme = () => { const dark = currentTheme() === 'dark'; bTheme.textContent = dark ? '☀️ Tema terang' : '🌙 Tema gelap'; };
  refreshTheme();
  const bReload = make('button', 'btn', '↻ Muat ulang'); bReload.type = 'button';
  const bCsv = make('button', 'btn primary', '⬇ Ekspor CSV'); bCsv.type = 'button'; bCsv.title = 'Mengekspor baris yang sedang tampil (sesuai filter dan urutan)';
  const bOut = make('button', 'btn', 'Keluar'); bOut.type = 'button';
  btns.append(bTheme, bReload, bCsv, bOut);
  header.append(titleBox, btns);

  const note = make('p', 'note');
  note.textContent = o.scores.storageLabel.startsWith('Lokal')
    ? `Penyimpanan: ${o.scores.storageLabel}. Rekap hanya memuat akun murid yang terdaftar di browser/perangkat ini; setelah terhubung ke database, rekap mencakup semua murid.`
    : `Penyimpanan: ${o.scores.storageLabel}.`;

  const stats = make('div', 'stats');

  // ---- kontrol
  const ctl = make('div', 'ctl');
  const search = make('input'); search.type = 'search'; search.placeholder = 'Cari nama, username, kelas, atau nama karakter'; search.setAttribute('aria-label', 'Cari murid');
  const selKelas = make('select'); selKelas.setAttribute('aria-label', 'Filter kelas');
  const selStatus = make('select'); selStatus.setAttribute('aria-label', 'Filter status');
  [['', 'Semua status'], ['belum', STATUS_LABEL.belum], ['main', STATUS_LABEL.main], ['tamat', STATUS_LABEL.tamat]].forEach(([v, t]) => {
    const op = make('option', undefined, t); op.value = v; selStatus.appendChild(op);
  });
  ctl.append(search, selKelas, selStatus);

  // ---- tabel
  const box = make('div', 'tbox');
  const table = make('table');
  table.appendChild(make('caption', undefined, 'Rekap skor siswa'));
  const thead = table.createTHead().insertRow();
  const cols: { key: SortKey | null; label: string; cls?: string }[] = [
    { key: 'nama', label: 'Nama' }, { key: 'kelas', label: 'Kelas' }, { key: null, label: 'Karakter' },
    { key: 'progres', label: 'Progres' }, { key: 'kesalahan', label: 'Salah', cls: 'num' }, { key: 'skor', label: 'Skor', cls: 'num' },
    { key: 'status', label: 'Status' }, { key: 'terakhir', label: 'Terakhir main' }, { key: null, label: 'Rincian' }
  ];
  const sortBtns = new Map<SortKey, HTMLTableCellElement>();
  cols.forEach(c => {
    const th = make('th'); th.scope = 'col'; if (c.cls) th.className = c.cls;
    if (c.key) {
      const b = make('button', undefined, c.label); b.type = 'button';
      b.addEventListener('click', () => { if (sortKey === c.key) sortDir = (sortDir * -1) as 1 | -1; else { sortKey = c.key as SortKey; sortDir = c.key === 'nama' || c.key === 'kelas' ? 1 : -1; } renderTable(); });
      th.appendChild(b); sortBtns.set(c.key, th);
    } else th.textContent = c.label;
    thead.appendChild(th);
  });
  const tbody = table.createTBody();
  const empty = make('div', 'empty');
  box.append(table, empty);
  wrap.append(header, note, stats, ctl, box);

  // ---- data
  async function load(): Promise<void> {
    const [students, progress] = await Promise.all([o.auth.listStudents(), o.scores.listProgress()]);
    const byId = new Map(progress.map(p => [p.studentId, p]));
    rows = students.map(s => ({ s, p: byId.get(s.id) ?? null }));
    const kelasList = Array.from(new Set(rows.map(r => r.s.kelas ?? '').filter(Boolean))).sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
    const cur = selKelas.value;
    selKelas.textContent = '';
    const all = make('option', undefined, 'Semua kelas'); all.value = ''; selKelas.appendChild(all);
    kelasList.forEach(k => { const op = make('option', undefined, k); op.value = k; selKelas.appendChild(op); });
    selKelas.value = kelasList.includes(cur) ? cur : '';
    kelasFilter = selKelas.value;
    renderStats(); renderTable();
  }

  function visibleRows(): Row[] {
    const q = query.trim().toLowerCase();
    const list = rows.filter(r => {
      if (kelasFilter && (r.s.kelas ?? '') !== kelasFilter) return false;
      if (statusFilter && statusOf(r) !== statusFilter) return false;
      if (!q) return true;
      return [r.s.nama, r.s.username, r.s.kelas ?? '', r.p?.nickname ?? ''].some(t => t.toLowerCase().includes(q));
    });
    const val = (r: Row): number | string => {
      switch (sortKey) {
        case 'nama': return r.s.nama.toLowerCase();
        case 'kelas': return (r.s.kelas ?? '').toLowerCase();
        case 'progres': return r.p ? r.p.chaptersDone : -1;
        case 'kesalahan': return r.p ? totalErrors(r.p) : -1;
        case 'skor': return r.p ? r.p.score : -1;
        case 'status': return STATUS_ORDER[statusOf(r)];
        case 'terakhir': return r.p?.updatedAt ?? '';
      }
    };
    return list.sort((a, b) => {
      const x = val(a), y = val(b);
      const c = typeof x === 'string' && typeof y === 'string' ? x.localeCompare(y, 'id', { numeric: true }) : (x < y ? -1 : x > y ? 1 : 0);
      return c * sortDir || a.s.nama.localeCompare(b.s.nama, 'id');
    });
  }

  function renderStats(): void {
    const played = rows.filter(r => r.p && r.p.status !== 'belum');
    const avg = played.length ? played.reduce((n, r) => n + (r.p as StudentProgress).score, 0) / played.length : null;
    const cards: [string, string][] = [
      [String(rows.length), 'Jumlah murid'], [String(rows.filter(r => statusOf(r) === 'tamat').length), 'Tamat'],
      [String(rows.filter(r => statusOf(r) === 'main').length), 'Sedang main'], [String(rows.filter(r => statusOf(r) === 'belum').length), 'Belum mulai'],
      [avg === null ? '—' : avg.toFixed(1), 'Rata-rata skor (yang sudah main)']
    ];
    stats.textContent = '';
    cards.forEach(([v, l]) => { const c = make('div', 'stat'); c.append(make('b', undefined, v), make('span', undefined, l)); stats.appendChild(c); });
  }

  function renderTable(): void {
    sortBtns.forEach((th, k) => th.setAttribute('aria-sort', k === sortKey ? (sortDir === 1 ? 'ascending' : 'descending') : 'none'));
    const list = visibleRows();
    tbody.textContent = '';
    empty.style.display = list.length ? 'none' : '';
    empty.textContent = rows.length ? 'Tidak ada murid yang cocok dengan pencarian/filter.' : 'Belum ada murid yang terdaftar.';
    list.forEach(r => {
      const p = r.p, st = statusOf(r), tr = tbody.insertRow();
      const nameTd = tr.insertCell(); nameTd.append(make('strong', undefined, r.s.nama), make('small', undefined, '@' + r.s.username));
      tr.insertCell().textContent = r.s.kelas ?? '—';
      tr.insertCell().textContent = p?.nickname ? p.nickname : '—';
      const prog = tr.insertCell(); const done = p?.chaptersDone ?? 0;
      const bar = make('span', 'bar'); const fill = make('i'); fill.style.width = `${Math.round((done / TOTAL_CHAPTERS) * 100)}%`; bar.appendChild(fill);
      prog.append(bar, document.createTextNode(`${done}/${TOTAL_CHAPTERS}`));
      const err = tr.insertCell(); err.className = 'num'; err.textContent = p ? String(totalErrors(p)) : '—';
      const sc = tr.insertCell(); sc.className = 'num';
      if (p && st !== 'belum') { const b = make('span', `badge ${p.score >= 80 ? 'good' : p.score >= 50 ? 'warn' : 'bad'}`, String(p.score)); sc.appendChild(b); } else sc.textContent = '—';
      const stTd = tr.insertCell(); stTd.appendChild(make('span', `badge ${st === 'tamat' ? 'good' : st === 'main' ? 'warn' : 'muted'}`, STATUS_LABEL[st]));
      tr.insertCell().textContent = fmtDate(p?.updatedAt);
      const det = tr.insertCell();
      if (p) {
        const b = make('button', 'btn', open.has(r.s.id) ? 'Tutup' : 'Lihat'); b.type = 'button'; b.setAttribute('aria-expanded', String(open.has(r.s.id)));
        b.addEventListener('click', () => { if (open.has(r.s.id)) open.delete(r.s.id); else open.add(r.s.id); renderTable(); });
        det.appendChild(b);
        if (open.has(r.s.id)) {
          const dr = tbody.insertRow(); dr.className = 'detail'; const dc = dr.insertCell(); dc.colSpan = cols.length;
          const chips = make('div', 'chips');
          p.chapterErrors.forEach((n, i) => chips.appendChild(make('span', 'chip', `Chapter ${i + 1}${i < p.chaptersDone ? ' ✓' : ''}: ${n} salah`)));
          chips.appendChild(make('span', 'chip', `Chapter terakhir dimainkan: ${p.currentChapter}`));
          chips.appendChild(make('span', 'chip', `Skor = 100 − 5 × ${totalErrors(p)} salah (minimum 0)`));
          dc.appendChild(chips);
        }
      } else det.textContent = '—';
    });
  }

  function exportCsv(): void {
    const head = ['Nama', 'Username', 'Kelas', 'Nama karakter', 'Status', 'Chapter terakhir', 'Chapter selesai', 'Total salah', 'Skor',
      ...Array.from({ length: TOTAL_CHAPTERS }, (_, i) => `Salah Ch${i + 1}`), 'Terakhir main'];
    const body = visibleRows().map(r => {
      const p = r.p;
      return [r.s.nama, r.s.username, r.s.kelas ?? '', p?.nickname ?? '', STATUS_LABEL[statusOf(r)], p ? p.currentChapter : '', p ? p.chaptersDone : 0,
        p ? totalErrors(p) : '', p && p.status !== 'belum' ? p.score : '', ...Array.from({ length: TOTAL_CHAPTERS }, (_, i) => (p ? p.chapterErrors[i] : '')), p?.updatedAt ?? ''];
    });
    const blob = new Blob(['\ufeff' + toCsv([head, ...body])], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = make('a'); a.href = url; a.download = `rekap-skor-undercover-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  search.addEventListener('input', () => { query = search.value; renderTable(); });
  selKelas.addEventListener('change', () => { kelasFilter = selKelas.value; renderTable(); });
  selStatus.addEventListener('change', () => { statusFilter = selStatus.value; renderTable(); });
  bTheme.addEventListener('click', () => { toggleTheme(); });
  window.addEventListener('themechange', refreshTheme);
  bReload.addEventListener('click', () => { void load(); });
  bCsv.addEventListener('click', exportCsv);
  bOut.addEventListener('click', () => { o.onLogout(); });
  // Murid yang bermain di tab lain pada browser yang sama -> rekap ikut diperbarui.
  window.addEventListener('storage', () => { void load(); });

  document.body.appendChild(overlay);
  document.body.style.overflow = 'hidden';
  void load();
}
