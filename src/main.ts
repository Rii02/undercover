import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { MenuScene } from './scenes/MenuScene';
import { MapScene } from './scenes/MapScene';
import { InteriorScene } from './scenes/InteriorScene';
import { HackingScene } from './scenes/HackingScene';
import { GameState } from './state/GameState';
import { SaveGame } from './state/SaveGame';
import { mountFullscreenButton } from './ui/FullscreenButton';
import { mountThemeToggle } from './ui/ThemeToggle';
import { initMobileOrientation } from './ui/MobileOrientation';
import { showLoginScreen } from './ui/LoginScreen';
import { showTeacherDashboard } from './ui/TeacherDashboard';
import { auth, scoreRepo } from './auth/services';
import { attachProgressSync, syncProgressFromCloud } from './auth/progress';
import type { Role, UserProfile } from './auth/types';

/** Keluar akun: hapus sesi lalu muat ulang halaman (membersihkan seluruh state game di memori). */
async function logout(): Promise<void> {
  await auth.logout();
  location.reload();
}

/** Bilah akun di kartu menu: nama akun + tombol Keluar. */
function mountAccountBar(user: UserProfile): void {
  const bar = document.getElementById('accountBar');
  const label = document.getElementById('accountLabel');
  const btn = document.getElementById('logoutBtn');
  if (!bar || !label || !btn) return;
  label.textContent = `${user.nama}${user.kelas ? ` · ${user.kelas}` : ''}`;
  btn.addEventListener('click', () => { void logout(); });
  bar.hidden = false;
}

/** Murid: game dimulai hanya setelah login, dengan simpanan milik akun itu dan progres yang otomatis sinkron dengan cloud. */
async function startGame(user: UserProfile): Promise<void> {
  SaveGame.useUser(user.id);
  await syncProgressFromCloud(user, scoreRepo);

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    width: 360,
    height: 300,
    parent: 'mapCanvasSlot',
    backgroundColor: '#0a0e1a',
    pixelArt: true,
    // Ukuran game di-resize manual per Scene (this.scale.resize) dan canvas dipindah
    // antar panel (map/interior), jadi scale mode dibiarkan NONE — CSS (max-width:100%)
    // yang menangani responsivitasnya, sama seperti canvas asli.
    scale: { mode: Phaser.Scale.NONE },
    scene: [BootScene, MenuScene, MapScene, InteriorScene, HackingScene]
  });

  // State global dipasang di registry supaya semua Scene bisa mengaksesnya
  // tanpa saling import (registry.get('state') di masing-masing Scene).
  const state = new GameState();
  attachProgressSync(state, user, scoreRepo);
  game.registry.set('state', state);
  game.registry.set('user', user);
  mountAccountBar(user);
}

/** Halaman utama (`/`) khusus murid; `/guru` khusus guru (tanpa pemilihan peran). */
function currentPageRole(): Role {
  const p = window.location.pathname.replace(/\/+$/, '');
  return p === '/guru' ? 'guru' : 'murid';
}

function registerServiceWorker(): void {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => { /* abaikan di lingkungan tanpa SW */ });
  }
}

async function bootstrap(): Promise<void> {
  registerServiceWorker();
  const pageRole = currentPageRole();
  // Wajibkan mode landscape di perangkat mobile hanya untuk halaman murid; guru mendukung portrait & landscape.
  if (pageRole !== 'guru') initMobileOrientation();
  mountFullscreenButton();
  mountThemeToggle();

  let user = await auth.currentUser();
  if (user && user.role !== pageRole) {
    await auth.logout();
    user = null;
  }
  if (!user) user = await showLoginScreen(auth, pageRole);

  if (user.role === 'guru') {
    // Guru: hanya rekap skor, game (Phaser) tidak dimuat sama sekali.
    showTeacherDashboard({ user, auth, scores: scoreRepo, onLogout: () => { void logout(); } });
  } else {
    await startGame(user);
  }
}

void bootstrap();
