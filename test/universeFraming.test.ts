import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  getUniverseFitTarget,
  getSectorCameraTarget,
  DEFAULT_FIT_INSETS,
  FULL_UNIVERSE_ZOOM,
} from '../src/utils/sectors.js';
import { buildCelestialUniverse } from '../src/utils/universeBuilder.js';
import { pickVisibleLabels } from '../src/components/canvas/labelDeclutter.js';
import type { RawTrackRecord } from '../src/types/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const unifiedRaw: RawTrackRecord[] = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../src/data/unified_universe.json'), 'utf8')
);
const { genres } = buildCelestialUniverse(unifiedRaw, true, [], null);

// Same transform the canvas uses: screen = (world - camera) * zoom + viewport / 2
const toScreen = (wx: number, wy: number, cam: { x: number; y: number; zoom: number }, w: number, h: number) => ({
  x: (wx - cam.x) * cam.zoom + w / 2,
  y: (wy - cam.y) * cam.zoom + h / 2,
});

describe('Universe first frame (regression: demo universe opened almost empty)', () => {
  it('the old fixed camera left most demo genre systems off-screen at 1214x632', () => {
    const oldCam = { x: 0, y: 0, zoom: FULL_UNIVERSE_ZOOM };
    const onScreen = genres.filter((g) => {
      const p = toScreen(g.x, g.y, oldCam, 1214, 632);
      return p.x >= 0 && p.x <= 1214 && p.y >= 0 && p.y <= 632;
    });
    assert.ok(genres.length >= 15, `demo should have many systems, got ${genres.length}`);
    assert.ok(onScreen.length < genres.length / 2, `old framing showed ${onScreen.length}/${genres.length}`);
  });

  for (const [w, h] of [[356, 643], [702, 849], [1214, 632], [1854, 952]] as const) {
    it(`fits every genre sun inside the usable area at ${w}x${h}`, () => {
      const cam = getUniverseFitTarget(genres, w, h);
      for (const g of genres) {
        const p = toScreen(g.x, g.y, cam, w, h);
        assert.ok(p.x >= DEFAULT_FIT_INSETS.side - 1 && p.x <= w - DEFAULT_FIT_INSETS.side + 1, `${g.name} x=${p.x.toFixed(0)}`);
        assert.ok(p.y >= DEFAULT_FIT_INSETS.top - 1 && p.y <= h - DEFAULT_FIT_INSETS.bottom + 1, `${g.name} y=${p.y.toFixed(0)}`);
      }
    });
  }

  it('keeps the original zoom for small layouts that already fit', () => {
    const small = genres.slice(0, 1).map((g) => ({ ...g, x: 0, y: 0, subgenres: [] }));
    assert.equal(getUniverseFitTarget(small, 1280, 760).zoom, FULL_UNIVERSE_ZOOM);
  });

  it('falls back to the old target with no viewport or no genres', () => {
    assert.deepEqual(getUniverseFitTarget([], 1280, 760), { x: 0, y: 0, zoom: FULL_UNIVERSE_ZOOM });
    assert.equal(getSectorCameraTarget('all', genres).zoom, FULL_UNIVERSE_ZOOM);
    assert.ok(getSectorCameraTarget('all', genres, { width: 1214, height: 632 }).zoom < FULL_UNIVERSE_ZOOM);
  });
});

describe('Genre label decluttering', () => {
  const box = (id: string, cx: number, top: number, priority: number, force = false) =>
    ({ id, cx, top, width: 100, height: 30, priority, force });

  it('keeps the higher-priority label when two collide', () => {
    const v = pickVisibleLabels([box('small', 200, 100, 1), box('big', 220, 110, 9)], 800, 600);
    assert.deepEqual([...v], ['big']);
  });

  it('keeps labels that do not collide', () => {
    assert.equal(pickVisibleLabels([box('a', 100, 100, 1), box('b', 400, 100, 1)], 800, 600).size, 2);
  });

  it('drops labels that would be clipped by the viewport edge', () => {
    assert.equal(pickVisibleLabels([box('edge', 20, 100, 5)], 800, 600).size, 0);
  });

  it('always keeps a forced (selected or hovered) label', () => {
    const v = pickVisibleLabels([box('big', 220, 110, 9), box('picked', 200, 100, 1, true)], 800, 600);
    assert.ok(v.has('picked'));
    assert.ok(!v.has('big'));
  });
});
