// The garden itself: one season of plots, moisture that carries between days,
// weather, weeds and caterpillars. No drawing here — only rules and state.
import {
  CROPS, DRY_LINE, DRY_PER_DAY, EVENT_CHANCE, GRID, LABU_LATE_DAY,
  SEASON_DAYS, START, WEATHER, WET_BONUS_LINE,
} from './config.js';
import { pickWeighted, randomInt } from './random.js';

export const EVENT_NONE = 0;
/** A plot was planted, watered, harvested or cleared this step. */
export const EVENT_ACTION = 1;
/** The day ended: plants grew, weather applied, a new day began. */
export const EVENT_DAY = 2;
/** The season is over. */
export const EVENT_SEASON_OVER = 4;

/** A plot: crop index or -1, growth 0..1, moisture 0..1, weed, caterpillar, day planted. */
function emptyPlot() {
  return { crop: -1, growth: 0, moisture: 0.35, weed: false, pest: false, plantedDay: 0 };
}

export function createGarden(random) {
  const state = {
    day: 1,
    coins: START.coins,
    seeds: START.seeds.slice(),
    harvest: [0, 0, 0, 0],
    sold: 0,
    harvestedTotal: 0,
    plantedTotal: 0,
    plots: [],
    weather: [],
    tool: 'gembor',
    selectedCrop: 0,
    message: '',
    messageTimer: 0,
    night: 0,
    seasonOver: false,
    stats: { watered: 0, weeded: 0, pests: 0 },
  };
  for (let i = 0; i < GRID.cols * GRID.rows; i += 1) state.plots.push(emptyPlot());

  // Roll the whole 10-day forecast up front, so the calendar can show it.
  for (let day = 0; day < SEASON_DAYS; day += 1) {
    state.weather.push(pickWeighted(random, WEATHER).id);
  }

  function weatherToday() {
    return WEATHER.find((w) => w.id === state.weather[state.day - 1]);
  }

  function weatherAt(day) {
    if (day < 1 || day > SEASON_DAYS) return null;
    return WEATHER.find((w) => w.id === state.weather[day - 1]);
  }

  /** Growth stage 0..4 for a plot (0 = just sown). */
  function stageOf(plot) {
    if (plot.crop < 0) return -1;
    const crop = CROPS[plot.crop];
    const cap = crop.id === 'labu' && plot.plantedDay >= LABU_LATE_DAY ? 0.7 : 1;
    const g = Math.min(plot.growth, cap);
    if (g >= 1) return 4;
    if (g >= 0.7) return 3;
    if (g >= 0.45) return 2;
    if (g >= 0.2) return 1;
    return 0;
  }

  function isReady(plot) {
    return plot.crop >= 0 && stageOf(plot) === 4;
  }

  function say(text) {
    state.message = text;
    state.messageTimer = 3;
  }

  /** Plant the selected seed on plot `index`. Returns true when something happened. */
  function plant(index) {
    const plot = state.plots[index];
    if (!plot || plot.crop >= 0) return false;
    const crop = CROPS[state.selectedCrop];
    if (state.seeds[state.selectedCrop] <= 0) {
      say(`Benih ${crop.name} habis — beli di Toko Benih.`);
      return false;
    }
    state.seeds[state.selectedCrop] -= 1;
    plot.crop = state.selectedCrop;
    plot.growth = 0;
    plot.plantedDay = state.day;
    plot.weed = false;
    plot.pest = false;
    state.plantedTotal += 1;
    say(`${crop.name} ditanam. Siram supaya tumbuh!`);
    return true;
  }

  /** Water plot `index`: moisture to full. */
  function water(index) {
    const plot = state.plots[index];
    if (!plot || plot.crop < 0) return false;
    plot.moisture = 1;
    state.stats.watered += 1;
    say('Disiram! Tanah lembap sampai besok.');
    return true;
  }

  /** Hoe plot `index`: pull a weed or chase a caterpillar away. */
  function hoe(index) {
    const plot = state.plots[index];
    if (!plot) return false;
    if (plot.pest) {
      plot.pest = false;
      state.stats.pests += 1;
      say('Ulat diusir! Tanaman selamat.');
      return true;
    }
    if (plot.weed) {
      plot.weed = false;
      state.stats.weeded += 1;
      say('Gulma dicabut. Tanaman bisa bernapas lagi.');
      return true;
    }
    return false;
  }

  /** Harvest a ripe plot into the basket. */
  function harvest(index) {
    const plot = state.plots[index];
    if (!plot || !isReady(plot)) return false;
    const crop = CROPS[plot.crop];
    state.harvest[plot.crop] += 1;
    state.harvestedTotal += 1;
    state.plots[index] = emptyPlot();
    say(`${crop.name} dipanen! Jual di Toko untuk koin.`);
    return true;
  }

  /** Sell everything in the harvest basket. */
  function sellAll() {
    let total = 0;
    let count = 0;
    for (let i = 0; i < CROPS.length; i += 1) {
      total += state.harvest[i] * CROPS[i].sellPrice;
      count += state.harvest[i];
      state.harvest[i] = 0;
    }
    if (count === 0) {
      say('Keranjang panen masih kosong.');
      return 0;
    }
    state.coins += total;
    state.sold += total;
    say(`Panen terjual: +${total} koin!`);
    return total;
  }

  /** Buy one seed of crop `cropIndex` from the shop. */
  function buySeed(cropIndex) {
    const crop = CROPS[cropIndex];
    if (state.coins < crop.seedPrice) {
      say(`Koin kurang — ${crop.name} butuh ${crop.seedPrice} koin.`);
      return false;
    }
    state.coins -= crop.seedPrice;
    state.seeds[cropIndex] += 1;
    say(`Beli benih ${crop.name} (${crop.seedPrice} koin).`);
    return true;
  }

  /** One click on a plot, with the current tool. */
  function useTool(index) {
    if (state.tool === 'benih') return plant(index);
    if (state.tool === 'gembor') return water(index);
    if (state.tool === 'panen') return harvest(index);
    return hoe(index);
  }

  /** Grow every planted plot for the day that just ended, then roll the next day. */
  function endDay() {
    if (state.seasonOver) return EVENT_NONE;
    const weather = weatherToday();
    const dry = DRY_PER_DAY * weather.dry;
    for (let i = 0; i < state.plots.length; i += 1) {
      const plot = state.plots[i];
      if (plot.crop < 0) {
        plot.moisture = Math.max(0, plot.moisture - dry * 0.5);
        continue;
      }
      // A caterpillar left alone eats a bite of growth overnight.
      if (plot.pest) plot.growth = Math.max(0, plot.growth - 0.3);
      if (plot.moisture > DRY_LINE) {
        let rate = 1 / CROPS[plot.crop].days;
        if (plot.moisture >= WET_BONUS_LINE) rate *= 1.2;
        if (plot.weed) rate *= 0.5;
        plot.growth = Math.min(1, plot.growth + rate);
      }
      plot.moisture = Math.max(0, plot.moisture - dry);
    }
    state.night = 1;
    state.day += 1;
    if (state.day > SEASON_DAYS) {
      state.seasonOver = true;
      state.day = SEASON_DAYS;
      return EVENT_DAY | EVENT_SEASON_OVER;
    }
    const next = weatherAt(state.day);
    if (next.id === 'hujan') {
      for (let i = 0; i < state.plots.length; i += 1) state.plots[i].moisture = 1;
      say(`Hari ${state.day}: Hujan! Semua petak tersiram gratis.`);
    } else if (next.id === 'kemarau') {
      say(`Hari ${state.day}: Kemarau — tanah mengering 2x. Siram pagi-pagi!`);
    } else {
      say(`Hari ${state.day} — ${next.name}. Selamat berkebun!`);
    }
    // New-day events: a weed here, a caterpillar there.
    const grown = [];
    for (let i = 0; i < state.plots.length; i += 1) {
      if (state.plots[i].crop >= 0) grown.push(i);
    }
    if (grown.length > 0) {
      if (random() < EVENT_CHANCE.weed) {
        const at = grown[randomInt(random, 0, grown.length)];
        state.plots[at].weed = true;
      }
      if (random() < EVENT_CHANCE.pest) {
        const at = grown[randomInt(random, 0, grown.length)];
        state.plots[at].pest = true;
        say('Ada ulat di kebun! Usir dengan Cangkul.');
      }
    }
    return EVENT_DAY;
  }

  function reset() {
    // Copy the FRESH STATE's fields into this same state object (the methods
    // close over it), never the fresh garden's method names.
    const freshState = createGarden(random).state;
    for (const key of Object.keys(state)) delete state[key];
    Object.assign(state, freshState);
  }

  return {
    state,
    weatherToday,
    weatherAt,
    stageOf,
    isReady,
    plant,
    water,
    hoe,
    harvest,
    sellAll,
    buySeed,
    useTool,
    endDay,
    reset,
  };
}
