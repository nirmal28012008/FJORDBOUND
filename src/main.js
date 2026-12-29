import { GameEngine } from './engine.js';
import { FjordEnvironment } from './environment.js';
import { QuadrupoleVehicle } from './vehicle.js';
import { IonSystem } from './ions.js';
import { soundFX } from './audio.js';

const canvas = document.getElementById('gameCanvas');
const engine = new GameEngine(canvas);
const fjord = new FjordEnvironment();

// Start paused on Main Menu so the fjord renders live in the background
engine.paused = true;
engine.addSystem(fjord);
engine.start();

// UI Elements
const menuOverlay = document.getElementById('menu-overlay');
const howtoOverlay = document.getElementById('howto-overlay');
const pauseOverlay = document.getElementById('pause-overlay');
const levelGrid = document.getElementById('level-grid');
const hudBadge = document.getElementById('hud-level-badge');

const soundButtons = [
  document.getElementById('btn-sound'),
  document.getElementById('btn-menu-sound'),
  document.getElementById('btn-pause-sound'),
];

const LEVEL_NAMES = ['Tutorial', 'Two-Lane', 'Gauntlet', 'Apex', 'Maelstrom'];

function getUnlockedLevel() {
  const saved = parseInt(localStorage.getItem('fjordbound_unlocked') || '1', 10);
  const envMax = fjord.level5Unlocked ? 5 : fjord.level4Unlocked ? 4 : fjord.level3Unlocked ? 3 : 2;
  return Math.max(1, saved, envMax);
}

function renderLevelGrid() {
  const unlocked = getUnlockedLevel();
  localStorage.setItem('fjordbound_unlocked', String(unlocked));
  levelGrid.innerHTML = '';

  for (let i = 1; i <= 5; i++) {
    const btn = document.createElement('button');
    btn.className = 'level-card';
    btn.disabled = i > unlocked;
    btn.innerHTML = `<div>LVL ${i}</div><div style="font-size:0.65rem;opacity:0.8">${LEVEL_NAMES[i - 1]}</div>`;
    btn.addEventListener('click', () => startLevel(i));
    levelGrid.appendChild(btn);
  }
}

function startLevel(lvl) {
  fjord.currentLevel = lvl;
  fjord.cameraX = 0;
  fjord.vehicle = new QuadrupoleVehicle(0);
  fjord.ions = new IonSystem();
  fjord.level1.reset();
  fjord.level2.reset();
  fjord.level3.reset();
  fjord.level4.reset();
  fjord.level5.reset();
  hudBadge.textContent = `LVL ${lvl}`;
  menuOverlay.classList.add('hidden');
  pauseOverlay.classList.add('hidden');
  engine.paused = false;
}

function syncSoundButtons() {
  const label = soundFX.muted ? 'Sound: OFF' : 'Sound: ON';
  soundButtons.forEach((b) => {
    if (b) b.textContent = label;
  });
}

soundButtons.forEach((btn) => {
  btn?.addEventListener('click', () => {
    soundFX.toggleMute();
    syncSoundButtons();
  });
});

document.getElementById('btn-play').addEventListener('click', () => {
  startLevel(fjord.currentLevel || 1);
});

document.getElementById('btn-how-to-play').addEventListener('click', () => {
  menuOverlay.classList.add('hidden');
  howtoOverlay.classList.remove('hidden');
});

document.getElementById('btn-howto-back').addEventListener('click', () => {
  howtoOverlay.classList.add('hidden');
  menuOverlay.classList.remove('hidden');
});

function togglePauseMenu() {
  if (!menuOverlay.classList.contains('hidden') || !howtoOverlay.classList.contains('hidden')) {
    return;
  }
  engine.paused = !engine.paused;
  pauseOverlay.classList.toggle('hidden', !engine.paused);
}

document.getElementById('btn-pause').addEventListener('click', togglePauseMenu);
document.getElementById('btn-resume').addEventListener('click', togglePauseMenu);

document.getElementById('btn-restart').addEventListener('click', () => {
  startLevel(fjord.currentLevel);
});

document.getElementById('btn-main-menu').addEventListener('click', () => {
  pauseOverlay.classList.add('hidden');
  engine.paused = true;
  renderLevelGrid();
  menuOverlay.classList.remove('hidden');
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    togglePauseMenu();
  }
});

renderLevelGrid();
syncSoundButtons();
