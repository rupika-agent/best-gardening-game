// Moonpetal Garden — the garden itself: plots, planting, watering, pests, harvests
// and the day cycle. This is the whole simulation; rendering and input only read it.

import {
  DAYS_PER_SEASON,
  GRID_COLS,
  GRID_ROWS,
  PEST_CHANCE,
  RAIN_CHANCE,
  SEASONS_PER_YEAR,
  STARTING_COINS,
  STARTING_SEEDS,
} from './config.js';
import { CROP_ORDER, cropById, dailyGrowth, isMature, sellValue } from './crops.js';
import { seasonForDay } from './seasons.js';
import { randomChance, randomChoice, randomInt, shuffleInPlace } from './random.js';

export const TOTAL_DAYS = DAYS_PER_SEASON * SEASONS_PER_YEAR;

export function createPlot(index) {
  return {
    index,
    col: index % GRID_COLS,
    row: Math.floor(index / GRID_COLS),
    cropId: null, // null = empty bed
    progress: 0, // 0..1 of the crop's growDays
    watered: false, // watered today?
    pest: false,
    justPlanted: false, // set for one frame so the renderer can pop the seed in
  };
}

export function createGardenState(seed) {
  return {
    seed,
    day: 0, // absolute day, 0-based; day 0 is Spring day 1
    coins: STARTING_COINS,
    seeds: { ...STARTING_SEEDS },
    basket: { moonpetal: 0, tomato: 0, pumpkin: 0, sunflower: 0 },
    plots: Array.from({ length: GRID_COLS * GRID_ROWS }, (_, i) => createPlot(i)),
    weather: 'sunny', // 'sunny' | 'rain' for today
    rainToday: false,
    harvestedTotal: 0,
    plantedTotal: 0,
    soldTotal: 0,
    earnedTotal: 0,
    yearOver: false,
    log: [], // short event lines shown in the HUD toast area
  };
}

export function plotAt(state, col, row) {
  if (col < 0 || col >= GRID_COLS || row < 0 || row >= GRID_ROWS) return null;
  return state.plots[row * GRID_COLS + col];
}

export function isYearOver(state) {
  return state.day >= TOTAL_DAYS;
}

function pushLog(state, text) {
  state.log.unshift(text);
  if (state.log.length > 4) state.log.length = 4;
}

// --- actions ---------------------------------------------------------------

export function canPlant(state, plot, cropId) {
  const crop = cropById(cropId);
  if (!crop || !plot || plot.cropId) return false;
  return (state.seeds[cropId] ?? 0) > 0;
}

export function plantSeed(state, plot, cropId) {
  if (!canPlant(state, plot, cropId)) return false;
  state.seeds[cropId] -= 1;
  plot.cropId = cropId;
  plot.progress = 0;
  plot.watered = false;
  plot.pest = false;
  plot.justPlanted = true;
  state.plantedTotal += 1;
  pushLog(state, `Planted ${cropById(cropId).name}.`);
  return true;
}

export function waterPlot(state, plot) {
  if (!plot || !plot.cropId || plot.watered) return false;
  plot.watered = true;
  return true;
}

export function harvestPlot(state, plot) {
  if (!plot || !plot.cropId || !isMature(plot.progress)) return null;
  const cropId = plot.cropId;
  state.basket[cropId] = (state.basket[cropId] ?? 0) + 1;
  state.harvestedTotal += 1;
  plot.cropId = null;
  plot.progress = 0;
  plot.watered = false;
  plot.pest = false;
  pushLog(state, `Harvested a ${cropById(cropId).name}!`);
  return cropId;
}

export function squashPest(state, plot) {
  if (!plot || !plot.pest) return false;
  plot.pest = false;
  pushLog(state, 'Pest squashed — the bed can grow again.');
  return true;
}

export function buySeeds(state, cropId, count = 1) {
  const crop = cropById(cropId);
  if (!crop) return false;
  const cost = crop.seedCost * count;
  if (state.coins < cost) return false;
  state.coins -= cost;
  state.seeds[cropId] = (state.seeds[cropId] ?? 0) + count;
  pushLog(state, `Bought ${count} ${crop.name} seed${count > 1 ? 's' : ''} for ${cost} coins.`);
  return true;
}

