// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play,
// paused and season over.
//
// ?seed=N fixes the season's weather and events. ?shot=start|play|harvest|end
// (with &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BED, BEST_KEY, FIELD, GRID, SEASON_DAYS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createGarden, EVENT_ACTION, EVENT_DAY, EVENT_SEASON_OVER } from './garden.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, LAYOUT, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';
import { seasonScore } from './economy.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** How fast the night overlay fades (per second). */
const NIGHT_FADE = 0.8;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

// Surface any boot error to the screenshot driver (and to a human reading the console).
window.addEventListener('error', (event) => {
  window.__shotError = String(event.message || event.error || 'unknown error');
});

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const garden = createGarden(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
const particles = [];

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function burst(x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.6);
    particles.push({
      x, y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - speed * 0.4,
      life: 0.6, maxLife: 0.6,
      color, size: 2 + Math.random() * 3,
    });
  }
}

function plotCenter(col, row) {
  const cellW = BED.width / GRID.cols;
  const cellH = BED.height / GRID.rows;
  return {
    x: BED.x + col * cellW + cellW / 2,
    y: BED.y + row * cellH + cellH / 2,
  };
}

function plotAt(x, y) {
  if (x < BED.x || x >= BED.x + BED.width || y < BED.y || y >= BED.y + BED.height) return -1;
  const col = Math.floor((x - BED.x) / (BED.width / GRID.cols));
  const row = Math.floor((y - BED.y) / (BED.height / GRID.rows));
  return row * GRID.cols + col;
}

function inside(rect, x, y) {
  return x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height;
}

function runShot(name) {
  const scene = stageShot(name, garden);
  let painted = 0;
  function paint() {
    renderer.draw(garden, scene.screen, scene.best, { x: -100, y: -100, inside: false }, particles, 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let time = 0;

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startSeason() {
    garden.reset();
    particles.length = 0;
    screen = SCREEN_PLAY;
    announce(`Musim baru. Hari 1 dari ${SEASON_DAYS}. Tanam benihmu!`);
  }

  function endSeason() {
    screen = SCREEN_OVER;
    const score = seasonScore(garden.state);
    if (score > best) {
      best = score;
      saveBest(best);
    }
    announce(`Musim selesai. Skor ${score}. Terbaik ${best}.`);
  }

  function endDay() {
    const events = garden.endDay();
    audio.night();
    if (events & EVENT_SEASON_OVER) {
      // Let the night fade play out before the season-end panel appears.
      setTimeout(endSeason, 1400);
    }
    return events;
  }

  function handleClick(point) {
    const s = garden.state;
    audio.unlock();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      startSeason();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    // End Day button.
    if (inside(LAYOUT.endDay, point.x, point.y)) {
      endDay();
      return;
    }
    // Sell button.
    if (inside(LAYOUT.sell, point.x, point.y)) {
      if (garden.sellAll() > 0) audio.coin();
      else audio.error();
      return;
    }
    // Tool rows.
    for (let i = 0; i < 4; i += 1) {
      if (inside(LAYOUT.toolRow(i), point.x, point.y)) {
        s.tool = ['cangkul', 'benih', 'gembor', 'panen'][i];
        return;
      }
    }
    // Seed rows: pick the crop (and the seed tool with it).
    for (let i = 0; i < 4; i += 1) {
      if (inside(LAYOUT.seedRow(i), point.x, point.y)) {
        s.selectedCrop = i;
        s.tool = 'benih';
        return;
      }
    }
    // Shop rows: buy one seed.
    for (let i = 0; i < 4; i += 1) {
      if (inside(LAYOUT.shopRow(i), point.x, point.y)) {
        if (garden.buySeed(i)) audio.coin();
        else audio.error();
        return;
      }
    }
    // The garden bed itself.
    const index = plotAt(point.x, point.y);
    if (index >= 0) {
      const before = s.plots[index].crop;
      const tool = s.tool;
      if (garden.useTool(index)) {
        const at = plotCenter(index % GRID.cols, Math.floor(index / GRID.cols));
        if (tool === 'gembor') {
          burst(at.x, at.y, '#4fc3f7', 10, 90);
          audio.water();
        } else if (tool === 'benih') {
          burst(at.x, at.y, '#7ed957', 8, 70);
          audio.plant();
        } else if (tool === 'panen') {
          burst(at.x, at.y, '#ffd54f', 12, 110);
          audio.harvest();
        } else if (before >= 0) {
          burst(at.x, at.y, '#a1887f', 8, 70);
          audio.hoe();
        }
      } else if (tool === 'benih' && before < 0) {
        audio.error();
      }
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    const toolKey = input.takeToolKey();
    const cropKey = input.takeCropKey();
    if (toolKey >= 0) garden.state.tool = ['cangkul', 'benih', 'gembor', 'panen'][toolKey];
    if (cropKey >= 0) {
      garden.state.selectedCrop = cropKey;
      garden.state.tool = 'benih';
    }
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startSeason();
      else if (screen === SCREEN_PLAY) endDay();
    } else if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Jeda.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Lanjut berkebun.');
      }
    }
    for (const click of input.takeClicks()) handleClick(click);
  }

  function step(dt) {
    time += dt;
    // The night overlay fades on its own clock.
    if (garden.state.night > 0) {
      garden.state.night = Math.max(0, garden.state.night - dt * NIGHT_FADE);
    }
    // Message toast lifetime.
    if (garden.state.messageTimer > 0) {
      garden.state.messageTimer -= dt;
      if (garden.state.messageTimer <= 0) garden.state.message = '';
    }
    // Particles drift and fade.
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 160 * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY || screen === SCREEN_OVER) {
      while (accumulator >= STEP) {
        step(STEP);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(garden, screen, best, input.mouse, particles, time);
  }

  // Leaving the tab pauses a running game rather than letting a day end unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    }
  });

  announce('Kebun Musim. Tekan Spasi atau klik untuk mulai.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
