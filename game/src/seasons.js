// Moonpetal Garden — the season calendar.
// A year is four seasons; each season has its own palette, weather mood and name, and
// the calendar bar in the HUD shows where the year stands at a glance.

import { DAYS_PER_SEASON, SEASONS_PER_YEAR } from './config.js';

export const SEASONS = [
  {
    id: 'spring',
    name: 'Spring',
    nameZh: '春',
    sky: '#bfe8c9',
    skyDeep: '#8fd0a5',
    grass: '#7cc46a',
    grassDark: '#5da854',
    accent: '#ff9ec6',
    blurb: 'Soft rain, fresh soil — Moonpetals love it here.',
  },
  {
    id: 'summer',
    name: 'Summer',
    nameZh: '夏',
    sky: '#aee3f5',
    skyDeep: '#7cc8e8',
    grass: '#69b84f',
    grassDark: '#4e9a3c',
    accent: '#ffd23e',
    blurb: 'Long bright days — tomatoes and sunflowers race ahead.',
  },
  {
    id: 'autumn',
    name: 'Autumn',
    nameZh: '秋',
    sky: '#f7d9a8',
    skyDeep: '#eec27f',
    grass: '#c9a24a',
    grassDark: '#a9853a',
    accent: '#ff9a2e',
    blurb: 'Golden leaves, cool air — pumpkins swell for harvest.',
  },
  {
    id: 'winter',
    name: 'Winter',
    nameZh: '冬',
    sky: '#d7e6f2',
    skyDeep: '#b3cfe4',
    grass: '#a9b8a0',
    grassDark: '#8a9a82',
    accent: '#9fc8ff',
    blurb: 'Frost slows everything; plant little, sell what you kept.',
  },
];

export function seasonById(id) {
  return SEASONS.find((s) => s.id === id) ?? SEASONS[0];
}

// Absolute day number (0-based) -> which season and which day inside it.
export function seasonForDay(absoluteDay) {
  const seasonIndex = Math.floor(absoluteDay / DAYS_PER_SEASON) % SEASONS_PER_YEAR;
  const dayInSeason = (absoluteDay % DAYS_PER_SEASON) + 1;
  return { season: SEASONS[seasonIndex], seasonIndex, dayInSeason };
}

// Fraction of the whole year that has passed, for the calendar progress bar.
export function yearProgress(absoluteDay) {
  const totalDays = DAYS_PER_SEASON * SEASONS_PER_YEAR;
  return Math.min(1, absoluteDay / totalDays);
}

// Fraction of the current season that has passed.
export function seasonProgress(absoluteDay) {
  return ((absoluteDay % DAYS_PER_SEASON) + 1) / DAYS_PER_SEASON;
}

export function seasonLabel(absoluteDay) {
  const { season, dayInSeason } = seasonForDay(absoluteDay);
  return `${season.name} · Day ${dayInSeason} / ${DAYS_PER_SEASON}`;
}
