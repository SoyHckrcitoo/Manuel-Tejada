import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MOTION_DURATION,
  MOTION_EASE,
  MOTION_SPRING,
  createDockVariants,
  createDrawerVariants,
  createEntranceVariants,
  createModalVariants,
  getStaggerDelaySec,
  resolveMotionMode,
  resolveParallaxMultiplier,
} from './motionSystem';

test('resolveMotionMode returns reduced when OS prefers reduced motion', () => {
  assert.equal(
    resolveMotionMode({ reducedMotion: true, coarsePointer: false, saveData: false }),
    'reduced',
  );
  assert.equal(
    resolveMotionMode({ reducedMotion: true, coarsePointer: true, saveData: true }),
    'reduced',
  );
});

test('resolveMotionMode returns moderate for coarse pointer or saveData and full for desktop', () => {
  assert.equal(
    resolveMotionMode({ reducedMotion: false, coarsePointer: true, saveData: false }),
    'moderate',
  );
  assert.equal(
    resolveMotionMode({ reducedMotion: false, coarsePointer: false, saveData: true }),
    'moderate',
  );
  assert.equal(
    resolveMotionMode({ reducedMotion: false, coarsePointer: false, saveData: false }),
    'full',
  );
});

test('getStaggerDelaySec clamps negative indices and enforces max cap', () => {
  assert.equal(getStaggerDelaySec(-3, 0.05, 0.3), 0);
  assert.equal(getStaggerDelaySec(0, 0.05, 0.3), 0);
  assert.equal(getStaggerDelaySec(3, 0.05, 0.3), 0.15);
  assert.equal(getStaggerDelaySec(20, 0.05, 0.3), 0.3);
  assert.equal(getStaggerDelaySec(2, 0.05, 0.3, 0.1), 0.2);
});

test('createEntranceVariants strips spatial motion when reducedMotion is enabled', () => {
  const reduced = createEntranceVariants({ reducedMotion: true, y: 20, scale: 0.95 });
  assert.deepEqual(reduced.hidden, { opacity: 1, x: 0, y: 0, scale: 1 });
  assert.equal(reduced.visible.transition.duration, 0);

  const full = createEntranceVariants({
    reducedMotion: false,
    y: 16,
    duration: MOTION_DURATION.slow,
    delay: 0.08,
  });
  assert.equal(full.hidden.y, 16);
  assert.equal(full.visible.opacity, 1);
  assert.equal(full.visible.y, 0);
  assert.equal(full.visible.transition.duration, MOTION_DURATION.slow);
  assert.deepEqual(full.visible.transition.ease, MOTION_EASE.expoOut);
});

test('createDockVariants, createModalVariants, and createDrawerVariants expose clean motion states', () => {
  const dock = createDockVariants(false, 24);
  assert.equal(dock.hidden.y, 24);
  assert.equal(dock.visible.y, 0);
  assert.equal(dock.exit.y, 24);

  const modal = createModalVariants(false);
  assert.equal(modal.panel.initial.scale, 0.985);
  assert.equal(modal.panel.animate.scale, 1);

  const modalReduced = createModalVariants(true);
  assert.equal(modalReduced.panel.initial.scale, 1);

  const drawer = createDrawerVariants(false);
  assert.equal(drawer.initial.y, -10);
  assert.equal(drawer.animate.y, 0);
});

test('resolveParallaxMultiplier scales appropriately across motion modes', () => {
  assert.equal(resolveParallaxMultiplier('reduced'), 0);
  assert.equal(resolveParallaxMultiplier('moderate'), 0.4);
  assert.equal(resolveParallaxMultiplier('full'), 1);
  assert.ok(MOTION_SPRING.snappy.stiffness > MOTION_SPRING.gentle.stiffness);
});
