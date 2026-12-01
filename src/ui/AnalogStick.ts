/**
 * Kontroler analog virtual (layar sentuh) untuk menggerakkan karakter 360 derajat.
 * Mendukung multi-touch lewat pointerId + setPointerCapture sehingga ibu jari kiri
 * bisa menggeser analog sambil ibu jari kanan menekan tombol aksi.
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
  const knob = pad.querySelector('.analog-knob') as HTMLElement | null;

  let activePointerId: number | null = null;

  const setKnob = (px: number, py: number) => {
    if (knob) {
      knob.style.transform = `translate3d(${px}px, ${py}px, 0)`;
    }
  };

  const reset = () => {
    activePointerId = null;
    pad.classList.remove('active');
    setKnob(0, 0);
    onChange({ x: 0, y: 0 });
  };

  const updateFromPointer = (clientX: number, clientY: number) => {
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const knobW = knob ? knob.offsetWidth : rect.width * 0.42;
    const maxR = Math.max(16, (rect.width - knobW) / 2);

    let dx = clientX - cx;
    let dy = clientY - cy;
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

  pad.onpointerdown = (e: PointerEvent) => {
    e.preventDefault();
    if (activePointerId !== null) return;
    activePointerId = e.pointerId;
    pad.classList.add('active');
    try { pad.setPointerCapture(e.pointerId); } catch { /* abaikan jika tidak didukung */ }
    updateFromPointer(e.clientX, e.clientY);
  };

  pad.onpointermove = (e: PointerEvent) => {
    if (e.pointerId !== activePointerId) return;
    e.preventDefault();
    updateFromPointer(e.clientX, e.clientY);
  };

  const end = (e: PointerEvent) => {
    if (e.pointerId !== activePointerId) return;
    reset();
  };

  pad.onpointerup = end;
  pad.onpointercancel = end;
  pad.onlostpointercapture = end;
  pad.oncontextmenu = (e) => e.preventDefault();

  return () => {
    reset();
    pad.onpointerdown = null;
    pad.onpointermove = null;
    pad.onpointerup = null;
    pad.onpointercancel = null;
    pad.onlostpointercapture = null;
    pad.oncontextmenu = null;
  };
}
