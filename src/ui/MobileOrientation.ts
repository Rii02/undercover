/**
 * Penanganan orientasi landscape wajib untuk perangkat mobile/sentuh.
 *
 * - Menandai `<html class="is-mobile">` saat perangkat memakai pointer sentuh (`pointer: coarse`).
 * - Menampilkan overlay `#rotateOverlay` jika perangkat mobile berada dalam posisi portrait,
 *   sehingga game hanya dimainkan dalam mode landscape.
 * - Mencoba mengunci orientasi ke `landscape` lewat Screen Orientation API saat masuk layar penuh
 *   (pada browser yang mendukung, seperti Chrome Android / PWA).
 */

const OVERLAY_ID = 'rotateOverlay';
const STYLE_ID = 'rotateOverlayStyle';

const CSS = `
#${OVERLAY_ID}{
  display:none; position:fixed; inset:0; z-index:99999;
  background:var(--bg, #0a0e1a); color:var(--text, #eef2f7);
  flex-direction:column; align-items:center; justify-content:center;
  text-align:center; padding:24px; gap:14px;
  font-family:'Segoe UI',system-ui,sans-serif;
}
html.is-mobile.is-portrait #${OVERLAY_ID}{ display:flex; }
#${OVERLAY_ID} .rot-icon{
  width:72px; height:72px; color:var(--accent, #f5a623);
  animation:rot-phone 2s ease-in-out infinite;
}
@keyframes rot-phone{
  0%,15%{ transform:rotate(0deg); }
  50%,75%{ transform:rotate(-90deg); }
  100%{ transform:rotate(0deg); }
}
@media (prefers-reduced-motion:reduce){
  #${OVERLAY_ID} .rot-icon{ animation:none; transform:rotate(-90deg); }
}
#${OVERLAY_ID} h2{ margin:0; font-size:1.25rem; color:var(--accent-text, #f5a623); }
#${OVERLAY_ID} p{ margin:0; max-width:320px; font-size:.92rem; line-height:1.5; opacity:.85; }
#${OVERLAY_ID} .rot-btn{
  margin-top:6px; border:none; border-radius:12px; padding:12px 20px;
  background:var(--good, #00d9a3); color:#08251c;
  font:700 .92rem 'Segoe UI',system-ui,sans-serif; cursor:pointer;
}
#${OVERLAY_ID} .rot-btn[hidden]{ display:none; }`;

type OrientationLock = { lock?: (orientation: string) => Promise<void>; unlock?: () => void };
type FsDoc = Document & { webkitFullscreenEnabled?: boolean; fullscreenEnabled?: boolean };
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };

export function tryLockLandscape(): void {
  const so = screen.orientation as unknown as OrientationLock | undefined;
  if (so?.lock) {
    so.lock('landscape').catch(() => { /* abaikan: butuh fullscreen / PWA atau tidak didukung iOS */ });
  }
}

async function enterFullscreenLandscape(): Promise<void> {
  const el = document.documentElement as FsEl;
  try {
    if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
    else await el.webkitRequestFullscreen?.();
  } catch { /* abaikan jika ditolak browser */ }
  tryLockLandscape();
}

export function initMobileOrientation(): void {
  if (typeof window === 'undefined') return;

  if (!document.getElementById(STYLE_ID)) {
    const st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  let overlay = document.getElementById(OVERLAY_ID);
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = OVERLAY_ID;
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Putar perangkat ke mode landscape');
    overlay.innerHTML = `
      <svg class="rot-icon" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect x="20" y="10" width="24" height="44" rx="4"></rect>
        <line x1="29" y1="48" x2="35" y2="48"></line>
        <path d="M12 28 C10 20, 15 12, 22 10" stroke-dasharray="3 3"></path>
        <polyline points="8,24 12,29 17,25"></polyline>
      </svg>
      <h2>Putar Perangkat ke Mode Landscape</h2>
      <p>Game ini dirancang untuk dimainkan dalam posisi mendatar (landscape) agar peta dan kontrol layar sentuh tampil maksimal.</p>
      <button type="button" class="rot-btn">⛶ Layar Penuh &amp; Kunci Landscape</button>`;
    document.body.appendChild(overlay);

    const fsBtn = overlay.querySelector('.rot-btn') as HTMLButtonElement;
    const doc = document as FsDoc;
    const fsSupported = !!(doc.fullscreenEnabled || doc.webkitFullscreenEnabled);
    fsBtn.hidden = !fsSupported;
    fsBtn.addEventListener('click', () => { void enterFullscreenLandscape(); });
  }

  const coarseMq = window.matchMedia('(pointer: coarse)');
  const portraitMq = window.matchMedia('(orientation: portrait)');

  const sync = () => {
    const isMobile = coarseMq.matches;
    const isPortrait = portraitMq.matches || window.innerHeight > window.innerWidth;
    document.documentElement.classList.toggle('is-mobile', isMobile);
    document.documentElement.classList.toggle('is-portrait', isMobile && isPortrait);
  };

  sync();
  coarseMq.addEventListener('change', sync);
  portraitMq.addEventListener('change', sync);
  window.addEventListener('resize', sync);
  window.addEventListener('orientationchange', sync);
}