// Sell everything in the basket at the current season's prices.
export function sellBasket(state) {
  const { season } = seasonForDay(state.day);
  let earned = 0;
  let sold = 0;
  for (const id of CROP_ORDER) {
    const count = state.basket[id] ?? 0;
    if (count === 0) continue;
    const crop = cropById(id);
    earned += sellValue(crop, season.id) * count;
    sold += count;
    state.basket[id] = 0;
  }
  if (sold === 0) return 0;
  state.coins += earned;
  state.soldTotal += sold;
  state.earnedTotal += earned;
  pushLog(state, `Sold ${sold} crop${sold > 1 ? 's' : ''} for ${earned} coins!`);
  return earned;
}

export function basketCount(state) {
  return CROP_ORDER.reduce((sum, id) => sum + (state.basket[id] ?? 0), 0);
}

export function seedCount(state) {
  return CROP_ORDER.reduce((sum, id) => sum + (state.seeds[id] ?? 0), 0);
}

// --- the day cycle ---------------------------------------------------------

// Roll tomorrow's weather and pests with the seeded rng. Rain waters every bed
// for the new day; pests infest up to two planted beds for that day only.
function rollNewDay(state, rng) {
  const raining = randomChance(rng, RAIN_CHANCE);
  state.weather = raining ? 'rain' : 'sunny';
  state.rainToday = raining;
  if (raining) {
    for (const plot of state.plots) {
      if (plot.cropId) plot.watered = true;
    }
    pushLog(state, 'Rain fell overnight — every bed is watered!');
  }

  const planted = state.plots.filter((p) => p.cropId);
  if (planted.length > 0 && randomChance(rng, PEST_CHANCE)) {
    shuffleInPlace(rng, planted);
    const count = planted.length > 6 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      planted[i].pest = true;
    }
    pushLog(state, count > 1 ? 'Pests appeared on two beds!' : 'A pest appeared on a bed!');
  }
}

// End the day: grow every plot by today's water and pest state, then roll the next
// day. A pest blocks its bed for one day only — click it away during the day and
// the bed grows; leave it and the pest scurries off overnight, costing one day.
export function advanceDay(state, rng) {
  if (isYearOver(state)) return;
  const { season } = seasonForDay(state.day);

  // Growth for the day that just ended: pests block, everything else grows.
  for (const plot of state.plots) {
    if (!plot.cropId) continue;
    if (plot.pest) continue;
    const crop = cropById(plot.cropId);
    plot.progress = Math.min(1, plot.progress + dailyGrowth(crop, season.id, plot.watered));
  }

  // Pests leave overnight; beds start the new day dry.
  for (const plot of state.plots) {
    plot.pest = false;
    plot.watered = false;
  }

  state.day += 1;
  if (isYearOver(state)) {
    state.yearOver = true;
    return;
  }
  rollNewDay(state, rng);
}

// A friendly starter layout for a fresh game: a few seeds already in the ground so
// the first screen is alive, using the seeded rng so it is reproducible.
export function scatterStarterBeds(state, rng) {
  const picks = [
    { cropId: 'moonpetal', progress: 0.15 },
    { cropId: 'tomato', progress: 0.5 },
    { cropId: 'sunflower', progress: 0.8 },
  ];
  const slots = shuffleInPlace(rng, [...state.plots.keys()]);
  picks.forEach((pick, i) => {
    const plot = state.plots[slots[i]];
    plot.cropId = pick.cropId;
    plot.progress = pick.progress;
  });
  state.plantedTotal += picks.length;
}

// --- helpers for the shot scenes -------------------------------------------

// Fill the garden with a spread of crops at every stage (used by ?shot=play).
export function fillDemoGarden(state, rng) {
  const stages = [0.05, 0.2, 0.4, 0.55, 0.75, 0.9, 1, 1];
  const cropIds = ['moonpetal', 'tomato', 'pumpkin', 'sunflower'];
  const slots = shuffleInPlace(rng, [...state.plots.keys()]);
  stages.forEach((progress, i) => {
    const plot = state.plots[slots[i]];
    plot.cropId = cropIds[i % cropIds.length];
    plot.progress = progress;
    plot.watered = randomInt(rng, 0, 1) === 1;
  });
  // One pest for flavour, on a mid-growth plot.
  const pestPlot = state.plots[slots[stages.length]];
  pestPlot.cropId = 'tomato';
  pestPlot.progress = 0.55;
  pestPlot.pest = true;
  state.plantedTotal += stages.length + 1;
}

export function randomPlantedPlot(rng, plots) {
  const planted = plots.filter((p) => p.cropId);
  if (planted.length === 0) return null;
  return randomChoice(rng, planted);
}
