// Moonpetal Garden — mouse and keyboard input.
// Clicks land on garden beds, the seed toolbar, the watering can, or the buttons;
// keys mirror the same actions so the whole game is playable either way.

import { CROP_ORDER } from './crops.js';
import { plotAtPoint, toolbarRects } from './render.js';
import { plotAt } from './garden.js';

function pointInRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

// The toolbar rects and the side panel's Sell button live in fixed screen spots.
// The side panel's Sell button sits below the four basket rows:
// panel y=120, basket header to y+84, four 28px rows, then a 6px gap.
export function sellButtonRect() {
  return { x: 970, y: 322, w: 276, h: 40 };
}

export function createInputHandlers(canvas, actions) {
  // actions: { onPlotClick(plot), onSeedTool(cropId), onCanTool(), onEndDay(),
  //   onSell(), onStart(), onPauseToggle(), onRestart(), onMuteToggle(),
  //   onCursorMove(plot|null, x, y), screen() }
  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    const { x, y } = canvasPoint(event);
    const cell = plotAtPoint(x, y);
    actions.onCursorMove(cell, x, y);
  });

  canvas.addEventListener('click', (event) => {
    const { x, y } = canvasPoint(event);
    const screen = actions.screen();
    if (screen === 'title') {
      actions.onStart();
      return;
    }
    if (screen === 'paused') {
      actions.onPauseToggle();
      return;
    }
    if (screen === 'yearend') {
      actions.onRestart();
      return;
    }
    if (screen !== 'play') return;

    const rects = toolbarRects();
    for (const seedRect of rects.seeds) {
      if (pointInRect(x, y, seedRect)) {
        actions.onSeedTool(seedRect.cropId);
        return;
      }
    }
    if (pointInRect(x, y, rects.can)) {
      actions.onCanTool();
      return;
    }
    if (pointInRect(x, y, rects.endDay)) {
      actions.onEndDay();
      return;
    }
    if (pointInRect(x, y, sellButtonRect())) {
      actions.onSell();
      return;
    }
    const cell = plotAtPoint(x, y);
    if (cell) {
      const plot = plotAt(actions.state(), cell.col, cell.row);
      if (plot) actions.onPlotClick(plot);
    }
  });

  window.addEventListener('keydown', (event) => {
    const screen = actions.screen();
    if (event.repeat) return;
    const key = event.key.toLowerCase();

    if (screen === 'title' && (key === 'enter' || key === ' ')) {
      actions.onStart();
      return;
    }
    if (screen === 'yearend' && (key === 'r' || key === 'enter')) {
      actions.onRestart();
      return;
    }
    if (key === 'p' && (screen === 'play' || screen === 'paused')) {
      actions.onPauseToggle();
      return;
    }
    if (key === 'm') {
      actions.onMuteToggle();
      return;
    }
    if (screen !== 'play') return;

    // Seed shortcuts 1-4, watering can 5.
    const seedIndex = ['1', '2', '3', '4'].indexOf(key);
    if (seedIndex >= 0) {
      actions.onSeedTool(CROP_ORDER[seedIndex]);
      return;
    }
    if (key === '5' || key === 'w') {
      actions.onCanTool();
      return;
    }
    if (key === 'n') {
      actions.onEndDay();
      return;
    }
    if (key === 's') {
      actions.onSell();
      return;
    }
    // Arrow-key cursor: move the hovered bed, Space uses the current tool on it.
    if (key.startsWith('arrow')) {
      actions.onArrowKey(key);
      event.preventDefault();
      return;
    }
    if (key === ' ') {
      actions.onSpaceUse();
      event.preventDefault();
    }
  });
}
