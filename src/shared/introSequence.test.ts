import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FULL_INTRO_SCHEDULE,
  MT_SYMBOL_PATHS,
  MT_SYMBOL_VIEWBOX,
  REDUCED_INTRO_SCHEDULE,
  WORDMARK_CROP,
  getIntroStageAtElapsed,
  shouldSkipIntro,
} from './introSequence';

test('shouldSkipIntro bypasses intro only for autostart=1 or #admin', () => {
  assert.equal(shouldSkipIntro({ search: '?autostart=1', hash: '' }), true);
  assert.equal(shouldSkipIntro({ search: '?foo=bar&autostart=1', hash: '' }), true);
  assert.equal(shouldSkipIntro({ search: '', hash: '#admin' }), true);
  assert.equal(shouldSkipIntro({ search: '', hash: '' }), false);
  assert.equal(shouldSkipIntro({ search: '', hash: '#intro' }), false);
  assert.equal(shouldSkipIntro({ search: '?autostart=0', hash: '' }), false);
});

test('getIntroStageAtElapsed progresses cleanly through all 5 stages when catalog is ready', () => {
  assert.equal(getIntroStageAtElapsed(0, true, false), 'darkness');
  assert.equal(getIntroStageAtElapsed(250, true, false), 'darkness');
  assert.equal(
    getIntroStageAtElapsed(FULL_INTRO_SCHEDULE.darknessEndMs + 20, true, false),
    'symbol',
  );
  assert.equal(
    getIntroStageAtElapsed(FULL_INTRO_SCHEDULE.symbolEndMs + 20, true, false),
    'wordmark',
  );
  assert.equal(
    getIntroStageAtElapsed(FULL_INTRO_SCHEDULE.wordmarkEndMs + 20, true, false),
    'hold',
  );
  assert.equal(
    getIntroStageAtElapsed(FULL_INTRO_SCHEDULE.minExitStartMs + 50, true, false),
    'exit',
  );
  assert.equal(
    getIntroStageAtElapsed(
      FULL_INTRO_SCHEDULE.minExitStartMs + FULL_INTRO_SCHEDULE.exitDurationMs + 10,
      true,
      false,
    ),
    'done',
  );
});

test('getIntroStageAtElapsed holds Stage 4 until catalogReady becomes true', () => {
  const pastExitTime = FULL_INTRO_SCHEDULE.minExitStartMs + 5000;
  assert.equal(getIntroStageAtElapsed(pastExitTime, false, false), 'hold');
  assert.equal(getIntroStageAtElapsed(pastExitTime, true, false), 'done');
});

test('reduced-motion schedule completes deterministically and faster than full intro', () => {
  assert.ok(REDUCED_INTRO_SCHEDULE.minExitStartMs < FULL_INTRO_SCHEDULE.minExitStartMs);
  assert.equal(getIntroStageAtElapsed(50, true, true), 'darkness');
  assert.equal(getIntroStageAtElapsed(200, true, true), 'symbol');
  assert.equal(getIntroStageAtElapsed(450, true, true), 'wordmark');
  assert.equal(getIntroStageAtElapsed(700, true, true), 'hold');
  assert.equal(getIntroStageAtElapsed(1000, true, true), 'exit');
  assert.equal(getIntroStageAtElapsed(1500, true, true), 'done');
});

test('MT_SYMBOL_PATHS and WORDMARK_CROP match official asset geometry invariants', () => {
  assert.equal(MT_SYMBOL_VIEWBOX, '236 96 864 308');
  for (const [key, d] of Object.entries(MT_SYMBOL_PATHS)) {
    assert.ok(d.startsWith('M '), `${key} path must start with M`);
    assert.ok(d.endsWith(' Z'), `${key} path must close with Z`);
  }
  assert.ok(WORDMARK_CROP.imageScaleWidthPercent > 250);
  assert.ok(WORDMARK_CROP.frameWidthPx > WORDMARK_CROP.frameHeightPx * 8);
});
