// Moonpetal Garden — everything on screen, drawn by hand on one canvas.
// No images, no fonts from the network: shapes, gradients and system fonts only.
// Layout (1280 x 800): header bar, garden grid in the middle, a side panel on the
// right, and a toolbar along the bottom.

import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  GRID_COLS,
  GRID_ORIGIN_X,
  GRID_ORIGIN_Y,
  GRID_ROWS,
  PLOT_GAP,
  PLOT_SIZE,
} from './config.js';
import { CROP_ORDER, cropById, stageForProgress } from './crops.js';
import { seasonForDay, seasonProgress, yearProgress } from './seasons.js';
import { basketCount } from './garden.js';

const TITLE_FONT = 'Georgia, "Times New Roman", serif';
const UI_FONT = '"Trebuchet MS", "Segoe UI", Verdana, sans-serif';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function plotRect(plot) {
  return {
    x: GRID_ORIGIN_X + plot.col * (PLOT_SIZE + PLOT_GAP),
    y: GRID_ORIGIN_Y + plot.row * (PLOT_SIZE + PLOT_GAP),
    w: PLOT_SIZE,
    h: PLOT_SIZE,
  };
}

export function plotAtPoint(x, y) {
  const col = Math.floor((x - GRID_ORIGIN_X) / (PLOT_SIZE + PLOT_GAP));
  const row = Math.floor((y - GRID_ORIGIN_Y) / (PLOT_SIZE + PLOT_GAP));
  if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return null;
  const localX = (x - GRID_ORIGIN_X) % (PLOT_SIZE + PLOT_GAP);
  const localY = (y - GRID_ORIGIN_Y) % (PLOT_SIZE + PLOT_GAP);
  if (localX > PLOT_SIZE || localY > PLOT_SIZE) return null;
  return { col, row };
}

// --- background -------------------------------------------------------------

function drawSkyAndGrass(ctx, season) {
  const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  sky.addColorStop(0, season.sky);
  sky.addColorStop(0.55, season.skyDeep);
  sky.addColorStop(0.56, season.grass);
  sky.addColorStop(1, season.grassDark);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Rolling hill line behind the beds.
  ctx.fillStyle = season.grassDark;
  ctx.beginPath();
  ctx.moveTo(0, 130);
  ctx.quadraticCurveTo(320, 96, 640, 122);
  ctx.quadraticCurveTo(960, 148, CANVAS_WIDTH, 118);
  ctx.lineTo(CANVAS_WIDTH, 170);
  ctx.lineTo(0, 170);
  ctx.closePath();
  ctx.fill();

  // Drifting clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  drawCloud(ctx, 150, 52, 1);
  drawCloud(ctx, 640, 38, 0.8);
  drawCloud(ctx, 1080, 60, 1.1);
}

