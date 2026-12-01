// The money side: shop prices, the harvest basket's value and the season score.
// It reads the garden state but never draws anything.
import { CROPS } from './config.js';

/** Coins the basket is worth right now. */
export function basketValue(state) {
  let total = 0;
  for (let i = 0; i < CROPS.length; i += 1) total += state.harvest[i] * CROPS[i].sellPrice;
  return total;
}

/** How many items sit in the basket. */
export function basketCount(state) {
  let count = 0;
  for (let i = 0; i < CROPS.length; i += 1) count += state.harvest[i];
  return count;
}

/** Can the player afford one seed of this crop? */
export function canAfford(state, cropIndex) {
  return state.coins >= CROPS[cropIndex].seedPrice;
}

/** The season score: coins earned from sales plus the basket's value, plus a
 *  bonus for every crop harvested. Shown on the season-end screen. */
export function seasonScore(state) {
  return state.sold + basketValue(state) + state.harvestedTotal * 2;
}

/** The best crop this season: the one harvested most (first on a tie). */
export function bestCrop(state) {
  let best = 0;
  for (let i = 1; i < CROPS.length; i += 1) {
    if (state.harvest[i] + 0 > state.harvest[best]) best = i;
  }
  return CROPS[best];
}

/** One line of shop copy for a crop row. */
export function shopLine(cropIndex) {
  const crop = CROPS[cropIndex];
  return `${crop.name} — ${crop.seedPrice} koin`;
}
