// Ember Clash — entry point. Wires input, sound, the match and the
// renderer together, runs the fixed-timestep loop, and owns the menus:
// title -> fight -> rematch. ?shot=start|play|end composes a fixed frame
// for screenshots; without it the game starts on the title screen.

import { FIGHTERS, STEP, VIEW_H, VIEW_W } from './config.js';
import { Game } from './game.js';
import { Input, P1_KEYS, P2_KEYS } from './input.js';
import { Renderer } from './render.js';
import { SoundBank } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

const sound = new SoundBank();
const input = new Input();
const renderer = new Renderer(canvas);
const game = new Game(sound);
game.startMatch(FIGHTERS.ember, FIGHTERS.frost);
game.phase = 'title';
game.phaseTime = 0;
// Debug hooks for automated playtests (harmless in normal play).
window.__emberClash = game;
window.__input = input;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  const seed = Number(params.get('seed') || '1');
  // Deterministic attract mode for screenshots.
  let s = seed * 2654435761;
  Math.random = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  applyShot(game, shot);
  // Title shot: let the attract fight settle for a moment, then hold.
  if (shot === 'start') {
    for (let i = 0; i < 90; i++) game.update(STEP, null, null);
    game.frozen = true;
  }
}

let paused = false;
let acc = 0;
let last = performance.now();

function startGame() {
  sound.unlock();
  sound.ui();
  game.startMatch(FIGHTERS.ember, FIGHTERS.frost);
}

input.onKeyDown = (code) => {
  sound.unlock();
  if (code === 'KeyM') {
    const muted = sound.toggleMute();
    document.getElementById('mute-label').textContent = muted ? 'Sound: OFF (M)' : 'Sound: ON (M)';
    return;
  }
  if (code === 'KeyH') {
    renderer.help = !renderer.help;
    return;
  }
  if (code === 'Escape') {
    if (game.phase === 'fight' || game.phase === 'intro') paused = !paused;
    return;
  }
  if (renderer.help) return;
  if (game.phase === 'title' && (code === 'Enter' || code === 'Space')) {
    startGame();
  } else if (game.phase === 'matchEnd' && code === 'KeyR') {
    startGame();
  } else if (game.phase === 'matchEnd' && code === 'Enter') {
    startGame();
  } else if ((game.phase === 'roundEnd' || game.phase === 'fight') && code === 'KeyR') {
    startGame();
  }
};

canvas.addEventListener('click', () => {
  sound.unlock();
  if (game.phase === 'title' || game.phase === 'matchEnd') startGame();
});
document.getElementById('start-btn').addEventListener('click', () => {
  sound.unlock();
  if (game.phase === 'title' || game.phase === 'matchEnd') startGame();
});
document.getElementById('mute-btn').addEventListener('click', () => {
  sound.unlock();
  const muted = sound.toggleMute();
  document.getElementById('mute-label').textContent = muted ? 'Sound: OFF (M)' : 'Sound: ON (M)';
});

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (paused) {
    renderer.draw(game, game.time);
    ctx.save();
    ctx.fillStyle = 'rgba(10,4,20,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.font = 'bold 64px "Arial Black", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2);
    ctx.font = '20px Arial, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('Esc to resume', VIEW_W / 2, VIEW_H / 2 + 44);
    ctx.restore();
    return;
  }
  if (game.frozen) {
    renderer.draw(game, game.time);
    input.endFrame();
    return;
  }
  acc += dt;
  let steps = 0;
  while (acc >= STEP && steps < 5) {
    const in1 = game.phase === 'fight' ? input.readPlayer(P1_KEYS, 1) : null;
    const in2 = game.phase === 'fight' ? input.readPlayer(P2_KEYS, -1) : null;
    game.update(STEP, in1, in2);
    acc -= STEP;
    steps++;
  }
  if (steps === 5) acc = 0;
  input.endFrame();
  renderer.draw(game, game.time);
}

requestAnimationFrame(frame);
