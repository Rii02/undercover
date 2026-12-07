/**
 * Layar animasi loading saat BootScene memuat seluruh aset game (peta, karakter, tileset).
 * Memakai variabel tema (--bg, --panel, --accent, --good, --text) agar selaras di mode terang & gelap.
 */

const OVERLAY_ID = 'bootLoadingOverlay';
const STYLE_ID = 'bootLoadingStyle';

const CSS = `
#${OVERLAY_ID}{
  position:fixed; inset:0; z-index:1040;
  background:var(--bg, #0a0e1a); color:var(--text, #eef2f7);
  display:flex; align-items:center; justify-content:center;
  padding:20px; font-family:'Segoe UI',system-ui,sans-serif;
  transition:opacity .28s ease-out;
}
#${OVERLAY_ID}.ld-out{ opacity:0; pointer-events:none; }
#${OVERLAY_ID} .ld-card{
  width:100%; max-width:360px;
  background:var(--panel, #161d2e); border:2px solid var(--wire, #5b6b7f);
  border-radius:16px; padding:24px 22px; text-align:center;
  box-shadow:0 16px 42px var(--shadow-lg, rgba(0,0,0,.5));
  display:flex; flex-direction:column; align-items:center; gap:14px;
}
#${OVERLAY_ID} .ld-ring-wrap{
  position:relative; width:72px; height:72px;
  display:flex; align-items:center; justify-content:center;
}
#${OVERLAY_ID} .ld-ring{
  position:absolute; inset:0; border-radius:50%;
  border:3px solid var(--off, #3d4759);
  border-top-color:var(--accent, #f5a623);
  border-right-color:var(--good, #00d9a3);
  animation:ld-spin 1s linear infinite;
}
#${OVERLAY_ID} .ld-icon{
  width:46px; height:46px; border-radius:10px; object-fit:cover; display:block;
}
@keyframes ld-spin{ to{ transform:rotate(360deg); } }
#${OVERLAY_ID} .ld-title{
  margin:0; font-size:1.05rem; font-weight:700; letter-spacing:.02em;
}
#${OVERLAY_ID} .ld-bar-track{
  width:100%; height:10px; border-radius:999px; overflow:hidden;
  background:var(--bg, #0a0e1a); border:1px solid var(--wire, #5b6b7f);
}
#${OVERLAY_ID} .ld-bar-fill{
  height:100%; width:0%; border-radius:999px;
  background:linear-gradient(90deg, var(--accent, #f5a623), var(--good, #00d9a3));
  transition:width .16s ease-out;
}
#${OVERLAY_ID} .ld-meta{
  width:100%; display:flex; justify-content:space-between; align-items:center; gap:10px;
  font-size:.8rem; opacity:.78; font-family:'Courier New',monospace;
}
#${OVERLAY_ID} .ld-file{
  overflow:hidden; text-overflow:ellipsis; white-space:nowrap; text-align:left;
}
#${OVERLAY_ID} .ld-pct{
  flex:none; font-weight:700; color:var(--accent-text, #f5a623);
}
@media (prefers-reduced-motion:reduce){
  #${OVERLAY_ID} .ld-ring{ animation:none; }
  #${OVERLAY_ID} .ld-bar-fill{ transition:none; }
}
`;

export interface LoadingOverlayHandle {
  setProgress(value: number, fileKey?: string): void;
  close(): void;
}

export function showLoadingOverlay(): LoadingOverlayHandle {
  if (!document.getElementById(STYLE_ID)) {
    const st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = CSS;
    document.head.appendChild(st);
  }
  document.getElementById(OVERLAY_ID)?.remove();

  const overlay = document.createElement('div');
  overlay.id = OVERLAY_ID;
  overlay.setAttribute('role', 'status');
  overlay.setAttribute('aria-live', 'polite');
  overlay.setAttribute('aria-label', 'Memuat aset permainan');

  overlay.innerHTML = `
    <div class="ld-card">
      <div class="ld-ring-wrap">
        <div class="ld-ring" aria-hidden="true"></div>
        <img class="ld-icon" src="/icons/icon-192.png" alt="Undercover">
      </div>
      <p class="ld-title">Memuat Aset Misi...</p>
      <div class="ld-bar-track"><div class="ld-bar-fill"></div></div>
      <div class="ld-meta">
        <span class="ld-file">Menyiapkan data...</span>
        <span class="ld-pct">0%</span>
      </div>
    </div>`;
  document.body.appendChild(overlay);

  const fill = overlay.querySelector('.ld-bar-fill') as HTMLDivElement;
  const fileEl = overlay.querySelector('.ld-file') as HTMLSpanElement;
  const pctEl = overlay.querySelector('.ld-pct') as HTMLSpanElement;

  let closed = false;
  return {
    setProgress(value: number, fileKey?: string) {
      if (closed) return;
      const pct = Math.max(0, Math.min(100, Math.round(value * 100)));
      fill.style.width = `${pct}%`;
      pctEl.textContent = `${pct}%`;
      if (fileKey) fileEl.textContent = `Memuat: ${fileKey}`;
    },
    close() {
      if (closed) return;
      closed = true;
      fill.style.width = '100%';
      pctEl.textContent = '100%';
      overlay.classList.add('ld-out');
      window.setTimeout(() => overlay.remove(), 300);
    },
  };
}