function drawCloud(ctx, x, y, scale) {
  ctx.beginPath();
  ctx.ellipse(x, y, 42 * scale, 16 * scale, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 28 * scale, y + 4 * scale, 30 * scale, 13 * scale, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 30 * scale, y + 5 * scale, 26 * scale, 12 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawSunOrMoon(ctx, seasonIndex, weather) {
  if (weather === 'rain') return;
  // Tucked into the header's empty top-right corner, clear of the weather text.
  const x = 1218;
  const y = 44;
  ctx.save();
  ctx.fillStyle = seasonIndex === 3 ? '#f4f1de' : '#ffd94d';
  ctx.beginPath();
  ctx.arc(x, y, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,77,0.5)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, y, 28, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawRain(ctx, time) {
  ctx.save();
  ctx.strokeStyle = 'rgba(120,160,220,0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 40; i++) {
    const x = ((i * 137 + time * 90) % 1400) - 60;
    const y = ((i * 211 + time * 260) % 820) - 20;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 6, y + 16);
    ctx.stroke();
  }
  ctx.restore();
}

// --- plants -----------------------------------------------------------------

function drawLeaf(ctx, x, y, size, angle, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.ellipse(0, 0, size, size * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// One plant, drawn at the centre (cx, cy) of its bed, at `stage` 0..3.
// Each crop is recognisable at every stage: moonpetal opens violet petals,
// tomato grows red fruit, pumpkin swells orange, sunflower turns a big yellow face.
function drawCropPlant(ctx, crop, stage, cx, cy, progress) {
  const sway = Math.sin(Date.now() / 900 + cx) * 1.5;
  ctx.save();
  ctx.translate(cx + sway, cy);

  if (stage === 0) {
    // Seed: two tiny mounds and a speck of seed in the soil.
    ctx.fillStyle = '#5d3a1a';
    ctx.beginPath();
    ctx.arc(-6, 12, 5, 0, Math.PI * 2);
    ctx.arc(7, 13, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = crop.petal;
    ctx.beginPath();
    ctx.arc(0, 8, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Stem, shared by stages 1..3, taller as the plant grows.
  const stemH = stage === 1 ? 16 : stage === 2 ? 30 : 40;
  ctx.strokeStyle = '#3f7d33';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 18);
  ctx.quadraticCurveTo(3, 18 - stemH / 2, 0, 18 - stemH);
  ctx.stroke();

  if (stage === 1) {
    // Sprout: two small leaves.
    drawLeaf(ctx, -8, 2, 9, -0.7, crop.leaf);
    drawLeaf(ctx, 8, 0, 9, 0.7, crop.leaf);
    ctx.restore();
    return;
  }

  if (stage === 2) {
    // Growing: bushier leaves, a bud for flowers or small fruit for vegetables.
    drawLeaf(ctx, -12, -6, 13, -0.8, crop.leaf);
    drawLeaf(ctx, 12, -8, 13, 0.8, crop.leaf);
    drawLeaf(ctx, -6, -16, 10, -0.4, crop.leaf);
    drawLeaf(ctx, 7, -18, 10, 0.4, crop.leaf);
    ctx.fillStyle = crop.petal;
    ctx.beginPath();
    ctx.arc(0, 18 - stemH - 2, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Mature: the full flower / fruit.
  drawLeaf(ctx, -14, -4, 14, -0.9, crop.leaf);
  drawLeaf(ctx, 14, -6, 14, 0.9, crop.leaf);
  const topY = 18 - stemH;
  if (crop.id === 'tomato') {
    ctx.fillStyle = crop.petal;
    ctx.beginPath();
    ctx.arc(-10, topY - 2, 11, 0, Math.PI * 2);
    ctx.arc(10, topY, 11, 0, Math.PI * 2);
    ctx.arc(0, topY - 12, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(-13, topY - 6, 3, 0, Math.PI * 2);
    ctx.arc(7, topY - 4, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (crop.id === 'pumpkin') {
    ctx.fillStyle = crop.petal;
    ctx.beginPath();
    ctx.ellipse(0, topY + 2, 22, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = crop.petalDark;
    ctx.lineWidth = 2;
    for (const off of [-10, 0, 10]) {
      ctx.beginPath();
      ctx.moveTo(off, topY - 12);
      ctx.quadraticCurveTo(off + 3, topY + 2, off, topY + 16);
      ctx.stroke();
    }
  } else {
    // Flower head: petals around a centre (moonpetal / sunflower).
    const petalCount = crop.id === 'sunflower' ? 12 : 8;
    const petalLen = crop.id === 'sunflower' ? 20 : 16;
    const radius = crop.id === 'sunflower' ? 15 : 12;
    for (let i = 0; i < petalCount; i++) {
      const angle = (i / petalCount) * Math.PI * 2 + (progress >= 1 ? 0 : 0.2);
      const px = Math.cos(angle) * radius;
      const py = topY + Math.sin(angle) * radius;
      ctx.fillStyle = i % 2 === 0 ? crop.petal : crop.petalDark;
      ctx.beginPath();
      ctx.ellipse(px, py, petalLen / 2, 6, angle, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = crop.centre;
    ctx.beginPath();
    ctx.arc(0, topY, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = crop.petalDark;
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * 4, topY + Math.sin(angle) * 4, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawPestBug(ctx, x, y, time) {
  const bob = Math.sin(time * 5 + x) * 2;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.fillStyle = '#7a2e2e';
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3d1515';
  ctx.beginPath();
  ctx.arc(11, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3d1515';
  ctx.lineWidth = 2;
  for (const leg of [-6, 0, 6]) {
    ctx.beginPath();
    ctx.moveTo(leg, 6);
    ctx.lineTo(leg - 3, 13);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(leg, -6);
    ctx.lineTo(leg - 3, -13);
    ctx.stroke();
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(12, -2, 2, 0, Math.PI * 2);
  ctx.arc(12, 3, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// --- garden beds ------------------------------------------------------------

function drawPlot(ctx, plot, hovered, time) {
  const r = plotRect(plot);
  const crop = plot.cropId ? cropById(plot.cropId) : null;
  const stage = crop ? stageForProgress(plot.progress) : 0;

  // Bed: dark soil with a lighter rim, wet when watered.
  ctx.fillStyle = '#8a5a33';
  roundRect(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 12);
  ctx.fill();
  ctx.fillStyle = plot.watered ? '#4a2f18' : '#6b4423';
  roundRect(ctx, r.x, r.y, r.w, r.h, 10);
  ctx.fill();
  // Soil furrows.
  ctx.strokeStyle = 'rgba(0,0,0,0.18)';
  ctx.lineWidth = 3;
  for (let i = 1; i <= 3; i++) {
    const fy = r.y + (r.h / 4) * i;
    ctx.beginPath();
    ctx.moveTo(r.x + 8, fy);
    ctx.lineTo(r.x + r.w - 8, fy);
    ctx.stroke();
  }

  if (crop) {
    drawCropPlant(ctx, crop, stage, r.x + r.w / 2, r.y + r.h / 2 + 8, plot.progress);
    // Growth bar under the plant.
    const barW = 72;
    const bx = r.x + (r.w - barW) / 2;
    const by = r.y + r.h - 14;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(ctx, bx, by, barW, 7, 3);
    ctx.fill();
    ctx.fillStyle = stage === 3 ? '#ffd23e' : '#8fe388';
    roundRect(ctx, bx, by, barW * Math.min(1, plot.progress), 7, 3);
    ctx.fill();
    // Sparkle on mature crops so "ready to pick" reads at a glance.
    if (stage === 3) {
      const tw = 0.5 + 0.5 * Math.sin(time * 4 + plot.index);
      ctx.fillStyle = `rgba(255,240,150,${0.4 + 0.5 * tw})`;
      ctx.font = '16px sans-serif';
      ctx.fillText('✦', r.x + r.w - 20, r.y + 20);
    }
  } else {
    // Empty bed: faint dotted outline inviting a seed.
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.setLineDash([4, 5]);
    ctx.lineWidth = 2;
    roundRect(ctx, r.x + 14, r.y + 14, r.w - 28, r.h - 28, 8);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Water drops on a watered bed.
  if (plot.watered && crop) {
    ctx.fillStyle = 'rgba(140,200,255,0.9)';
    ctx.beginPath();
    ctx.arc(r.x + 14, r.y + 16, 3.5, 0, Math.PI * 2);
    ctx.arc(r.x + r.w - 16, r.y + 22, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  if (plot.pest) drawPestBug(ctx, r.x + r.w - 26, r.y + 30, time);

  if (hovered) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    roundRect(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 12);
    ctx.stroke();
  }
}

// --- watering can (the tool in hand) ----------------------------------------

export function drawWateringCan(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  // Spout.
  ctx.strokeStyle = '#5b7fa6';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-6, -6);
  ctx.lineTo(-30, -18);
  ctx.stroke();
  // Rose head.
  ctx.fillStyle = '#7fa3c7';
  ctx.beginPath();
  ctx.arc(-32, -19, 7, 0, Math.PI * 2);
  ctx.fill();
  // Body.
  ctx.fillStyle = '#6f9fd0';
  ctx.beginPath();
  ctx.moveTo(-14, -14);
  ctx.quadraticCurveTo(14, -18, 18, 2);
  ctx.quadraticCurveTo(19, 14, 6, 15);
  ctx.lineTo(-12, 15);
  ctx.quadraticCurveTo(-18, 6, -14, -14);
  ctx.closePath();
  ctx.fill();
  // Handle.
  ctx.strokeStyle = '#4a6d94';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(2, -8, 13, Math.PI * 1.1, Math.PI * 1.9);
  ctx.stroke();
  ctx.restore();
}

// --- header: coins, season calendar, weather --------------------------------

function drawHeader(ctx, state, ui) {
  const { season, seasonIndex, dayInSeason } = seasonForDay(state.day);
  ctx.fillStyle = 'rgba(20,40,24,0.55)';
  roundRect(ctx, 16, 12, CANVAS_WIDTH - 32, 84, 16);
  ctx.fill();

  // Title.
  ctx.fillStyle = '#fff8e6';
  ctx.font = `bold 30px ${TITLE_FONT}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('🌙 Moonpetal Garden', 34, 40);
  ctx.font = `13px ${UI_FONT}`;
  ctx.fillStyle = 'rgba(255,248,230,0.8)';
  ctx.fillText('Grow a year of crops — plant, water, harvest, sell.', 36, 72);

  // Coins.
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.arc(430, 54, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a6d00';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('¢', 425, 55);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`${state.coins}`, 454, 55);
  ctx.font = `12px ${UI_FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText('coins', 454, 78);

  // Season calendar: name, day, four-season progress bar.
  const calX = 560;
  const calW = 330;
  ctx.fillStyle = '#fff';
  ctx.font = `bold 22px ${UI_FONT}`;
  ctx.fillText(`${season.name}  ·  Day ${dayInSeason} / 8`, calX, 38);
  ctx.font = `12px ${UI_FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText(`Year ${Math.floor(state.day / 32) + 1} · ${season.blurb}`, calX, 64);
  // Four season cells: filled green for past seasons, gold for the current one.
  const cellW = (calW - 18) / 4;
  for (let i = 0; i < 4; i++) {
    const cx = calX + i * (cellW + 6);
    const done = i < seasonIndex || (i === seasonIndex && dayInSeason >= 8);
    const current = i === seasonIndex;
    ctx.fillStyle = current ? '#ffd23e' : done ? '#8fe388' : 'rgba(255,255,255,0.25)';
    roundRect(ctx, cx, 76, cellW, 10, 5);
    ctx.fill();
  }

  // Weather + day timer.
  const wx = 940;
  ctx.font = '28px sans-serif';
  ctx.fillText(state.weather === 'rain' ? '🌧️' : '☀️', wx, 40);
  ctx.fillStyle = '#fff';
  ctx.font = `13px ${UI_FONT}`;
  ctx.fillText(state.weather === 'rain' ? 'Rain — beds watered!' : 'Sunny', wx + 34, 34);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText(state.yearOver ? 'Year complete!' : `Day ends in ${Math.ceil(ui.daySecondsLeft)}s (N)`, wx + 34, 56);
  // Day progress bar.
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  roundRect(ctx, wx + 34, 66, 150, 8, 4);
  ctx.fill();
  ctx.fillStyle = '#8fe388';
  roundRect(ctx, wx + 34, 66, 150 * (1 - ui.daySecondsLeft / ui.dayLength), 8, 4);
  ctx.fill();

  // Year progress, thin line at the very bottom of the header.
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.fillRect(16, 92, CANVAS_WIDTH - 32, 3);
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(16, 92, (CANVAS_WIDTH - 32) * yearProgress(state.day), 3);
}

// --- side panel: basket, goals, tips ----------------------------------------

function drawSidePanel(ctx, state) {
  const x = 952;
  const y = 120;
  const w = 312;
  ctx.fillStyle = 'rgba(20,40,24,0.55)';
  roundRect(ctx, x, y, w, 576, 16);
  ctx.fill();
  ctx.fillStyle = '#fff8e6';
  ctx.font = `bold 20px ${UI_FONT}`;
  ctx.fillText('🧺 Harvest Basket', x + 18, y + 32);
  ctx.font = `13px ${UI_FONT}`;
  ctx.fillStyle = 'rgba(255,248,230,0.8)';
  const total = basketCount(state);
  ctx.fillText(total === 0 ? 'Empty — harvest mature crops!' : `${total} crop${total > 1 ? 's' : ''} ready to sell`, x + 18, y + 56);

  let rowY = y + 84;
  for (const id of CROP_ORDER) {
    const crop = cropById(id);
    const count = state.basket[id] ?? 0;
    ctx.fillStyle = count > 0 ? '#fff' : 'rgba(255,255,255,0.45)';
    ctx.font = `15px ${UI_FONT}`;
    ctx.fillText(`● ${crop.name}`, x + 18, rowY);
    ctx.fillText(`× ${count}`, x + 170, rowY);
    ctx.fillStyle = '#ffd23e';
    ctx.fillText(`${crop.sellPrice}¢`, x + 240, rowY);
    rowY += 28;
  }

  // Sell button (drawn, clickable — input.js maps its rect).
  ctx.fillStyle = total > 0 ? '#ffb020' : 'rgba(255,255,255,0.25)';
  roundRect(ctx, x + 18, rowY + 6, w - 36, 40, 10);
  ctx.fill();
  ctx.fillStyle = total > 0 ? '#4a2f00' : 'rgba(255,255,255,0.6)';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(total > 0 ? `Sell all  (S)` : 'Sell all  (S)', x + 18 + 78, rowY + 31);

  // Year goal.
  const goalY = rowY + 76;
  ctx.fillStyle = '#fff8e6';
  ctx.font = `bold 17px ${UI_FONT}`;
  ctx.fillText('🎯 Year goal', x + 18, goalY);
  ctx.font = `13px ${UI_FONT}`;
  ctx.fillStyle = 'rgba(255,248,230,0.85)';
  ctx.fillText(`Earned so far: ${state.earnedTotal} coins`, x + 18, goalY + 26);
  ctx.fillText(`Harvested: ${state.harvestedTotal} crops`, x + 18, goalY + 48);
  ctx.fillText(`Planted: ${state.plantedTotal} seeds`, x + 18, goalY + 70);
  ctx.fillText('Finish the year rich —', x + 18, goalY + 96);
  ctx.fillText('in-season crops pay double growth!', x + 18, goalY + 116);

  // Log lines.
  const logY = goalY + 150;
  ctx.fillStyle = '#fff8e6';
  ctx.font = `bold 15px ${UI_FONT}`;
  ctx.fillText('Garden news', x + 18, logY);
  ctx.font = `12px ${UI_FONT}`;
  state.log.slice(0, 4).forEach((line, i) => {
    ctx.fillStyle = `rgba(255,248,230,${0.9 - i * 0.2})`;
    ctx.fillText(`• ${line}`, x + 18, logY + 22 + i * 20);
  });
}

// --- toolbar: seeds, watering can, end day ----------------------------------

export function toolbarRects() {
  const y = 716;
  const rects = { seeds: [], can: null, endDay: null };
  let x = 24;
  for (let i = 0; i < CROP_ORDER.length; i++) {
    rects.seeds.push({ x, y, w: 150, h: 68, cropId: CROP_ORDER[i] });
    x += 162;
  }
  rects.can = { x, y, w: 150, h: 68 };
  x += 162;
  rects.endDay = { x, y, w: 150, h: 68 };
  return rects;
}

function drawToolbar(ctx, state, ui) {
  const rects = toolbarRects();
  ctx.fillStyle = 'rgba(20,40,24,0.6)';
  roundRect(ctx, 12, 708, CANVAS_WIDTH - 24, 84, 16);
  ctx.fill();

  // Seed packets.
  rects.seeds.forEach((r, i) => {
    const crop = cropById(r.cropId);
    const count = state.seeds[r.cropId] ?? 0;
    const selected = ui.tool === `seed:${r.cropId}`;
    ctx.fillStyle = selected ? '#ffe9a8' : 'rgba(255,255,255,0.92)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    if (selected) {
      ctx.strokeStyle = '#ffb020';
      ctx.lineWidth = 3;
      roundRect(ctx, r.x, r.y, r.w, r.h, 10);
      ctx.stroke();
    }
    // Packet art: a little seed bag with the crop's colour.
    ctx.fillStyle = crop.petal;
    ctx.beginPath();
    ctx.moveTo(r.x + 14, r.y + 14);
    ctx.lineTo(r.x + 34, r.y + 14);
    ctx.lineTo(r.x + 30, r.y + 44);
    ctx.lineTo(r.x + 18, r.y + 44);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#3a2a12';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(crop.name, r.x + 44, r.y + 22);
    ctx.font = '12px sans-serif';
    ctx.fillStyle = '#5a4630';
    ctx.fillText(`× ${count} seeds · ${crop.sellPrice}¢`, r.x + 44, r.y + 40);
    ctx.fillText(`${crop.growDays}d · ${crop.favouriteSeason}`, r.x + 44, r.y + 57);
    ctx.fillStyle = '#8a6d00';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText(`[${i + 1}]`, r.x + r.w - 26, r.y + 18);
  });

  // Watering can tool.
  const can = rects.can;
  const canSelected = ui.tool === 'can';
  ctx.fillStyle = canSelected ? '#cfe6ff' : 'rgba(255,255,255,0.92)';
  roundRect(ctx, can.x, can.y, can.w, can.h, 10);
  ctx.fill();
  if (canSelected) {
    ctx.strokeStyle = '#3f8fd0';
    ctx.lineWidth = 3;
    roundRect(ctx, can.x, can.y, can.w, can.h, 10);
    ctx.stroke();
  }
  drawWateringCan(ctx, can.x + 44, can.y + 34, 0.85);
  ctx.fillStyle = '#24384a';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText('Water Can', can.x + 68, can.y + 26);
  ctx.font = '12px sans-serif';
  ctx.fillStyle = '#5a6a7a';
  ctx.fillText(canSelected ? 'in hand ✓' : 'click a bed', can.x + 68, can.y + 44);
  ctx.fillText('[5]', can.x + can.w - 26, can.y + 18);

  // End day button.
  const end = rects.endDay;
  ctx.fillStyle = '#ffb020';
  roundRect(ctx, end.x, end.y, end.w, end.h, 10);
  ctx.fill();
  ctx.fillStyle = '#4a2f00';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('☀ End Day', end.x + 18, end.y + 30);
  ctx.font = '12px sans-serif';
  ctx.fillText('grow & sleep  [N]', end.x + 18, end.y + 50);
}

// --- overlays ----------------------------------------------------------------

function drawTitleScreen(ctx, state, time) {
  ctx.fillStyle = 'rgba(16,32,20,0.62)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.fillStyle = '#fff8e6';
  ctx.font = `bold 64px ${TITLE_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('🌙 Moonpetal Garden', CANVAS_WIDTH / 2, 250);
  ctx.font = `22px ${UI_FONT}`;
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('One year. Four seasons. Grow a garden worth a fortune.', CANVAS_WIDTH / 2, 300);
  ctx.font = `17px ${UI_FONT}`;
  ctx.fillStyle = '#fff';
  ctx.fillText('Plant seeds  •  Water the beds  •  Squash pests  •  Harvest & sell', CANVAS_WIDTH / 2, 350);
  ctx.fillText('In-season crops grow twice as fast — rain waters for free.', CANVAS_WIDTH / 2, 380);
  const pulse = 0.65 + 0.35 * Math.sin(time * 3);
  ctx.fillStyle = `rgba(255,210,62,${pulse})`;
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('Press ENTER or click to start', CANVAS_WIDTH / 2, 460);
  ctx.font = `14px ${UI_FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('Mouse: plant / water / harvest  •  1–4 seeds, 5 can  •  N end day  •  S sell  •  P pause  •  M mute', CANVAS_WIDTH / 2, 510);
  ctx.textAlign = 'left';
}

function drawPausedScreen(ctx) {
  ctx.fillStyle = 'rgba(16,32,20,0.6)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.fillStyle = '#fff8e6';
  ctx.font = `bold 48px ${TITLE_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('Paused', CANVAS_WIDTH / 2, 360);
  ctx.font = `20px ${UI_FONT}`;
  ctx.fillText('Press P or click to keep gardening', CANVAS_WIDTH / 2, 410);
  ctx.textAlign = 'left';
}

function drawSeasonBanner(ctx, text, time) {
  const alpha = Math.max(0, 1 - time / 2.4);
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(20,40,24,0.75)';
  roundRect(ctx, CANVAS_WIDTH / 2 - 260, 320, 520, 90, 16);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = `bold 34px ${TITLE_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(text, CANVAS_WIDTH / 2, 362);
  ctx.font = `16px ${UI_FONT}`;
  ctx.fillStyle = '#fff';
  ctx.fillText('A new season — check what grows best now!', CANVAS_WIDTH / 2, 392);
  ctx.textAlign = 'left';
  ctx.restore();
}

function drawYearEndScreen(ctx, state) {
  ctx.fillStyle = 'rgba(16,32,20,0.72)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  ctx.fillStyle = '#fff8e6';
  ctx.font = `bold 52px ${TITLE_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('🌙 A Year in the Garden', CANVAS_WIDTH / 2, 220);
  ctx.font = `bold 30px ${UI_FONT}`;
  ctx.fillStyle = '#ffd23e';
  ctx.fillText(`You finished with ${state.coins} coins!`, CANVAS_WIDTH / 2, 290);
  ctx.font = `20px ${UI_FONT}`;
  ctx.fillStyle = '#fff';
  const lines = [
    `Crops harvested: ${state.harvestedTotal}`,
    `Crops sold: ${state.soldTotal}  ·  Coins earned from sales: ${state.earnedTotal}`,
    `Seeds planted: ${state.plantedTotal}`,
  ];
  lines.forEach((line, i) => ctx.fillText(line, CANVAS_WIDTH / 2, 340 + i * 34));
  const verdict =
    state.coins >= 400 ? 'A legendary harvest — the Moonpetals sing your name!'
    : state.coins >= 200 ? 'A fine year — the garden is proud of you.'
    : state.coins >= 100 ? 'A modest year — next spring, plant earlier and water often.'
    : 'A lean year — remember: in-season crops grow twice as fast!';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(verdict, CANVAS_WIDTH / 2, 470);
  const pulse = 0.65 + 0.35 * Math.sin(Date.now() / 400);
  ctx.fillStyle = `rgba(255,210,62,${pulse})`;
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Press R or ENTER to plant a new year', CANVAS_WIDTH / 2, 540);
  ctx.textAlign = 'left';
}

// --- the frame ---------------------------------------------------------------

export function renderFrame(ctx, state, ui, time) {
  const { season, seasonIndex } = seasonForDay(state.day);
  drawSkyAndGrass(ctx, season);
  drawSunOrMoon(ctx, seasonIndex, state.weather);
  if (state.weather === 'rain' && ui.screen === 'play') drawRain(ctx, time);

  // Garden label above the beds.
  ctx.fillStyle = 'rgba(20,40,24,0.55)';
  roundRect(ctx, GRID_ORIGIN_X - 8, 128, 788, 36, 10);
  ctx.fill();
  ctx.fillStyle = '#fff8e6';
  ctx.font = `bold 17px ${UI_FONT}`;
  ctx.fillText('🌱 Your Beds', GRID_ORIGIN_X + 10, 152);
  ctx.font = `13px ${UI_FONT}`;
  ctx.fillStyle = 'rgba(255,248,230,0.85)';
  const plantedCount = state.plots.filter((p) => p.cropId).length;
  const matureCount = state.plots.filter((p) => p.cropId && p.progress >= 1).length;
  ctx.fillText(`${plantedCount} planted · ${matureCount} ready to harvest`, GRID_ORIGIN_X + 150, 152);

  for (const plot of state.plots) {
    const hovered = ui.hoverPlot && ui.hoverPlot.col === plot.col && ui.hoverPlot.row === plot.row;
    drawPlot(ctx, plot, hovered, time);
  }

  drawHeader(ctx, state, ui);
  drawSidePanel(ctx, state);
  drawToolbar(ctx, state, ui);

  // Watering-can cursor: when the can is in hand, draw it at the mouse.
  if (ui.screen === 'play' && ui.tool === 'can' && ui.mouse) {
    drawWateringCan(ctx, ui.mouse.x + 14, ui.mouse.y - 6, 0.85);
  }

  if (ui.seasonBanner && ui.screen === 'play') {
    drawSeasonBanner(ctx, ui.seasonBanner, ui.bannerTime);
  }
  if (ui.screen === 'title') drawTitleScreen(ctx, state, time);
  else if (ui.screen === 'paused') drawPausedScreen(ctx);
  else if (ui.screen === 'yearend') drawYearEndScreen(ctx, state);
}
