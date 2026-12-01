// Moonpetal Garden — entry point: boot, game loop and screen flow.
// Wires the garden simulation, the renderer, the input handlers and the sound bank
// together. Normal play starts on a fresh seeded garden; ?shot=… renders a fixed
// scene for screenshots instead.

import { CANVAS_HEIGHT, CANVAS_WIDTH, DAY_LENGTH_SECONDS, TOOL_CAN } from './config.js';
import { createSoundBank } from './audio.js';
import {
  advanceDay,
  buySeeds,
  canPlant,
  createGardenState,
  harvestPlot,
  isYearOver,
  plantSeed,
  plotAt,
  scatterStarterBeds,
  sellBasket,
  squashPest,
  waterPlot,
} from './garden.js';
import { createInputHandlers } from './input.js';
import { makeRng } from './random.js';
import { renderFrame } from './render.js';
import { buildShotScene, readShotParams } from './shots.js';
import { cropById, isMature } from './crops.js';
import { seasonForDay } from './seasons.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function scaleCanvasForDisplay() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = CANVAS_WIDTH * dpr;
  canvas.height = CANVAS_HEIGHT * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

scaleCanvasForDisplay();

const sounds = createSoundBank();

// --- game state -------------------------------------------------------------

const { shot, seed } = readShotParams(window.location.search);
const shotMode = shot !== null;

let rng = makeRng(shotMode ? seed : (Date.now() % 2147483647));
let state;
let ui;

function freshUi() {
  return {
    screen: 'title',
    tool: TOOL_CAN,
    hoverPlot: null,
    mouse: null,
    daySecondsLeft: DAY_LENGTH_SECONDS,
    dayLength: DAY_LENGTH_SECONDS,
    seasonBanner: null,
    bannerTime: 0,
  };
}

function newGame() {
  // One seed drives the whole year: the rng and the garden state share it, so a
  // fixed seed always replays the same weather, pests and starter beds.
  const seedForGame = shotMode ? seed : Math.floor(Math.random() * 2147483647);
  rng = makeRng(seedForGame);
  state = createGardenState(seedForGame);
  ui = freshUi();
  scatterStarterBeds(state, rng);
  state.weather = 'sunny';
}

// Shot mode builds its scene once and never advances the clock.
if (shotMode) {
  const scene = buildShotScene(shot, seed);
  state = scene.state;
  ui = scene.ui;
} else {
  newGame();
}

// --- actions ----------------------------------------------------------------

function useToolOnPlot(plot) {
  if (ui.screen !== 'play') return;
  if (plot.pest) {
    if (squashPest(state, plot)) sounds.pest();
    return;
  }
  if (plot.cropId && isMature(plot.progress)) {
    const harvested = harvestPlot(state, plot);
    if (harvested) sounds.harvest();
    return;
  }
  if (ui.tool.startsWith('seed:')) {
    const cropId = ui.tool.slice('seed:'.length);
    if (canPlant(state, plot, cropId)) {
      plantSeed(state, plot, cropId);
      sounds.plant();
    } else {
      sounds.error();
    }
    return;
  }
  if (ui.tool === TOOL_CAN) {
    if (waterPlot(state, plot)) sounds.water();
    else sounds.error();
  }
}

function endDay() {
  if (ui.screen !== 'play') return;
  const before = seasonForDay(state.day).seasonIndex;
  advanceDay(state, rng);
  ui.daySecondsLeft = DAY_LENGTH_SECONDS;
  const after = seasonForDay(Math.min(state.day, 31)).seasonIndex;
  if (after !== before && !isYearOver(state)) {
    const { season } = seasonForDay(state.day);
    ui.seasonBanner = `${season.name} has come!`;
    ui.bannerTime = 0;
    sounds.seasonChange();
  }
  if (isYearOver(state)) {
    ui.screen = 'yearend';
    sounds.seasonChange();
  }
}

function sellAll() {
  if (ui.screen !== 'play') return;
  const earned = sellBasket(state);
  if (earned > 0) sounds.coin();
  else sounds.error();
}

// --- input wiring -----------------------------------------------------------

createInputHandlers(canvas, {
  state: () => state,
  screen: () => ui.screen,
  onStart: () => {
    sounds.ensure();
    sounds.click();
    ui.screen = 'play';
  },
  onRestart: () => {
    newGame();
    ui.screen = 'play';
    sounds.click();
  },
  onPauseToggle: () => {
    ui.screen = ui.screen === 'paused' ? 'play' : 'paused';
    sounds.click();
  },
  onMuteToggle: () => {
    sounds.toggleMute();
  },
  onSeedTool: (cropId) => {
    ui.tool = `seed:${cropId}`;
    sounds.click();
  },
  onCanTool: () => {
    ui.tool = TOOL_CAN;
    sounds.click();
  },
  onEndDay: endDay,
  onSell: sellAll,
  onPlotClick: useToolOnPlot,
  onCursorMove: (cell, x, y) => {
    ui.hoverPlot = cell;
    ui.mouse = { x, y };
  },
  onArrowKey: (key) => {
    const current = ui.hoverPlot ?? { col: 0, row: 0 };
    const next = { ...current };
    if (key === 'arrowleft') next.col = Math.max(0, current.col - 1);
    if (key === 'arrowright') next.col = Math.min(5, current.col + 1);
    if (key === 'arrowup') next.row = Math.max(0, current.row - 1);
    if (key === 'arrowdown') next.row = Math.min(3, current.row + 1);
    ui.hoverPlot = next;
  },
  onSpaceUse: () => {
    if (!ui.hoverPlot) return;
    const plot = plotAt(state, ui.hoverPlot.col, ui.hoverPlot.row);
    if (plot) useToolOnPlot(plot);
  },
});

// Seed shop: clicking a seed packet with Shift buys one more seed of that crop.
// (Plain click selects the packet as the active tool.)
canvas.addEventListener('click', (event) => {
  if (!event.shiftKey || ui.screen !== 'play') return;
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) * (canvas.width / rect.width);
  const y = (event.clientY - rect.top) * (canvas.height / rect.height);
  // Reuse the toolbar layout: seed packets sit in a row along the bottom.
  if (y < 716 || y > 784) return;
  const index = Math.floor((x - 24) / 162);
  if (index < 0 || index > 3) return;
  const cropId = ['moonpetal', 'tomato', 'pumpkin', 'sunflower'][index];
  if (buySeeds(state, cropId, 1)) sounds.coin();
  else sounds.error();
});

// --- main loop --------------------------------------------------------------

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  const time = now / 1000;

  if (!shotMode && ui.screen === 'play') {
    ui.daySecondsLeft -= dt;
    if (ui.bannerTime < 3) ui.bannerTime += dt;
    if (ui.daySecondsLeft <= 0) endDay();
  }
  if (ui.seasonBanner && ui.bannerTime >= 2.4) ui.seasonBanner = null;

  renderFrame(ctx, state, ui, time);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
