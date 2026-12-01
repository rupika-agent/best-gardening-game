// Moonpetal Garden — crop catalogue and growth-stage math.
// Four original crops, each with its own schedule, price and favourite season, so the
// player really chooses between "plant now" and "wait for the season that rewards it".

export const CROPS = {
  moonpetal: {
    id: 'moonpetal',
    name: 'Moonpetal',
    nameZh: '月瓣花',
    seedCost: 4,
    sellPrice: 12,
    growDays: 3,
    favouriteSeason: 'spring',
    // Petal and stem colours used by the renderer.
    petal: '#c9a7ff',
    petalDark: '#9d6fe8',
    centre: '#ffe9a8',
    leaf: '#5da85f',
    blurb: 'Blooms fastest in spring; glows faintly at night.',
  },
  tomato: {
    id: 'tomato',
    name: 'Tomato',
    nameZh: '番茄',
    seedCost: 6,
    sellPrice: 18,
    growDays: 4,
    favouriteSeason: 'summer',
    petal: '#ff6b57',
    petalDark: '#d63d2a',
    centre: '#ffd23e',
    leaf: '#3f8f46',
    blurb: 'A summer favourite; heavy fruit, quick coin.',
  },
  pumpkin: {
    id: 'pumpkin',
    name: 'Pumpkin',
    nameZh: '南瓜',
    seedCost: 10,
    sellPrice: 34,
    growDays: 6,
    favouriteSeason: 'autumn',
    petal: '#ff9a2e',
    petalDark: '#e06f00',
    centre: '#7a4a12',
    leaf: '#4c8a3f',
    blurb: 'Slow and big; autumn makes it worth the wait.',
  },
  sunflower: {
    id: 'sunflower',
    name: 'Sunflower',
    nameZh: '向日葵',
    seedCost: 8,
    sellPrice: 26,
    growDays: 5,
    favouriteSeason: 'summer',
    petal: '#ffd23e',
    petalDark: '#f0a500',
    centre: '#6b4423',
    leaf: '#4c8a3f',
    blurb: 'Tall and sunny; loves the long summer days.',
  },
};

export const CROP_ORDER = ['moonpetal', 'tomato', 'pumpkin', 'sunflower'];

export function cropById(id) {
  return CROPS[id] ?? null;
}

// Growth stages: 0 seed, 1 sprout, 2 growing, 3 mature. Progress is 0..1 of the crop's
// growDays; the stage boundaries sit at 0, 1/3 and 2/3 so every crop visibly changes
// shape three times before it is ready to pick.
export function stageForProgress(progress) {
  if (progress >= 1) return 3;
  if (progress >= 0.66) return 2;
  if (progress >= 0.33) return 1;
  return 0;
}

export function isMature(progress) {
  return progress >= 1;
}

// How much one day's growth is worth for this crop in this season, watered or not.
// In-season watering doubles the day; out of season it halves it; a dry bed crawls.
export function dailyGrowth(crop, seasonId, watered) {
  let rate = watered ? 1 : 0.25;
  if (seasonId === crop.favouriteSeason) rate *= 2;
  else rate *= 0.5;
  return rate / crop.growDays;
}

// Coins earned for selling one harvested unit, with a small bonus when sold in the
// crop's favourite season (the market pays for what is in season).
export function sellValue(crop, seasonId) {
  return seasonId === crop.favouriteSeason ? crop.sellPrice + 2 : crop.sellPrice;
}
