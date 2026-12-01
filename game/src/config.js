// Moonpetal Garden — shared constants: canvas, garden grid, crops, seasons, economy.
// Every number the game balances on lives here, so tuning is a one-file change.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 800;

// Garden grid: 4 rows x 6 columns of beds, centred in the middle band of the screen.
export const GRID_COLS = 6;
export const GRID_ROWS = 4;
export const PLOT_SIZE = 118;
export const PLOT_GAP = 16;
export const GRID_ORIGIN_X = 128;
export const GRID_ORIGIN_Y = 178;

// A game year is four seasons of 8 days each. A day lasts this long in real time
// (the player can also end the day early with N or the End Day button).
export const DAYS_PER_SEASON = 8;
export const SEASONS_PER_YEAR = 4;
export const DAY_LENGTH_SECONDS = 26;

// Starting money and shop prices.
export const STARTING_COINS = 40;
export const STARTING_SEEDS = { moonpetal: 3, tomato: 3, pumpkin: 2, sunflower: 2 };

// Growth: a crop needs `growDays` watered days to mature. In its favourite season it
// grows twice as fast; out of season it grows half as fast. A dry plot still grows a
// little (0.25 of a day's progress) so a forgotten bed is not a dead bed.
export const SEASON_GROWTH_BONUS = 2;
export const SEASON_GROWTH_PENALTY = 0.5;
export const DRY_GROWTH = 0.25;

// Daily weather chances, rolled with the seeded RNG at each dawn.
export const RAIN_CHANCE = 0.22;
export const PEST_CHANCE = 0.3;

// Pests: a plot with a pest does not grow that day; the pest scurries off overnight,
// so it costs one day at most — click it away during the day and the bed grows.

// Stage names shown in the plot tooltip / harvest panel.
export const STAGE_NAMES = ['Seed', 'Sprout', 'Growing', 'Mature'];

// Tool ids used by the toolbar and keyboard shortcuts.
export const TOOL_CAN = 'can';
export const TOOL_SEED_PREFIX = 'seed:';
