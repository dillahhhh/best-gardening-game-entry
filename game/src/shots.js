// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh garden for a fixed number of days, steered by a simple
// autopilot (plant a spread of crops, water everything every day, harvest what
// is ripe, sell at the end), so the frame is what a real game looks like and
// the same seed always gives the same frame.
import { CROPS, GRID, SEASON_DAYS } from './config.js';
import { EVENT_SEASON_OVER } from './garden.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Which crop the autopilot plants next when it replants (rotates 0..2). */
let replantCursor = 0;

/** Plant a spread of crops on day 1, then water every plot, every day.
 * `skipHarvest` leaves ripe plants standing, so a screenshot can show them. */
function autopilotDay(garden, skipHarvest) {
  const s = garden.state;
  // Harvest first, then sell: the coins fund today's seeds right away.
  if (!skipHarvest) {
    s.tool = 'panen';
    for (let i = 0; i < s.plots.length; i += 1) {
      if (garden.isReady(s.plots[i])) garden.harvest(i);
    }
  }
  garden.sellAll();
  // Day 1: plant a spread — lettuce and carrots up front, tomato and pumpkin
  // behind — in column-major order so every row has plants from the start.
  if (s.day === 1) {
    const plan = [0, 0, 1, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3, 0, 1, 2, 3, 0, 1];
    const order = [0, 6, 12, 18, 1, 7, 13, 19, 2, 8, 14, 20, 3, 9, 15, 21, 4, 10, 16, 22, 5, 11, 17, 23];
    for (let k = 0; k < order.length; k += 1) {
      const i = order[k];
      s.selectedCrop = plan[k];
      if (s.seeds[plan[k]] <= 0) garden.buySeed(plan[k]);
      garden.plant(i);
    }
  }
  // Hoe every plot with a weed or a caterpillar, so growth is never choked.
  s.tool = 'cangkul';
  for (let i = 0; i < s.plots.length; i += 1) {
    if (s.plots[i].weed || s.plots[i].pest) garden.hoe(i);
  }
  // Water everything that is planted.
  s.tool = 'gembor';
  for (let i = 0; i < s.plots.length; i += 1) {
    if (s.plots[i].crop >= 0) garden.water(i);
  }
  // Replant empty plots with the next crop in rotation (lettuce, carrot,
  // tomato — never pumpkin: it costs the most and fruits too late to replant).
  // Buying one when out of stock keeps the garden full.
  s.tool = 'benih';
  for (let i = 0; i < s.plots.length; i += 1) {
    if (s.plots[i].crop < 0) {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const c = (replantCursor + attempt) % 3;
        if (s.seeds[c] <= 0) garden.buySeed(c);
        if (s.seeds[c] > 0) {
          s.selectedCrop = c;
          garden.plant(i);
          replantCursor = (c + 1) % 3;
          break;
        }
      }
    }
  }
  s.tool = 'gembor';
}

/** Play forward until the garden reaches `day` (the morning of that day), then
 * do that morning's work too, so the frame shows a tended garden.
 * `skipFinalHarvest` leaves the ripe plants standing for the screenshot. */
function playUntilDay(garden, day, skipFinalHarvest) {
  while (garden.state.day < day && !garden.state.seasonOver) {
    autopilotDay(garden);
    garden.endDay();
  }
  if (!garden.state.seasonOver) autopilotDay(garden, skipFinalHarvest);
}

/**
 * Set `garden` to the named scene (start, play, harvest or end; any other name
 * is start) and return the screen to draw over it and the best score to show.
 * The night overlay is cleared: a still frame should show the garden in daylight.
 */
export function stageShot(name, garden) {
  garden.reset();
  garden.state.night = 0;

  // A still frame is clean: no night overlay, no leftover toast.
  function finish(screen) {
    garden.state.night = 0;
    garden.state.message = '';
    return { screen, best: 0 };
  }

  if (name !== 'play' && name !== 'harvest' && name !== 'end') {
    // Title over a day-1 garden with a few seeds sown and watered.
    const s = garden.state;
    s.tool = 'benih';
    const plan = [0, 1, 2, 3];
    for (let i = 0; i < plan.length; i += 1) {
      s.selectedCrop = plan[i];
      garden.plant(7 + i);
    }
    s.tool = 'gembor';
    for (let i = 0; i < 4; i += 1) garden.water(7 + i);
    return finish(SCREEN_TITLE);
  }
  if (name === 'play') {
    playUntilDay(garden, 6, true);
    garden.state.tool = 'gembor';
    return finish(SCREEN_PLAY);
  }
  if (name === 'harvest') {
    playUntilDay(garden, 8, true);
    garden.state.tool = 'panen';
    return finish(SCREEN_PLAY);
  }
  // end: play the whole season out.
  playUntilDay(garden, SEASON_DAYS + 1);
  if (!garden.state.seasonOver) {
    autopilotDay(garden);
    garden.endDay();
  }
  garden.sellAll();
  return finish(garden.state.seasonOver ? SCREEN_OVER : SCREEN_PLAY);
}

export { EVENT_SEASON_OVER };
