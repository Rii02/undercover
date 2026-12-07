/**
 * Dasbor guru: rekap skor semua murid (nama, kelas, nama karakter, progres chapter, kesalahan, skor, status, terakhir main),
 * pencarian, filter kelas/status, urutan kolom, rincian kesalahan per chapter, ekspor CSV, serta reset progres & hapus data murid.
 *
 * Semua teks dari pengguna dipasang lewat textContent (nama murid tidak pernah dianggap HTML).
 */
import type { AuthService, ScoreRepository, StudentProgress, StoryStatus, UserProfile } from '../auth/types';
import { toCsv } from '../auth/csv';
import { currentTheme, toggleTheme } from './ThemeToggle';

const STYLE_ID = 'teacherStyle';
const TOTAL_CHAPTERS = 6;

const CSS = `
#teacherOverlay{
  position:fixed; inset:0; z-index:1050; overflow:auto;
  background:var(--bg); color:var(--text);
  padding:max(16px, env(safe-area-inset-top, 0px)) 16px 88px;
  font-family:'Segoe UI',system-ui,sans-serif;
}
#teacherOverlay .tWrap{max-width:1220px; margin:0 auto; display:flex; flex-direction:column; gap:14px}

/* ---- Header ---- */
#teacherOverlay header{
  display:flex; flex-wrap:wrap; gap:12px 16px; align-items:center; justify-content:space-between;
  padding-bottom:14px; border-bottom:1px solid var(--off);
}
#teacherOverlay .brand{display:flex; align-items:center; gap:12px; min-width:0}
#teacherOverlay .brand-ico{
  width:40px; height:40px; border-radius:10px; object-fit:cover; flex:none;
  border:1px solid var(--wire); background:var(--panel);
}
#teacherOverlay h1{margin:0; font-size:clamp(1.2rem, 2.4vw, 1.55rem); font-weight:800; letter-spacing:-.01em}
#teacherOverlay .who{margin:2px 0 0; opacity:.72; font-size:.86rem}
#teacherOverlay .btns{display:flex; flex-wrap:wrap; gap:8px}
#teacherOverlay .btn{
  padding:8px 13px; border-radius:8px; border:1px solid var(--wire);
  background:var(--panel); color:var(--text);
  font:inherit; font-size:.86rem; font-weight:700; cursor:pointer;
  transition:border-color .12s, background .12s, color .12s;
}
#teacherOverlay .btn:hover:not(:disabled){border-color:var(--accent)}
#teacherOverlay .btn:disabled{opacity:.45; cursor:not-allowed}
#teacherOverlay .btn:focus-visible,
#teacherOverlay select:focus-visible,
#teacherOverlay input:focus-visible{outline:2px solid var(--good); outline-offset:2px}
#teacherOverlay .btn.primary{background:var(--accent); border-color:var(--accent); color:#2a1900}
#teacherOverlay .btn.primary:hover:not(:disabled){filter:brightness(1.06)}
#teacherOverlay .btn.danger{border-color:var(--bad); color:var(--bad-text); background:transparent}
#teacherOverlay .btn.danger:hover:not(:disabled){background:var(--bad); color:#fff}
#teacherOverlay .btn.danger-solid{background:var(--bad); border-color:var(--bad); color:#fff}
#teacherOverlay .btn.sm{padding:5px 10px; font-size:.78rem; border-radius:7px}

/* ---- Notice & Feedback ---- */
#teacherOverlay .note,
#teacherOverlay .feedback{
  margin:0; padding:10px 14px; border-radius:10px; font-size:.86rem; line-height:1.45;
  background:var(--panel); border:1px solid var(--wire);
}
#teacherOverlay .note{border-left:4px solid var(--accent)}
#teacherOverlay .feedback{display:flex; align-items:center; justify-content:space-between; gap:10px}
#teacherOverlay .feedback[hidden]{display:none}
#teacherOverlay .feedback.ok{border-color:var(--good); color:var(--good-text)}
#teacherOverlay .feedback.err{border-color:var(--bad); color:var(--bad-text)}
#teacherOverlay .feedback-close{
  border:none; background:none; color:inherit; font:inherit; font-weight:800;
  cursor:pointer; padding:2px 6px; border-radius:6px; opacity:.8;
}
#teacherOverlay .feedback-close:hover{opacity:1}

/* ---- KPI Strip ---- */
#teacherOverlay .stats{
  display:grid; grid-template-columns:repeat(5, minmax(0, 1fr)); gap:10px;
}
#teacherOverlay .stat{
  background:var(--panel); border:1px solid var(--off); border-radius:10px;
  padding:12px 14px; display:flex; flex-direction:column; gap:4px;
}
#teacherOverlay .stat span{font-size:.76rem; font-weight:600; opacity:.7; text-transform:uppercase; letter-spacing:.04em}
#teacherOverlay .stat b{font-size:1.45rem; line-height:1.15; font-variant-numeric:tabular-nums}
#teacherOverlay .stat.is-good b{color:var(--good-text)}
#teacherOverlay .stat.is-warn b{color:var(--warn-text)}

/* ---- Filter Toolbar & Bulk Bar ---- */
#teacherOverlay .ctl{
  display:flex; flex-wrap:wrap; gap:8px; align-items:center;
  background:var(--panel); border:1px solid var(--off); border-radius:10px; padding:10px;
}
#teacherOverlay .ctl input,
#teacherOverlay .ctl select{
  padding:8px 11px; border-radius:8px; border:1px solid var(--wire);
  background:var(--bg); color:var(--text); font:inherit; font-size:.88rem;
}
#teacherOverlay .ctl input{flex:1 1 240px; min-width:180px}
#teacherOverlay .ctl select{flex:0 1 auto; min-width:140px}

#teacherOverlay .bulk{
  display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px;
  padding:10px 14px; border-radius:10px;
  background:var(--panel); border:1px solid var(--accent);
}
#teacherOverlay .bulk[hidden]{display:none}
#teacherOverlay .bulk-info{font-size:.88rem; font-weight:700}
#teacherOverlay .bulk-actions{display:flex; flex-wrap:wrap; gap:8px}

/* ---- Data Table ---- */
#teacherOverlay .tbox{
  overflow-x:auto; border:1px solid var(--off); border-radius:12px; background:var(--panel);
}
#teacherOverlay table{width:100%; border-collapse:collapse; font-size:.88rem; min-width:900px}
#teacherOverlay caption{position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0)}
#teacherOverlay th,#teacherOverlay td{
  padding:10px 12px; text-align:left; border-bottom:1px solid var(--off); vertical-align:middle;
}
#teacherOverlay th{
  background:var(--bg); font-size:.76rem; font-weight:700; text-transform:uppercase; letter-spacing:.04em;
  white-space:nowrap; position:sticky; top:0; z-index:2; border-bottom:1px solid var(--wire);
}
#teacherOverlay th.chk, #teacherOverlay td.chk{width:38px; text-align:center; padding-left:10px; padding-right:4px}
#teacherOverlay input[type="checkbox"]{width:16px; height:16px; cursor:pointer; accent-color:var(--accent)}
#teacherOverlay th button{
  all:unset; cursor:pointer; font-weight:800; display:inline-flex; align-items:center; gap:4px; padding:2px 0;
}
#teacherOverlay th button:hover{color:var(--accent-text)}
#teacherOverlay th[aria-sort="ascending"] button,
#teacherOverlay th[aria-sort="descending"] button{color:var(--accent-text)}
#teacherOverlay tbody tr:not(.detail):hover td{background:rgba(128,145,175,.06)}
#teacherOverlay tbody tr.is-selected td{background:rgba(245,166,35,.08)}
#teacherOverlay td small{display:block; opacity:.65; font-size:.78rem; margin-top:1px}
#teacherOverlay .num{text-align:right; font-variant-numeric:tabular-nums}
#teacherOverlay .prog-cell{white-space:nowrap; font-variant-numeric:tabular-nums}
#teacherOverlay .bar{
  display:inline-block; vertical-align:middle; width:64px; height:7px; border-radius:99px;
  background:var(--off); overflow:hidden; margin-right:8px;
}
#teacherOverlay .bar i{display:block; height:100%; background:var(--good)}
#teacherOverlay .badge{
  display:inline-block; padding:2px 9px; border-radius:999px;
  font-weight:700; font-size:.76rem; border:1px solid currentColor; white-space:nowrap;
}
#teacherOverlay .good{color:var(--good-text)}
#teacherOverlay .warn{color:var(--warn-text)}
#teacherOverlay .bad{color:var(--bad-text)}
#teacherOverlay .muted{color:var(--text); opacity:.62}
#teacherOverlay .row-actions{display:flex; align-items:center; gap:6px; white-space:nowrap}

/* ---- Detail Drawer Row ---- */
#teacherOverlay tr.detail td{background:var(--bg); padding:12px 16px}
#teacherOverlay .detail-wrap{display:flex; flex-direction:column; gap:10px}
#teacherOverlay .ch-grid{
  display:grid; grid-template-columns:repeat(6, minmax(110px, 1fr)); gap:8px;
}
#teacherOverlay .ch-card{
  background:var(--panel); border:1px solid var(--off); border-radius:8px;
  padding:8px 10px; font-size:.8rem;
}
#teacherOverlay .ch-card.done{border-color:var(--good)}
#teacherOverlay .ch-head{display:flex; justify-content:space-between; font-weight:700; margin-bottom:2px}
#teacherOverlay .ch-head .ok{color:var(--good-text)}
#teacherOverlay .ch-err{opacity:.75; font-size:.76rem}
#teacherOverlay .detail-foot{
  display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px;
  font-size:.8rem; opacity:.85;
}
#teacherOverlay .empty{padding:32px 16px; text-align:center; opacity:.72; font-size:.92rem}

/* ---- Confirmation Modal ---- */
#teacherOverlay .td-modal{
  position:fixed; inset:0; z-index:1120; background:rgba(5,8,16,.68);
  display:flex; align-items:center; justify-content:center; padding:16px;
}
#teacherOverlay .td-modal[hidden]{display:none}
#teacherOverlay .td-dialog{
  width:100%; max-width:420px; background:var(--panel); color:var(--text);
  border:1px solid var(--wire); border-radius:14px; padding:20px;
  box-shadow:0 20px 50px var(--shadow-lg);
}
#teacherOverlay .td-dialog h2{margin:0 0 8px; font-size:1.1rem}
#teacherOverlay .td-dialog p{margin:0 0 16px; font-size:.9rem; line-height:1.5; opacity:.85}
#teacherOverlay .td-dialog-actions{display:flex; justify-content:flex-end; gap:8px}

@media (max-width: 900px){
  #teacherOverlay .stats{grid-template-columns:repeat(auto-fit, minmax(135px, 1fr))}
  #teacherOverlay .ch-grid{grid-template-columns:repeat(3, minmax(0, 1fr))}
}
@media (max-width: 600px){
  #teacherOverlay{padding:max(12px, env(safe-area-inset-top, 0px)) 10px 82px}
  #teacherOverlay .btns{width:100%}
  #teacherOverlay .btns .btn{flex:1 1 auto; text-align:center}
  #teacherOverlay .ch-grid{grid-template-columns:repeat(2, minmax(0, 1fr))}
}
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
  if (!document.getElementById(STYLE_ID)) {
    const st = make('style'); st.id = STYLE_ID; st.textContent = CSS; document.head.appendChild(st);
  }
  document.getElementById('teacherOverlay')?.remove();

  let rows: Row[] = [];
  let sortKey: SortKey = 'nama', sortDir: 1 | -1 = 1;
  let query = '', kelasFilter = '', statusFilter = '';
  const open = new Set<string>();
  const selected = new Set<string>();

  const overlay = make('div'); overlay.id = 'teacherOverlay';
  overlay.setAttribute('role', 'main');
  const wrap = make('div', 'tWrap');
  overlay.appendChild(wrap);

  // ---- Header
  const header = make('header');
  const brand = make('div', 'brand');
  const ico = make('img', 'brand-ico'); ico.src = '/icons/icon-192.png'; ico.alt = '';
  const titleBox = make('div');
  titleBox.append(make('h1', undefined, 'Rekap Skor Siswa'), make('p', 'who', `${o.user.nama} · Portal Guru`));
  brand.append(ico, titleBox);

  const btns = make('div', 'btns');
  const bTheme = make('button', 'btn'); bTheme.type = 'button';
  const refreshTheme = () => { bTheme.textContent = currentTheme() === 'dark' ? 'Tema Terang' : 'Tema Gelap'; };
  refreshTheme();
  const bReload = make('button', 'btn', 'Muat Ulang'); bReload.type = 'button';
  const bCsv = make('button', 'btn primary', 'Ekspor CSV'); bCsv.type = 'button';
  bCsv.title = 'Mengekspor baris yang sedang tampil (sesuai filter dan urutan)';
  const bOut = make('button', 'btn', 'Keluar'); bOut.type = 'button';
  btns.append(bTheme, bReload, bCsv, bOut);
  header.append(brand, btns);

  // ---- Note (hanya tampil di penyimpanan lokal)
  const note = make('p', 'note');
  if (o.scores.storageLabel.startsWith('Lokal')) {
    note.textContent = `Penyimpanan: ${o.scores.storageLabel}. Rekap hanya memuat akun murid yang terdaftar di browser ini.`;
  } else {
    note.hidden = true;
  }

  // ---- Feedback bar
  const feedback = make('div', 'feedback');
  feedback.hidden = true;
  feedback.setAttribute('role', 'status');
  const fbText = make('span');
  const fbClose = make('button', 'feedback-close', '✕'); fbClose.type = 'button'; fbClose.setAttribute('aria-label', 'Tutup pesan');
  fbClose.addEventListener('click', () => { feedback.hidden = true; });
  feedback.append(fbText, fbClose);

  function showFeedback(msg: string, kind: 'ok' | 'err'): void {
    fbText.textContent = msg;
    feedback.className = `feedback ${kind}`;
    feedback.hidden = false;
  }

  const stats = make('div', 'stats');

  // ---- Filter Toolbar
  const ctl = make('div', 'ctl');
  const search = make('input'); search.type = 'search'; search.placeholder = 'Cari nama, username, kelas, atau karakter...'; search.setAttribute('aria-label', 'Cari murid');
  const selKelas = make('select'); selKelas.setAttribute('aria-label', 'Filter kelas');
  const selStatus = make('select'); selStatus.setAttribute('aria-label', 'Filter status');
  [['', 'Semua status'], ['belum', STATUS_LABEL.belum], ['main', STATUS_LABEL.main], ['tamat', STATUS_LABEL.tamat]].forEach(([v, t]) => {
    const op = make('option', undefined, t); op.value = v; selStatus.appendChild(op);
  });
  ctl.append(search, selKelas, selStatus);

  // ---- Bulk Selection Bar
  const bulk = make('div', 'bulk'); bulk.hidden = true;
  const bulkInfo = make('span', 'bulk-info');
  const bulkActions = make('div', 'bulk-actions');
  const bBulkReset = make('button', 'btn sm', 'Reset Progres'); bBulkReset.type = 'button';
  const bBulkDelete = make('button', 'btn sm danger', 'Hapus Data'); bBulkDelete.type = 'button';
  const bBulkClear = make('button', 'btn sm', 'Batal Pilih'); bBulkClear.type = 'button';
  bulkActions.append(bBulkReset, bBulkDelete, bBulkClear);
  bulk.append(bulkInfo, bulkActions);

  // ---- Table
  const box = make('div', 'tbox');
  const table = make('table');
  table.appendChild(make('caption', undefined, 'Rekap skor siswa'));
  const thead = table.createTHead().insertRow();

  const thChk = make('th', 'chk'); thChk.scope = 'col';
  const chkAll = make('input'); chkAll.type = 'checkbox'; chkAll.setAttribute('aria-label', 'Pilih semua murid yang tampil');
  thChk.appendChild(chkAll);
  thead.appendChild(thChk);

  const cols: { key: SortKey | null; label: string; cls?: string }[] = [
    { key: 'nama', label: 'Nama' },
    { key: 'kelas', label: 'Kelas' },
    { key: null, label: 'Karakter' },
    { key: 'progres', label: 'Progres' },
    { key: 'kesalahan', label: 'Salah', cls: 'num' },
    { key: 'skor', label: 'Skor', cls: 'num' },
    { key: 'status', label: 'Status' },
    { key: 'terakhir', label: 'Terakhir Main' },
    { key: null, label: 'Aksi' }
  ];
  const sortBtns = new Map<SortKey, { th: HTMLTableCellElement; btn: HTMLButtonElement; label: string }>();
  cols.forEach(c => {
    const th = make('th'); th.scope = 'col'; if (c.cls) th.className = c.cls;
    if (c.key) {
      const b = make('button', undefined, c.label); b.type = 'button';
      b.addEventListener('click', () => {
        if (sortKey === c.key) sortDir = (sortDir * -1) as 1 | -1;
        else { sortKey = c.key as SortKey; sortDir = c.key === 'nama' || c.key === 'kelas' ? 1 : -1; }
        renderTable();
      });
      th.appendChild(b);
      sortBtns.set(c.key, { th, btn: b, label: c.label });
    } else {
      th.textContent = c.label;
    }
    thead.appendChild(th);
  });
  const tbody = table.createTBody();
  const empty = make('div', 'empty');
  box.append(table, empty);

  // ---- Modal Konfirmasi Hapus / Reset
  const modal = make('div', 'td-modal'); modal.hidden = true;
  modal.setAttribute('role', 'dialog'); modal.setAttribute('aria-modal', 'true'); modal.setAttribute('aria-labelledby', 'tdModalTitle');
  const dialog = make('div', 'td-dialog');
  const mTitle = make('h2'); mTitle.id = 'tdModalTitle';
  const mDesc = make('p');
  const mActions = make('div', 'td-dialog-actions');
  const mCancel = make('button', 'btn', 'Batal'); mCancel.type = 'button';
  const mConfirm = make('button', 'btn danger-solid', 'Hapus'); mConfirm.type = 'button';
  mActions.append(mCancel, mConfirm);
  dialog.append(mTitle, mDesc, mActions);
  modal.appendChild(dialog);

  let pendingAction: (() => Promise<void>) | null = null;
  let busy = false;

  function openConfirm(title: string, desc: string, confirmLabel: string, onConfirm: () => Promise<void>): void {
    mTitle.textContent = title;
    mDesc.textContent = desc;
    mConfirm.textContent = confirmLabel;
    pendingAction = onConfirm;
    modal.hidden = false;
    mCancel.focus();
  }

  function closeConfirm(): void {
    if (busy) return;
    modal.hidden = true;
    pendingAction = null;
  }

  mCancel.addEventListener('click', closeConfirm);
  modal.addEventListener('click', e => { if (e.target === modal) closeConfirm(); });
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.hidden) closeConfirm(); });
  mConfirm.addEventListener('click', async () => {
    if (!pendingAction || busy) return;
    busy = true;
    mCancel.disabled = true;
    mConfirm.disabled = true;
    const orig = mConfirm.textContent;
    mConfirm.textContent = 'Memproses...';
    try {
      await pendingAction();
    } finally {
      busy = false;
      mCancel.disabled = false;
      mConfirm.disabled = false;
      mConfirm.textContent = orig;
      modal.hidden = true;
      pendingAction = null;
    }
  });

  wrap.append(header, note, feedback, stats, ctl, bulk, box);
  overlay.appendChild(modal);

  // ---- Data & Actions
  async function load(): Promise<void> {
    bReload.disabled = true;
    try {
      const [students, progress] = await Promise.all([o.auth.listStudents(), o.scores.listProgress()]);
      const byId = new Map(progress.map(p => [p.studentId, p]));
      rows = students.map(s => ({ s, p: byId.get(s.id) ?? null }));

      const validIds = new Set(rows.map(r => r.s.id));
      Array.from(selected).forEach(id => { if (!validIds.has(id)) selected.delete(id); });
      Array.from(open).forEach(id => { if (!validIds.has(id)) open.delete(id); });

      const kelasList = Array.from(new Set(rows.map(r => r.s.kelas ?? '').filter(Boolean)))
        .sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
      const cur = selKelas.value;
      selKelas.textContent = '';
      const all = make('option', undefined, 'Semua kelas'); all.value = ''; selKelas.appendChild(all);
      kelasList.forEach(k => { const op = make('option', undefined, k); op.value = k; selKelas.appendChild(op); });
      selKelas.value = kelasList.includes(cur) ? cur : '';
      kelasFilter = selKelas.value;
      renderTable();
    } finally {
      bReload.disabled = false;
    }
  }

  async function resetStudentsProgress(targets: Row[]): Promise<void> {
    const withProg = targets.filter(r => r.p !== null);
    if (!withProg.length) {
      showFeedback('Murid yang dipilih belum memiliki progres untuk direset.', 'err');
      return;
    }
    let okCount = 0;
    let lastErr = '';
    for (const r of withProg) {
      const res = await o.scores.deleteProgress(r.s.id);
      if (res.ok) okCount++;
      else lastErr = res.error;
    }
    await load();
    if (okCount === withProg.length) {
      showFeedback(
        okCount === 1
          ? `Progres ${withProg[0].s.nama} berhasil direset.`
          : `Progres ${okCount} murid berhasil direset.`,
        'ok'
      );
    } else {
      showFeedback(lastErr || `Sebagian progres gagal direset (${okCount}/${withProg.length}).`, 'err');
    }
  }

  async function deleteStudents(targets: Row[]): Promise<void> {
    let okCount = 0;
    let lastErr = '';
    for (const r of targets) {
      await o.scores.deleteProgress(r.s.id);
      const res = await o.auth.deleteStudent(r.s.id);
      if (res.ok) {
        okCount++;
        selected.delete(r.s.id);
        open.delete(r.s.id);
      } else {
        lastErr = res.error;
      }
    }
    await load();
    if (okCount === targets.length) {
      showFeedback(
        okCount === 1
          ? `Data murid ${targets[0].s.nama} berhasil dihapus.`
          : `${okCount} data murid berhasil dihapus.`,
        'ok'
      );
    } else {
      showFeedback(lastErr || `Sebagian data gagal dihapus (${okCount}/${targets.length}).`, 'err');
    }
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
      const c = typeof x === 'string' && typeof y === 'string'
        ? x.localeCompare(y, 'id', { numeric: true })
        : (x < y ? -1 : x > y ? 1 : 0);
      return c * sortDir || a.s.nama.localeCompare(b.s.nama, 'id');
    });
  }

  function renderStats(list: Row[]): void {
    const played = list.filter(r => r.p && r.p.status !== 'belum');
    const avg = played.length ? played.reduce((n, r) => n + (r.p as StudentProgress).score, 0) / played.length : null;
    const cards: { v: string; l: string; cls?: string }[] = [
      { v: String(list.length), l: 'Total Murid' },
      { v: String(list.filter(r => statusOf(r) === 'tamat').length), l: 'Tamat', cls: 'is-good' },
      { v: String(list.filter(r => statusOf(r) === 'main').length), l: 'Sedang Main', cls: 'is-warn' },
      { v: String(list.filter(r => statusOf(r) === 'belum').length), l: 'Belum Mulai' },
      { v: avg === null ? '—' : avg.toFixed(1), l: 'Rata-rata Skor' }
    ];
    stats.textContent = '';
    cards.forEach(item => {
      const c = make('div', item.cls ? `stat ${item.cls}` : 'stat');
      c.append(make('span', undefined, item.l), make('b', undefined, item.v));
      stats.appendChild(c);
    });
  }

  function syncSelectionBar(visible: Row[]): void {
    const visSelectedRows = visible.filter(r => selected.has(r.s.id));
    const visSelected = visSelectedRows.length;
    chkAll.checked = visible.length > 0 && visSelected === visible.length;
    chkAll.indeterminate = visSelected > 0 && visSelected < visible.length;

    bulk.hidden = visSelected === 0;
    if (visSelected > 0) {
      bulkInfo.textContent = `${visSelected} murid dipilih`;
      bBulkReset.disabled = !visSelectedRows.some(r => r.p !== null);
    }
  }

  function renderTable(): void {
    sortBtns.forEach(({ th, btn, label }, k) => {
      const active = k === sortKey;
      th.setAttribute('aria-sort', active ? (sortDir === 1 ? 'ascending' : 'descending') : 'none');
      btn.textContent = active ? `${label} ${sortDir === 1 ? '↑' : '↓'}` : label;
    });

    const list = visibleRows();
    renderStats(list);
    tbody.textContent = '';
    empty.style.display = list.length ? 'none' : '';
    empty.textContent = rows.length ? 'Tidak ada murid yang cocok dengan pencarian atau filter.' : 'Belum ada murid yang terdaftar.';

    list.forEach(r => {
      const p = r.p, st = statusOf(r), tr = tbody.insertRow();
      if (selected.has(r.s.id)) tr.className = 'is-selected';

      const chkTd = tr.insertCell(); chkTd.className = 'chk';
      const cb = make('input'); cb.type = 'checkbox'; cb.checked = selected.has(r.s.id);
      cb.setAttribute('aria-label', `Pilih ${r.s.nama}`);
      cb.addEventListener('change', () => {
        if (cb.checked) selected.add(r.s.id);
        else selected.delete(r.s.id);
        tr.classList.toggle('is-selected', cb.checked);
        syncSelectionBar(list);
      });
      chkTd.appendChild(cb);

      const nameTd = tr.insertCell();
      nameTd.append(make('strong', undefined, r.s.nama), make('small', undefined, '@' + r.s.username));
      tr.insertCell().textContent = r.s.kelas ?? '—';
      tr.insertCell().textContent = p?.nickname ? p.nickname : '—';

      const prog = tr.insertCell(); prog.className = 'prog-cell';
      const done = p?.chaptersDone ?? 0;
      const bar = make('span', 'bar'); const fill = make('i');
      fill.style.width = `${Math.round((done / TOTAL_CHAPTERS) * 100)}%`;
      bar.appendChild(fill);
      prog.append(bar, document.createTextNode(`${done}/${TOTAL_CHAPTERS}`));

      const err = tr.insertCell(); err.className = 'num';
      err.textContent = p ? String(totalErrors(p)) : '—';

      const sc = tr.insertCell(); sc.className = 'num';
      if (p && st !== 'belum') {
        const b = make('span', `badge ${p.score >= 80 ? 'good' : p.score >= 50 ? 'warn' : 'bad'}`, String(p.score));
        sc.appendChild(b);
      } else {
        sc.textContent = '—';
      }

      const stTd = tr.insertCell();
      stTd.appendChild(make('span', `badge ${st === 'tamat' ? 'good' : st === 'main' ? 'warn' : 'muted'}`, STATUS_LABEL[st]));
      tr.insertCell().textContent = fmtDate(p?.updatedAt);

      const actTd = tr.insertCell();
      const actWrap = make('div', 'row-actions');
      if (p) {
        const bDet = make('button', 'btn sm', open.has(r.s.id) ? 'Tutup' : 'Rincian');
        bDet.type = 'button'; bDet.setAttribute('aria-expanded', String(open.has(r.s.id)));
        bDet.addEventListener('click', () => {
          if (open.has(r.s.id)) open.delete(r.s.id); else open.add(r.s.id);
          renderTable();
        });
        actWrap.appendChild(bDet);
      }
      const bDel = make('button', 'btn sm danger', 'Hapus');
      bDel.type = 'button';
      bDel.setAttribute('aria-label', `Hapus data ${r.s.nama}`);
      bDel.addEventListener('click', () => {
        openConfirm(
          'Hapus Data Murid?',
          `Akun dan seluruh progres milik "${r.s.nama}" (@${r.s.username}) akan dihapus permanen.`,
          'Ya, Hapus',
          () => deleteStudents([r])
        );
      });
      actWrap.appendChild(bDel);
      actTd.appendChild(actWrap);

      if (p && open.has(r.s.id)) {
        const dr = tbody.insertRow(); dr.className = 'detail';
        const dc = dr.insertCell(); dc.colSpan = cols.length + 1;
        const dw = make('div', 'detail-wrap');
        const grid = make('div', 'ch-grid');
        p.chapterErrors.forEach((n, i) => {
          const isDone = i < p.chaptersDone;
          const card = make('div', isDone ? 'ch-card done' : 'ch-card');
          const head = make('div', 'ch-head');
          head.append(make('span', undefined, `Chapter ${i + 1}`), make('span', isDone ? 'ok' : undefined, isDone ? 'Selesai' : 'Belum'));
          card.append(head, make('div', 'ch-err', `${n} kesalahan`));
          grid.appendChild(card);
        });
        const foot = make('div', 'detail-foot');
        foot.appendChild(make('span', undefined, `Chapter terakhir: ${p.currentChapter} · Rumus skor: 100 − 5 × ${totalErrors(p)} salah (minimum 0)`));
        const bResetRow = make('button', 'btn sm danger', 'Reset Progres');
        bResetRow.type = 'button';
        bResetRow.addEventListener('click', () => {
          openConfirm(
            'Reset Progres Murid?',
            `Progres dan skor milik "${r.s.nama}" akan dihapus dan dikembalikan ke status Belum mulai.`,
            'Ya, Reset',
            () => resetStudentsProgress([r])
          );
        });
        foot.appendChild(bResetRow);
        dw.append(grid, foot);
        dc.appendChild(dw);
      }
    });

    syncSelectionBar(list);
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

  chkAll.addEventListener('change', () => {
    const vis = visibleRows();
    if (chkAll.checked) vis.forEach(r => selected.add(r.s.id));
    else vis.forEach(r => selected.delete(r.s.id));
    renderTable();
  });
  bBulkClear.addEventListener('click', () => { selected.clear(); renderTable(); });
  bBulkReset.addEventListener('click', () => {
    const targets = visibleRows().filter(r => selected.has(r.s.id) && r.p !== null);
    if (!targets.length) return;
    openConfirm(
      `Reset Progres ${targets.length} Murid?`,
      `Progres dan skor milik ${targets.length} murid terpilih akan direset ke status Belum mulai.`,
      'Ya, Reset',
      () => resetStudentsProgress(targets)
    );
  });
  bBulkDelete.addEventListener('click', () => {
    const targets = visibleRows().filter(r => selected.has(r.s.id));
    if (!targets.length) return;
    openConfirm(
      `Hapus ${targets.length} Data Murid?`,
      `Akun dan seluruh progres milik ${targets.length} murid terpilih akan dihapus permanen.`,
      'Ya, Hapus',
      () => deleteStudents(targets)
    );
  });

  search.addEventListener('input', () => { query = search.value; renderTable(); });
  selKelas.addEventListener('change', () => { kelasFilter = selKelas.value; renderTable(); });
  selStatus.addEventListener('change', () => { statusFilter = selStatus.value; renderTable(); });
  bTheme.addEventListener('click', () => { toggleTheme(); });
  window.addEventListener('themechange', refreshTheme);
  bReload.addEventListener('click', () => { void load(); });
  bCsv.addEventListener('click', exportCsv);
  bOut.addEventListener('click', () => { o.onLogout(); });
  window.addEventListener('storage', () => { void load(); });

  document.body.appendChild(overlay);
  document.body.style.overflow = 'hidden';
  void load();
}
