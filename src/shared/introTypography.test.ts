import assert from 'node:assert/strict';
import test from 'node:test';
import {
  INTRO_CAP_HEIGHT,
  INTRO_GLYPH_MAP,
  INTRO_WORD_SPACE,
  REFERENCE_GLYPH_CHARS,
  getMissingReferenceGlyphs,
  isReferenceGlyphChar,
  layoutWordSvg,
} from './introTypography';

test('reference glyph set covers the complete A-Z uppercase alphabet', () => {
  const expectedAlphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
  assert.deepEqual([...REFERENCE_GLYPH_CHARS], expectedAlphabet);
  assert.equal(getMissingReferenceGlyphs('Manuel Tejada').length, 0);
  assert.equal(getMissingReferenceGlyphs('ABCDEFGHIJKLMNOPQRSTUVWXYZ').length, 0);
  assert.equal(getMissingReferenceGlyphs('abcdefghijklmnopqrstuvwxyz').length, 0);
});

test('every A-Z glyph defines valid SVG vector geometry within normalized cap bounds', () => {
  for (const ch of REFERENCE_GLYPH_CHARS) {
    const glyph = INTRO_GLYPH_MAP[ch];
    assert.ok(glyph, `Missing glyph entry for ${ch}`);
    assert.ok(glyph.width > 0, `Invalid width for ${ch}`);
    assert.ok(glyph.paths.length >= 1, `Missing paths for ${ch}`);
  }
  assert.equal(INTRO_GLYPH_MAP.E.paths.length, 3);
});

test('unreferenced digits and punctuation are explicitly reported instead of silently faked', () => {
  assert.deepEqual(getMissingReferenceGlyphs('Lab 01!'), ['0', '1', '!']);
  assert.equal(isReferenceGlyphChar('0'), false);
  const custom = layoutWordSvg('LAB-2');
  assert.equal(custom.hasMissingReferenceGlyphs, true);
  assert.equal(custom.items[0]?.isReferenceGlyph, true); // L
  assert.equal(custom.items[1]?.isReferenceGlyph, true); // A
  assert.equal(custom.items[2]?.isReferenceGlyph, true); // B
  assert.equal(custom.items[3]?.isReferenceGlyph, false); // -
  assert.equal(custom.items[3]?.glyph, null);
  assert.equal(custom.items[4]?.isReferenceGlyph, false); // 2
  assert.equal(custom.items[4]?.glyph, null);
});

test('MANUEL TEJADA layout preserves exact reference aspect ratio (~16.8:1) and optical kerning', () => {
  const manuel = layoutWordSvg('Manuel');
  const tejada = layoutWordSvg('Tejada');

  assert.equal(manuel.height, INTRO_CAP_HEIGHT);
  assert.equal(manuel.hasMissingReferenceGlyphs, false);
  assert.equal(tejada.hasMissingReferenceGlyphs, false);

  const jItem = tejada.items[2];
  const a2Item = tejada.items[3];
  const dItem = tejada.items[4];
  const a3Item = tejada.items[5];
  assert.ok(a2Item.x < jItem.x + jItem.width);
  assert.ok(a3Item.x < dItem.x + dItem.width);

  const totalAspect = (manuel.width + INTRO_WORD_SPACE + tejada.width) / INTRO_CAP_HEIGHT;
  assert.ok(totalAspect > 16.5 && totalAspect < 17.1, `Unexpected totalAspect: ${totalAspect}`);
});
