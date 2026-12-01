// Moonpetal Garden — screenshot mode.
// ?shot=start|play|harvest|season&seed=1 renders a fixed, seeded scene for the
// screenshots, without touching normal play. Each scene is built from the same game
// state the player sees, so the shots are true renders of the game code.

import { createGardenState, fillDemoGarden } from './garden.js';
import { makeRng } from './random.js';
import { CROP_ORDER } from './crops.js';

export const SHOT_NAMES = ['start', 'play', 'harvest', 'season'];

export function readShotParams(search) {
  const params = new URLSearchParams(search);
  const shot = params.get('shot');
  const seed = Number.parseInt(params.get('seed') ?? '1', 10);
  return {
    shot: SHOT_NAMES.includes(shot) ? shot : null,
    seed: Number.isFinite(seed) ? seed : 1,
  };
}

// Build the (state, ui) pair for a shot. `ui` is filled in by the caller afterwards
// (screen, tool, day timer) — here we only shape the garden and the economy.
export function buildShotScene(shot, seed) {
  const rng = makeRng(seed);
  const state = createGardenState(seed);
  const ui = {
    screen: 'play',
    tool: 'can',
    hoverPlot: null,
    mouse: null,
    daySecondsLeft: 14,
    dayLength: 26,
    seasonBanner: null,
    bannerTime: 0,
  };

  if (shot === 'start') {
    // Title screen over an empty, freshly-tilled garden.
    ui.screen = 'title';
    ui.tool = 'can';
    return { state, ui };
  }

  if (shot === 'play') {
    // Mid-game: crops at every stage, a pest to squash, the can in hand, seeds and
    // basket stocked, the season calendar on screen.
    fillDemoGarden(state, rng);
    state.day = 10; // Summer, day 3 — tomatoes and sunflowers in season.
    state.coins = 86;
    state.seeds = { moonpetal: 5, tomato: 4, pumpkin: 2, sunflower: 3 };
    state.basket = { moonpetal: 2, tomato: 3, pumpkin: 0, sunflower: 1 };
    state.harvestedTotal = 6;
    state.earnedTotal = 74;
    state.plantedTotal = 12;
    state.log = ['Rain fell overnight — every bed is watered!', 'A pest appeared on a bed!'];
    ui.tool = 'can';
    ui.mouse = { x: 420, y: 330 };
    ui.hoverPlot = { col: 2, row: 1 };
    return { state, ui };
  }

  if (shot === 'harvest') {
    // Several mature crops ready to pick and a full basket.
    const mature = [1, 1, 1, 0.9, 1, 0.75, 1, 0.4];
    const cropIds = ['moonpetal', 'tomato', 'pumpkin', 'sunflower'];
    state.plots.forEach((plot, i) => {
      if (i < mature.length) {
        plot.cropId = cropIds[i % cropIds.length];
        plot.progress = mature[i];
        plot.watered = i % 2 === 0;
      }
    });
    state.day = 21; // Autumn, day 6 — pumpkins in season.
    state.coins = 148;
    state.seeds = { moonpetal: 2, tomato: 1, pumpkin: 3, sunflower: 0 };
    state.basket = { moonpetal: 4, tomato: 5, pumpkin: 3, sunflower: 4 };
    state.harvestedTotal = 16;
    state.earnedTotal = 186;
    state.plantedTotal = 24;
    state.log = ['Harvested a Pumpkin!', 'Sold 9 crops for 118 coins!'];
    ui.tool = 'can';
    ui.hoverPlot = { col: 1, row: 0 };
    return { state, ui };
  }

  // shot === 'season': an autumn garden in full swing, calendar showing autumn.
  // Pumpkins lead (their season), with a spread of other crops at every stage.
  const autumnCrops = ['pumpkin', 'pumpkin', 'pumpkin', 'moonpetal', 'tomato', 'sunflower', 'pumpkin', 'moonpetal', 'tomato', 'sunflower'];
  const autumnStages = [1, 0.85, 0.6, 0.45, 0.75, 0.3, 1, 0.55, 0.9, 0.2];
  const slots = [0, 1, 3, 5, 7, 8, 10, 13, 18, 21];
  slots.forEach((slot, i) => {
    const plot = state.plots[slot];
    plot.cropId = autumnCrops[i];
    plot.progress = autumnStages[i];
    plot.watered = i % 2 === 0;
  });
  state.plantedTotal += slots.length;
  state.day = 17; // Autumn, day 2.
  state.coins = 64;
  state.seeds = { moonpetal: 3, tomato: 2, pumpkin: 4, sunflower: 2 };
  state.basket = { moonpetal: 1, tomato: 0, pumpkin: 2, sunflower: 0 };
  state.harvestedTotal = 9;
  state.earnedTotal = 92;
  state.plantedTotal = 15;
  state.weather = 'sunny';
  state.log = ['Autumn arrived — pumpkins grow twice as fast!'];
  ui.seasonBanner = '🍂 Autumn has come!';
  ui.bannerTime = 0.4;
  ui.tool = 'can';
  return { state, ui };
}
