// Drawing only: the garden state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Every visual is drawn from code (canvas paths) —
// no external assets. Text that holds a number is rebuilt only when it changes.
import {
  BAR_BOTTOM, BAR_TOP, BED, CROPS, FIELD, FONT, GRID, PALETTE, PANEL_LEFT,
  PANEL_RIGHT, SEASON_DAYS, STAGES, TOOLS,
} from './config.js';
import { basketCount, basketValue, seasonScore } from './economy.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Layout rects the click handler shares with the painter. */
export const LAYOUT = {
  bed: BED,
  endDay: { x: 1092, y: 656, width: 172, height: 56 },
  sell: { x: 1096, y: 560, width: 164, height: 40 },
  toolRow: (i) => ({ x: 12, y: 116 + i * 44, width: 176, height: 40 }),
  seedRow: (i) => ({ x: 12, y: 322 + i * 52, width: 176, height: 48 }),
  shopRow: (i) => ({ x: 1096, y: 116 + i * 56, width: 164, height: 52 }),
};

const PLOT_GAP = 8;

function plotRect(col, row) {
  const cellW = BED.width / GRID.cols;
  const cellH = BED.height / GRID.rows;
  return {
    x: BED.x + col * cellW + PLOT_GAP / 2,
    y: BED.y + row * cellH + PLOT_GAP / 2,
    width: cellW - PLOT_GAP,
    height: cellH - PLOT_GAP,
  };
}

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const dayLabel = cachedLabel('Hari ');
  const coinLabel = cachedLabel('');
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    if (!fonts.has(size + (weight || ''))) fonts.set(size + (weight || ''), `${weight || ''} ${size}px ${FONT}`);
    context.font = fonts.get(size + (weight || ''));
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function ellipse(cx, cy, rx, ry, color) {
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
  }

  function leaf(cx, cy, len, angle, color) {
    context.save();
    context.translate(cx, cy);
    context.rotate(angle);
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(len / 2, 0, len / 2, len / 4.5, 0, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  // ---- weather icons (drawn, 24px box centred on cx, cy) ----
  function drawWeatherIcon(kind, cx, cy, scale) {
    const s = scale || 1;
    context.save();
    context.translate(cx, cy);
    context.scale(s, s);
    if (kind === 'sun' || kind === 'drought') {
      context.strokeStyle = '#f2a007';
      context.lineWidth = 2.5;
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        context.beginPath();
        context.moveTo(Math.cos(a) * 13, Math.sin(a) * 13);
        context.lineTo(Math.cos(a) * 18, Math.sin(a) * 18);
        context.stroke();
      }
      context.fillStyle = '#ffcf3f';
      context.beginPath();
      context.arc(0, 0, 10, 0, Math.PI * 2);
      context.fill();
      if (kind === 'drought') {
        context.strokeStyle = '#b34a1f';
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(-14, 20);
        context.quadraticCurveTo(-7, 15, 0, 20);
        context.quadraticCurveTo(7, 25, 14, 20);
        context.stroke();
      }
    } else if (kind === 'cloud') {
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(-7, 2, 8, 0, Math.PI * 2);
      context.arc(2, -4, 10, 0, Math.PI * 2);
      context.arc(9, 3, 7, 0, Math.PI * 2);
      context.fill();
      context.fillRect(-14, 0, 28, 8);
    } else if (kind === 'rain') {
      context.fillStyle = '#cfd8dc';
      context.beginPath();
      context.arc(-7, -2, 8, 0, Math.PI * 2);
      context.arc(2, -8, 10, 0, Math.PI * 2);
      context.arc(9, -1, 7, 0, Math.PI * 2);
      context.fill();
      context.fillRect(-14, -4, 28, 8);
      context.fillStyle = '#4fc3f7';
      for (let i = -1; i <= 1; i += 1) {
        context.beginPath();
        context.arc(i * 9, 12, 2.5, 0, Math.PI * 2);
        context.fill();
      }
    }
    context.restore();
  }

  // ---- one plant, drawn by crop and stage ----
  function drawPlant(crop, stage, cx, cy, size, time) {
    const s = size / 64;
    const sway = Math.sin(time * 1.4 + cx * 0.05) * 1.5 * s;
    context.save();
    context.translate(cx + sway, cy);
    if (stage === 0) {
      // Sown seeds: three dots in the soil.
      context.fillStyle = crop.deep;
      for (let i = -1; i <= 1; i += 1) {
        context.beginPath();
        context.arc(i * 7 * s, 2 * s, 3 * s, 0, Math.PI * 2);
        context.fill();
      }
    } else if (stage === 1) {
      // Sprout: two small leaves.
      leaf(-3 * s, -4 * s, 12 * s, -0.7, crop.leaf);
      leaf(3 * s, -4 * s, 12 * s, 0.7, crop.leaf);
      context.strokeStyle = crop.deep;
      context.lineWidth = 2 * s;
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(0, -6 * s);
      context.stroke();
    } else {
      const grow = stage === 2 ? 0.55 : stage === 3 ? 0.85 : 1.15;
      if (crop.id === 'selada') {
        // Lettuce: a leafy rosette that fattens into a head.
        for (let i = 0; i < 5; i += 1) {
          const a = -Math.PI / 2 + (i - 2) * 0.55;
          leaf(Math.cos(a) * 10 * s * grow, -Math.abs(Math.sin(a)) * 12 * s * grow - 4 * s, 20 * s * grow, a + Math.PI / 2, i % 2 ? crop.leaf : crop.deep);
        }
        if (stage === 4) ellipse(0, -8 * s, 13 * s, 10 * s, crop.fruit);
      } else if (crop.id === 'wortel') {
        // Carrot: feathery tops, orange shoulders showing at maturity.
        context.strokeStyle = crop.deep;
        context.lineWidth = 2.5 * s;
        for (let i = -1; i <= 1; i += 1) {
          context.beginPath();
          context.moveTo(0, 0);
          context.quadraticCurveTo(i * 8 * s, -14 * s * grow, i * 12 * s, -24 * s * grow);
          context.stroke();
        }
        leaf(-8 * s, -20 * s * grow, 12 * s * grow, -0.9, crop.leaf);
        leaf(8 * s, -20 * s * grow, 12 * s * grow, 0.9, crop.leaf);
        if (stage >= 3) {
          context.fillStyle = crop.fruit;
          context.beginPath();
          context.moveTo(-7 * s, 0);
          context.lineTo(7 * s, 0);
          context.lineTo(4 * s, 10 * s);
          context.lineTo(-4 * s, 10 * s);
          context.closePath();
          context.fill();
        }
      } else if (crop.id === 'tomat') {
        // Tomato: a vine that climbs, then bears red fruit.
        context.strokeStyle = crop.deep;
        context.lineWidth = 3 * s;
        context.beginPath();
        context.moveTo(0, 2 * s);
        context.quadraticCurveTo(-6 * s, -14 * s * grow, 2 * s, -26 * s * grow);
        context.stroke();
        leaf(-8 * s, -10 * s * grow, 14 * s * grow, -0.8, crop.leaf);
        leaf(8 * s, -18 * s * grow, 14 * s * grow, 0.8, crop.leaf);
        leaf(0, -26 * s * grow, 12 * s * grow, -0.2, crop.deep);
        if (stage === 4) {
          context.fillStyle = crop.fruit;
          for (const [fx, fy] of [[-9, -12], [9, -18], [0, -6]]) {
            context.beginPath();
            context.arc(fx * s * grow, fy * s * grow, 6.5 * s, 0, Math.PI * 2);
            context.fill();
          }
        }
      } else {
        // Labu Musim: broad leaves and, when ripe, one big orange pumpkin.
        for (let i = 0; i < 3; i += 1) {
          const a = -Math.PI / 2 + (i - 1) * 0.8;
          leaf(Math.cos(a) * 12 * s * grow, -Math.abs(Math.sin(a)) * 10 * s * grow - 2 * s, 22 * s * grow, a + Math.PI / 2, i === 1 ? crop.deep : crop.leaf);
        }
        if (stage === 4) {
          context.fillStyle = crop.fruit;
          context.beginPath();
          context.ellipse(0, -2 * s, 15 * s, 12 * s, 0, 0, Math.PI * 2);
          context.fill();
          context.strokeStyle = '#d84315';
          context.lineWidth = 1.5 * s;
          context.beginPath();
          context.moveTo(0, -14 * s);
          context.quadraticCurveTo(2 * s, -20 * s, 6 * s, -20 * s);
          context.stroke();
        }
      }
    }
    context.restore();
  }

  function drawPlot(plot, stage, col, row, time) {
    const r = plotRect(col, row);
    const wet = plot.moisture > 0.5;
    context.fillStyle = wet ? PALETTE.soilWet : PALETTE.soilDry;
    roundRect(r.x, r.y, r.width, r.height, 10);
    context.fill();
    context.strokeStyle = PALETTE.soilEdge;
    context.lineWidth = 2;
    context.stroke();
    // Furrows.
    context.strokeStyle = 'rgba(0,0,0,0.12)';
    context.lineWidth = 2;
    for (let i = 1; i <= 3; i += 1) {
      const y = r.y + (r.height / 4) * i;
      context.beginPath();
      context.moveTo(r.x + 8, y);
      context.lineTo(r.x + r.width - 8, y);
      context.stroke();
    }
    const cx = r.x + r.width / 2;
    const base = r.y + r.height - 26;
    if (plot.crop >= 0) {
      const crop = CROPS[plot.crop];
      drawPlant(crop, stage, cx, base, 78, time);
      // Growth progress bar under the plant.
      const barW = r.width - 24;
      context.fillStyle = 'rgba(0,0,0,0.25)';
      roundRect(r.x + 12, r.y + r.height - 14, barW, 6, 3);
      context.fill();
      context.fillStyle = stage === 4 ? '#ffd54f' : crop.leaf;
      roundRect(r.x + 12, r.y + r.height - 14, barW * Math.min(1, plot.growth), 6, 3);
      context.fill();
      if (stage === 4) {
        text('PANEN!', cx, r.y + 20, 15, '#ffd54f', 'center', 'bold');
      }
    } else {
      text('+', cx, r.y + r.height / 2 + 8, 30, 'rgba(255,255,255,0.35)', 'center');
    }
    if (plot.weed) {
      context.strokeStyle = '#33691e';
      context.lineWidth = 2;
      for (let i = 0; i < 3; i += 1) {
        const wx = r.x + 14 + i * 10;
        context.beginPath();
        context.moveTo(wx, r.y + r.height - 6);
        context.quadraticCurveTo(wx - 3, r.y + r.height - 18, wx + 2, r.y + r.height - 24);
        context.stroke();
      }
      text('gulma', r.x + 12, r.y + 18, 11, '#c5e1a5', 'left');
    }
    if (plot.pest) {
      // Caterpillar: three green segments crawling on the plant.
      const px = cx + 18;
      const py = base - 26;
      context.fillStyle = '#8bc34a';
      for (let i = 0; i < 3; i += 1) {
        context.beginPath();
        context.arc(px - i * 7, py + Math.sin(time * 6 + i) * 2, 5, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = '#1b5e20';
      context.beginPath();
      context.arc(px + 2, py - 2, 1.5, 0, Math.PI * 2);
      context.fill();
      text('ulat!', r.x + r.width - 12, r.y + 18, 11, '#ffcc80', 'right');
    }
    if (wet) {
      context.fillStyle = '#4fc3f7';
      context.beginPath();
      context.arc(r.x + r.width - 12, r.y + r.height - 22, 3.5, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawTopBar(garden) {
    const s = garden.state;
    context.fillStyle = PALETTE.panel;
    context.fillRect(BAR_TOP.x, BAR_TOP.y, BAR_TOP.width, BAR_TOP.height);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, BAR_TOP.height - 3, FIELD.width, 3);
    // Title + sprout mark.
    leaf(30, 44, 22, -0.6, '#43a047');
    leaf(36, 44, 22, 0.6, '#7ed957');
    text('KEBUN MUSIM', 64, 46, 30, PALETTE.title, 'left', 'bold');
    // Season calendar: day dots + weather strip.
    const cx = 640;
    text(dayLabel(s.day) + ` / ${SEASON_DAYS}`, cx - 190, 30, 20, PALETTE.text, 'left', 'bold');
    text('Musim Semi', cx - 190, 54, 14, PALETTE.muted, 'left');
    for (let d = 1; d <= SEASON_DAYS; d += 1) {
      const dx = cx - 60 + (d - 1) * 17;
      context.fillStyle = d < s.day ? '#7ed957' : d === s.day ? '#e2703a' : '#ffffff';
      context.strokeStyle = PALETTE.panelEdge;
      context.lineWidth = 1.5;
      context.beginPath();
      context.arc(dx, 24, 6, 0, Math.PI * 2);
      context.fill();
      context.stroke();
    }
    const today = garden.weatherToday();
    const next1 = garden.weatherAt(s.day + 1);
    const next2 = garden.weatherAt(s.day + 2);
    const forecasts = [
      { label: 'Hari ini', w: today },
      { label: `Hari ${s.day + 1}`, w: next1 },
      { label: `Hari ${s.day + 2}`, w: next2 },
    ];
    forecasts.forEach((f, i) => {
      const fx = cx + 130 + i * 92;
      if (!f.w) return;
      drawWeatherIcon(f.w.icon, fx, 26, 0.9);
      text(f.label, fx, 56, 11, PALETTE.muted, 'center');
      text(f.w.name, fx, 68, 11, PALETTE.text, 'center');
    });
    // Coins.
    context.fillStyle = PALETTE.coin;
    context.beginPath();
    context.arc(1150, 36, 16, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.coinEdge;
    context.lineWidth = 2;
    context.stroke();
    text('K', 1150, 43, 18, '#7a5c00', 'center', 'bold');
    text(coinLabel(s.coins) + ' koin', 1174, 43, 22, PALETTE.text, 'left', 'bold');
  }

  function drawLeftPanel(garden) {
    const s = garden.state;
    context.fillStyle = PALETTE.panel;
    context.fillRect(PANEL_LEFT.x, 80, PANEL_LEFT.width, 560);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(PANEL_LEFT.width - 3, 80, 3, 560);
    text('PERALATAN', 16, 106, 15, PALETTE.muted, 'left', 'bold');
    TOOLS.forEach((tool, i) => {
      const r = LAYOUT.toolRow(i);
      const active = s.tool === tool.id;
      context.fillStyle = active ? '#ffe0b2' : '#ffffff';
      roundRect(r.x, r.y, r.width, r.height, 8);
      context.fill();
      context.strokeStyle = active ? PALETTE.accent : PALETTE.panelEdge;
      context.lineWidth = active ? 2.5 : 1.5;
      context.stroke();
      text(tool.key, r.x + 12, r.y + 27, 16, PALETTE.accentDark, 'left', 'bold');
      text(tool.name, r.x + 34, r.y + 27, 16, PALETTE.text, 'left', 'bold');
    });
    text('BENIH (Q W E R)', 16, 312, 15, PALETTE.muted, 'left', 'bold');
    CROPS.forEach((crop, i) => {
      const r = LAYOUT.seedRow(i);
      const selected = s.tool === 'benih' && s.selectedCrop === i;
      context.fillStyle = selected ? '#e8f5d8' : '#ffffff';
      roundRect(r.x, r.y, r.width, r.height, 8);
      context.fill();
      context.strokeStyle = selected ? '#7ed957' : PALETTE.panelEdge;
      context.lineWidth = selected ? 2.5 : 1.5;
      context.stroke();
      ellipse(r.x + 20, r.y + 24, 9, 9, crop.leaf);
      ellipse(r.x + 20, r.y + 24, 4, 4, crop.deep);
      text(crop.name, r.x + 36, r.y + 21, 15, PALETTE.text, 'left', 'bold');
      text(crop.blurb, r.x + 36, r.y + 39, 11, PALETTE.muted, 'left');
      text(`x${s.seeds[i]}`, r.x + r.width - 12, r.y + 28, 18, PALETTE.text, 'right', 'bold');
    });
    text('PANEN', 16, 556, 15, PALETTE.muted, 'left', 'bold');
    CROPS.forEach((crop, i) => {
      const y = 576 + i * 20;
      ellipse(24, y - 4, 6, 6, crop.fruit);
      text(`${crop.name}: ${s.harvest[i]}`, 36, y, 14, PALETTE.text, 'left');
    });
  }

  function drawRightPanel(garden) {
    const s = garden.state;
    context.fillStyle = PALETTE.panel;
    context.fillRect(PANEL_RIGHT.x, 80, PANEL_RIGHT.width, 560);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(PANEL_RIGHT.x, 80, 3, 560);
    text('TOKO BENIH', 1100, 106, 15, PALETTE.muted, 'left', 'bold');
    CROPS.forEach((crop, i) => {
      const r = LAYOUT.shopRow(i);
      const afford = s.coins >= crop.seedPrice;
      context.fillStyle = afford ? '#ffffff' : '#f0ead6';
      roundRect(r.x, r.y, r.width, r.height, 8);
      context.fill();
      context.strokeStyle = PALETTE.panelEdge;
      context.lineWidth = 1.5;
      context.stroke();
      ellipse(r.x + 18, r.y + 26, 9, 9, crop.leaf);
      text(crop.name, r.x + 34, r.y + 22, 15, PALETTE.text, 'left', 'bold');
      text(`${crop.days} hari • jual ${crop.sellPrice}`, r.x + 34, r.y + 40, 11, PALETTE.muted, 'left');
      context.fillStyle = PALETTE.coin;
      context.beginPath();
      context.arc(r.x + r.width - 34, r.y + 26, 9, 0, Math.PI * 2);
      context.fill();
      text(String(crop.seedPrice), r.x + r.width - 20, r.y + 31, 15, afford ? PALETTE.text : PALETTE.muted, 'left', 'bold');
    });
    const sell = LAYOUT.sell;
    context.fillStyle = basketCount(s) > 0 ? '#43a047' : '#bdbdbd';
    roundRect(sell.x, sell.y, sell.width, sell.height, 10);
    context.fill();
    text(`JUAL PANEN (+${basketValue(s)})`, sell.x + sell.width / 2, sell.y + 26, 15, '#ffffff', 'center', 'bold');
    text('CUACA', 1100, 470, 15, PALETTE.muted, 'left', 'bold');
    const today = garden.weatherToday();
    text(`Hari ini: ${today.name}`, 1100, 494, 14, PALETTE.text, 'left');
    const tip = today.id === 'hujan'
      ? 'Hujan menyiram semua petak gratis — hemat gembormu.'
      : today.id === 'kemarau'
        ? 'Kemarau: tanah kering 2x cepat. Siram pagi-pagi!'
        : today.id === 'berawan'
          ? 'Berawan: tanah lebih lama lembap.'
          : 'Cerah: tanaman haus, jangan lupa siram.';
    wrapText(tip, 1100, 516, 164, 14, PALETTE.muted);
  }

  function wrapText(value, x, y, maxWidth, size, color) {
    context.font = `${size}px ${FONT}`;
    context.fillStyle = color;
    context.textAlign = 'left';
    const words = value.split(' ');
    let line = '';
    let ly = y;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (context.measureText(test).width > maxWidth && line) {
        context.fillText(line, x, ly);
        line = word;
        ly += size + 5;
      } else line = test;
    }
    if (line) context.fillText(line, x, ly);
  }

  function drawBottomBar(garden) {
    const s = garden.state;
    context.fillStyle = PALETTE.panel;
    context.fillRect(BAR_BOTTOM.x, BAR_BOTTOM.y, BAR_BOTTOM.width, BAR_BOTTOM.height);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, BAR_BOTTOM.y, FIELD.width, 3);
    const tool = TOOLS.find((t) => t.id === s.tool);
    text(`Alat: ${tool.name} — ${tool.hint}`, 16, 684, 15, PALETTE.text, 'left');
    if (s.tool === 'benih') {
      const crop = CROPS[s.selectedCrop];
      text(`Benih dipilih: ${crop.name} (${crop.days} hari, jual ${crop.sellPrice} koin)`, 16, 706, 13, PALETTE.muted, 'left');
    } else {
      text('Klik petak • 1-4 ganti alat • Q/W/E/R pilih benih • Spasi: Akhiri Hari • P: Jeda', 16, 706, 13, PALETTE.muted, 'left');
    }
    if (s.message) {
      text(s.message, 640, 684, 15, PALETTE.toast, 'center');
    }
    const b = LAYOUT.endDay;
    context.fillStyle = s.seasonOver ? '#bdbdbd' : PALETTE.accent;
    roundRect(b.x, b.y, b.width, b.height, 12);
    context.fill();
    text('AKHIRI HARI', b.x + b.width / 2, b.y + 24, 17, '#ffffff', 'center', 'bold');
    text('Spasi', b.x + b.width / 2, b.y + 44, 12, '#ffe0b2', 'center');
  }

  function drawBed(garden, time) {
    const s = garden.state;
    // Grass surround + path.
    context.fillStyle = PALETTE.grass;
    roundRect(BED.x - 8, BED.y - 8, BED.width + 16, BED.height + 16, 16);
    context.fill();
    context.fillStyle = PALETTE.grassDark;
    for (let i = 0; i < 24; i += 1) {
      const gx = BED.x + ((i * 37) % BED.width);
      const gy = BED.y + ((i * 53) % BED.height);
      context.fillRect(gx, gy, 3, 7);
    }
    for (let row = 0; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) {
        const plot = s.plots[row * GRID.cols + col];
        drawPlot(plot, garden.stageOf(plot), col, row, time);
      }
    }
  }

  function drawParticles(particles) {
    for (const p of particles) {
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = p.color;
      context.beginPath();
      context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawNight(night) {
    if (night <= 0) return;
    context.fillStyle = `rgba(10, 18, 40, ${0.55 * night})`;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = `rgba(255, 244, 190, ${night})`;
    context.beginPath();
    context.arc(1120, 110, 30, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = `rgba(255, 255, 255, ${0.9 * night})`;
    for (let i = 0; i < 12; i += 1) {
      const sx = 120 + ((i * 97) % 1000);
      const sy = 100 + ((i * 61) % 420);
      context.fillRect(sx, sy, 2, 2);
    }
    text('Malam berlalu… tanaman tumbuh!', 640, 380, 30, `rgba(255,255,255,${night})`, 'center', 'bold');
  }

  // ---- the tool in the player's hand, drawn at the mouse ----
  function drawCursor(garden, mouse) {
    if (!mouse.inside) return;
    const s = garden.state;
    const { x, y } = mouse;
    context.save();
    context.translate(x, y);
    if (s.tool === 'gembor') {
      // Watering can: body, spout, handle, falling drops.
      context.fillStyle = '#78909c';
      context.beginPath();
      context.moveTo(-14, -6);
      context.lineTo(10, -6);
      context.lineTo(14, 12);
      context.lineTo(-10, 12);
      context.closePath();
      context.fill();
      context.strokeStyle = '#546e7a';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(10, 2);
      context.lineTo(26, -8);
      context.lineTo(30, -2);
      context.stroke();
      context.beginPath();
      context.moveTo(-14, -2);
      context.quadraticCurveTo(-26, -14, -12, -18);
      context.stroke();
      context.fillStyle = '#4fc3f7';
      for (let i = 0; i < 3; i += 1) {
        context.beginPath();
        context.arc(30 + i * 3, 6 + i * 7, 2.5, 0, Math.PI * 2);
        context.fill();
      }
    } else if (s.tool === 'benih') {
      const crop = CROPS[s.selectedCrop];
      context.fillStyle = '#a1887f';
      context.beginPath();
      context.moveTo(-12, -10);
      context.lineTo(12, -10);
      context.lineTo(9, 12);
      context.lineTo(-9, 12);
      context.closePath();
      context.fill();
      context.strokeStyle = '#6d4c41';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(-12, -10);
      context.lineTo(12, -10);
      context.stroke();
      ellipse(0, 2, 7, 7, crop.leaf);
    } else if (s.tool === 'cangkul') {
      context.strokeStyle = '#8d6e63';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(-12, 12);
      context.lineTo(10, -10);
      context.stroke();
      context.fillStyle = '#b0bec5';
      context.beginPath();
      context.moveTo(10, -10);
      context.lineTo(24, -2);
      context.lineTo(18, 6);
      context.lineTo(6, 0);
      context.closePath();
      context.fill();
    } else {
      // Harvest basket.
      context.fillStyle = '#a1887f';
      context.beginPath();
      context.moveTo(-14, -2);
      context.lineTo(14, -2);
      context.lineTo(10, 12);
      context.lineTo(-10, 12);
      context.closePath();
      context.fill();
      context.strokeStyle = '#6d4c41';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(0, -2, 10, Math.PI, 0);
      context.stroke();
      ellipse(0, -2, 5, 5, '#e53935');
    }
    context.restore();
  }

  function drawPanel(title, lines, prompt, best) {
    const width = 640;
    const height = 150 + lines.length * 34 + 70;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(20, 30, 18, 0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, width, height, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 72, 44, PALETTE.title, 'center', 'bold');
    lines.forEach((line, i) => {
      text(line, FIELD.width / 2, y + 128 + i * 34, 20, PALETTE.muted, 'center');
    });
    if (best !== undefined) text(best, FIELD.width / 2, y + 128 + lines.length * 34, 18, PALETTE.text, 'center');
    text(prompt, FIELD.width / 2, y + height - 36, 22, PALETTE.accentDark, 'center', 'bold');
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(garden, screen, best, mouse, particles, time) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    // Sky wash behind everything.
    const sky = context.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(1, PALETTE.skyBottom);
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    drawBed(garden, time);
    drawTopBar(garden);
    drawLeftPanel(garden);
    drawRightPanel(garden);
    drawBottomBar(garden);
    drawParticles(particles);
    drawNight(garden.state.night);
    if (screen === SCREEN_TITLE) {
      drawPanel('KEBUN MUSIM', [
        'Tanam benih, siram setiap hari, panen dan jual.',
        'Satu musim = 10 hari. Hujan menyiram gratis,',
        'kemarau mengeringkan tanah.',
        'Labu Musim hanya berbuah kalau ditanam sebelum hari ke-4.',
        'Klik petak dengan alat yang tepat. Spasi mengakhiri hari.',
      ], 'Klik atau tekan Spasi untuk mulai', `Skor musim terbaik: ${best}`);
      return;
    }
    if (screen === SCREEN_PAUSED) {
      drawPanel('Jeda', ['Kebunmu menunggu dengan sabar.'], 'Tekan P untuk lanjut');
      return;
    }
    if (screen === SCREEN_OVER) {
      const s = garden.state;
      const score = seasonScore(s);
      drawPanel('Musim Selesai!', [
        `Total panen: ${s.harvestedTotal} tanaman  •  Koin dari penjualan: ${s.sold}`,
        `Benih ditanam: ${s.plantedTotal}  •  Disiram: ${s.stats.watered}x  •  Gulma dicabut: ${s.stats.weeded}`,
        `Skor musim: ${score}`,
      ], 'Tekan Spasi untuk musim baru', `Skor musim terbaik: ${best}`);
      return;
    }
    drawCursor(garden, mouse);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, plotRect, drawWeatherIcon };
}
