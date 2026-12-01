// KEBUN MUSIM — every tuning number, crop, weather rule and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One season lasts this many days; after the last day the season ends. */
export const SEASON_DAYS = 10;

/** The garden bed: columns x rows of plots. */
export const GRID = { cols: 6, rows: 4 };

/** Where the garden bed lives inside the 1280x720 field. */
export const BED = { x: 212, y: 92, width: 856, height: 540 };

/** Left panel (tools + seed inventory) and right panel (shop + forecast). */
export const PANEL_LEFT = { x: 0, y: 72, width: 200, height: 648 };
export const PANEL_RIGHT = { x: 1084, y: 72, width: 196, height: 648 };

/** Top strip: title, season calendar, weather, coins. */
export const BAR_TOP = { x: 0, y: 0, width: 1280, height: 72 };

/** Bottom strip: hints, selected tool, the End Day button. */
export const BAR_BOTTOM = { x: 0, y: 648, width: 1280, height: 72 };

/** The four crops. days = days of good watering to reach harvest. */
export const CROPS = [
  {
    id: 'selada',
    name: 'Selada',
    seedPrice: 3,
    sellPrice: 6,
    days: 2,
    leaf: '#7ed957',
    deep: '#3f9e3a',
    fruit: '#b8e986',
    blurb: 'Cepat panen',
  },
  {
    id: 'wortel',
    name: 'Wortel',
    seedPrice: 5,
    sellPrice: 11,
    days: 3,
    leaf: '#4caf50',
    deep: '#2e7d32',
    fruit: '#ff8c42',
    blurb: 'Akar manis',
  },
  {
    id: 'tomat',
    name: 'Tomat',
    seedPrice: 9,
    sellPrice: 20,
    days: 5,
    leaf: '#43a047',
    deep: '#1b5e20',
    fruit: '#e53935',
    blurb: 'Butuh air ekstra',
  },
  {
    id: 'labu',
    name: 'Labu Musim',
    seedPrice: 14,
    sellPrice: 36,
    days: 7,
    leaf: '#66bb6a',
    deep: '#33691e',
    fruit: '#fb8c00',
    blurb: 'Tanam sblm hari 4!',
  },
];

/** Growth stage cut-offs (fraction of full growth): seed, sprout, young, mature, ready. */
export const STAGES = [0, 0.2, 0.45, 0.7, 1.0];

/** A pumpkin planted on or after this day never fruits (season-reward choice). */
export const LABU_LATE_DAY = 4;

/** Starting wallet and seed stock. */
export const START = { coins: 40, seeds: [3, 2, 2, 1] };

/** Moisture: a plot below this dries out and growth stalls that day. */
export const DRY_LINE = 0.25;
/** Moisture above this gives a small growth bonus. */
export const WET_BONUS_LINE = 0.6;
/** How much moisture a dry day takes away; drought takes twice this. */
export const DRY_PER_DAY = 0.45;

/** Weather kinds, their weights in the forecast roll and their drying power. */
export const WEATHER = [
  { id: 'cerah', name: 'Cerah', weight: 45, dry: 1, icon: 'sun' },
  { id: 'berawan', name: 'Berawan', weight: 20, dry: 0.6, icon: 'cloud' },
  { id: 'hujan', name: 'Hujan', weight: 20, dry: 0, icon: 'rain' },
  { id: 'kemarau', name: 'Kemarau', weight: 15, dry: 2, icon: 'drought' },
];

/** Chance each new day spawns a weed / a caterpillar on a grown plot. */
export const EVENT_CHANCE = { weed: 0.3, pest: 0.22 };

/** Tools: 1 hoe, 2 seeds, 3 watering can, 4 harvest basket. */
export const TOOLS = [
  { id: 'cangkul', name: 'Cangkul', key: '1', hint: 'Cabut gulma & usir ulat' },
  { id: 'benih', name: 'Benih', key: '2', hint: 'Klik petak kosong untuk tanam' },
  { id: 'gembor', name: 'Gembor', key: '3', hint: 'Klik petak untuk menyiram' },
  { id: 'panen', name: 'Panen', key: '4', hint: 'Klik tanaman matang untuk panen' },
];

export const PALETTE = {
  backdrop: '#1d2b1f',
  skyTop: '#bfe3f0',
  skyBottom: '#eaf6d8',
  panel: '#f7f3e3',
  panelEdge: '#d8cfae',
  panelDark: '#efe8cf',
  soilDry: '#b0824f',
  soilWet: '#6f4a26',
  soilEdge: '#8a6238',
  grass: '#79b34a',
  grassDark: '#5d9440',
  path: '#d9c08a',
  text: '#2e3a26',
  muted: '#6b7a5e',
  coin: '#f2c94c',
  coinEdge: '#b8860b',
  accent: '#e2703a',
  accentDark: '#b34a1f',
  water: '#4fc3f7',
  waterDeep: '#0288d1',
  night: 'rgba(10, 18, 40, 0.55)',
  toast: '#2e3a26',
  title: '#2e5d23',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best season score is kept between visits (this browser only). */
export const BEST_KEY = 'kebun-musim.best';
