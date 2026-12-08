// Aurora Strikers — entry point. Owns the canvas, the loop, the screens and
// the ?shot= scenes; the world owns the rules, the renderer owns the paint.
import { FIELD, STEP } from './config.js';
import { World, EVENT_FULL_TIME, EVENT_GOAL_AWAY, EVENT_GOAL_HOME, EVENT_KICK, EVENT_WHISTLE, PHASE_END, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE } from './world.js';
import { Renderer, SCREEN_END, SCREEN_GOAL, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { Input } from './input.js';
import { AudioEngine } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number.parseInt(params.get('seed') ?? '1', 10) || 1;

const world = new World(seed);
const renderer = new Renderer(canvas);
const input = new Input(canvas);
const audio = new AudioEngine();

let screen = SCREEN_TITLE;
let paused = false;
let lastTime = 0;
let acc = 0;

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  renderer.resize(window.innerWidth, window.innerHeight, dpr);
  const scale = Math.min(window.innerWidth / (FIELD.width + FIELD.margin * 2), (window.innerHeight - 96) / (FIELD.height + FIELD.margin * 2));
  const ox = (window.innerWidth - FIELD.width * scale) / 2;
  const oy = 64 + (window.innerHeight - 96 - FIELD.height * scale) / 2;
  input.setView(ox, oy, scale);
}

window.addEventListener('resize', resize);
resize();

input.onStart = () => {
  if (world.phase === PHASE_TITLE || world.phase === PHASE_END) {
    audio.ensure();
    audio.click();
    world.startMatch();
    screen = SCREEN_PLAY;
    announce('Match started. Aurora versus Ember.');
  }
};
input.onRestart = () => {
  if (world.phase === PHASE_END || world.phase === PHASE_GOAL || world.phase === PHASE_PLAY) {
    audio.ensure();
    world.startMatch();
    screen = SCREEN_PLAY;
    paused = false;
    announce('Match restarted.');
  }
};
input.onPause = () => {
  if (world.phase === PHASE_PLAY) {
    paused = !paused;
    announce(paused ? 'Paused.' : 'Resumed.');
  }
};
canvas.addEventListener('pointerdown', () => {
  audio.ensure();
  if (world.phase === PHASE_TITLE || world.phase === PHASE_END) input.onStart();
});

function handleEvents(events) {
  if (events & EVENT_KICK) audio.kick();
  if (events & (EVENT_GOAL_HOME | EVENT_GOAL_AWAY)) {
    audio.goal();
    announce(`Goal! ${world.scoreHome} - ${world.scoreAway}.`);
  }
  if (events & EVENT_WHISTLE) {
    audio.whistle(true);
    announce(`Full time. Aurora ${world.scoreHome}, Ember ${world.scoreAway}.`);
  }
}

function frame(time) {
  const dt = Math.min(0.1, (time - lastTime) / 1000 || 0);
  lastTime = time;
  if (!paused) {
    acc += dt;
    let guard = 0;
    while (acc >= STEP && guard < 8) {
      const events = world.step(STEP, input.read(), null);
      handleEvents(events);
      acc -= STEP;
      guard += 1;
    }
    if (guard >= 8) acc = 0;
  }
  if (world.phase === PHASE_GOAL) screen = SCREEN_GOAL;
  else if (world.phase === PHASE_END) screen = SCREEN_END;
  else if (world.phase === PHASE_PLAY) screen = SCREEN_PLAY;
  else screen = SCREEN_TITLE;
  renderer.draw(world, screen, time / 1000);
  if (paused && world.phase === PHASE_PLAY) {
    const ctx = renderer.ctx;
    ctx.fillStyle = 'rgba(6,9,22,0.6)';
    ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED — press P to resume', window.innerWidth / 2, window.innerHeight / 2);
  }
  requestAnimationFrame(frame);
}

if (shotName) {
  // Deterministic screenshot scene: stage it, paint once, signal ready.
  screen = stageShot(shotName, world);
  resize();
  renderer.draw(world, screen, 1.2);
  document.body.dataset.ready = 'yes';
  window.__shotReady = true;
} else {
  announce('Aurora Strikers. Press Enter to kick off.');
  requestAnimationFrame((t) => {
    lastTime = t;
    requestAnimationFrame(frame);
  });
}
