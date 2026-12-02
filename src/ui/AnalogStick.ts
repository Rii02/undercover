/**
 * Kontroler analog virtual (layar sentuh) untuk menggerakkan karakter 360 derajat.
 * Di mode mobile, analog bersifat mengambang (floating): muncul tepat di titik sentuhan
 * pada zona kiri layar dan kembali ke posisi istirahat saat dilepas.
 * Mendukung multi-touch lewat pointerId + setPointerCapture.
 */

export interface AnalogVector {
  x: number;
  y: number;
}

const DEADZONE = 0.15;

export function bindAnalogStick(
  padId: string,
  onChange: (vec: AnalogVector) => void
): () => void {
  const pad = document.getElementById(padId);
  if (!pad) return () => {};
  const zone = (pad.closest('.analog-zone') as HTMLElement | null) ?? pad;
  const knob = pad.querySelector('.analog-knob') as HTMLElement | null;

  let activePointerId: number | null = null;
  let originClientX = 0;
  let originClientY = 0;

  const setKnob = (px: number, py: number) => {
    if (knob) {
      knob.style.transform = `translate3d(${px}px, ${py}px, 0)`;
    }
  };

  const resetPosition = () => {
    pad.style.left = '';
    pad.style.top = '';
    pad.style.bottom = '';
    pad.style.transform = '';
  };

  const reset = () => {
    activePointerId = null;
    pad.classList.remove('active');
    setKnob(0, 0);
    resetPosition();
    onChange({ x: 0, y: 0 });
  };

  const updateFromPointer = (clientX: number, clientY: number) => {
    const knobW = knob ? knob.offsetWidth : pad.offsetWidth * 0.42;
    const maxR = Math.max(16, (pad.offsetWidth - knobW) / 2);

    let dx = clientX - originClientX;
    let dy = clientY - originClientY;
    const dist = Math.hypot(dx, dy);

    if (dist > maxR) {
      const scale = maxR / dist;
      dx *= scale;
      dy *= scale;
    }

    setKnob(dx, dy);

    const normDist = Math.min(1, dist / maxR);
    if (normDist < DEADZONE) {
      onChange({ x: 0, y: 0 });
    } else {
      const scaled = (normDist - DEADZONE) / (1 - DEADZONE);
      const angle = Math.atan2(dy, dx);
      onChange({
        x: Math.cos(angle) * scaled,
        y: Math.sin(angle) * scaled,
      });
    }
  };

  zone.onpointerdown = (e: PointerEvent) => {
    e.preventDefault();
    if (activePointerId !== null) return;
    activePointerId = e.pointerId;
    pad.classList.add('active');
    try { zone.setPointerCapture(e.pointerId); } catch { /* abaikan jika tidak didukung */ }

    const isMobile = document.documentElement.classList.contains('is-mobile');
    if (isMobile && zone !== pad) {
      const zRect = zone.getBoundingClientRect();
      const padHalf = pad.offsetWidth / 2;
      const localX = Math.max(padHalf, Math.min(zRect.width - padHalf, e.clientX - zRect.left));
      const localY = Math.max(padHalf, Math.min(zRect.height - padHalf, e.clientY - zRect.top));
      pad.style.left = `${localX}px`;
      pad.style.top = `${localY}px`;
      pad.style.bottom = 'auto';
      pad.style.transform = 'translate(-50%, -50%)';
      originClientX = zRect.left + localX;
      originClientY = zRect.top + localY;
    } else {
      const rect = pad.getBoundingClientRect();
      originClientX = rect.left + rect.width / 2;
      originClientY = rect.top + rect.height / 2;
    }

    updateFromPointer(e.clientX, e.clientY);
  };

  zone.onpointermove = (e: PointerEvent) => {
    if (e.pointerId !== activePointerId) return;
    e.preventDefault();
    updateFromPointer(e.clientX, e.clientY);
  };

  const end = (e: PointerEvent) => {
    if (e.pointerId !== activePointerId) return;
    reset();
  };

  zone.onpointerup = end;
  zone.onpointercancel = end;
  zone.onlostpointercapture = end;
  zone.oncontextmenu = (e) => e.preventDefault();

  return () => {
    reset();
    zone.onpointerdown = null;
    zone.onpointermove = null;
    zone.onpointerup = null;
    zone.onpointercancel = null;
    zone.onlostpointercapture = null;
    zone.oncontextmenu = null;
  };
}
