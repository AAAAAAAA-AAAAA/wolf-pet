const assert = require('node:assert/strict');
const test = require('node:test');
const sprites = require('../sprites.js');

function renderedPixels(rects, width, height) {
  return sprites.rasterize(rects, width, height, 1).data;
}

function countPixels(data, predicate) {
  let count = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] && predicate(data[i], data[i + 1], data[i + 2])) count++;
  }
  return count;
}

function rowPixels(data, width, y) {
  let count = 0;
  for (let x = 0; x < width; x++) {
    if (data[(y * width + x) * 4 + 3]) count++;
  }
  return count;
}

function luminance(hex) {
  const value = Number.parseInt(hex.slice(1), 16);
  return ((value >> 16) & 255) + ((value >> 8) & 255) + (value & 255);
}

test('standing wolf renders with neutral gray fur and darker gray shading', () => {
  const pixels = renderedPixels(sprites.standRects(0, 'up'), sprites.STAND_W, sprites.STAND_H);
  const neutralGray = (r, g, b) => Math.max(r, g, b) - Math.min(r, g, b) <= 8;

  assert.ok(
    countPixels(pixels, neutralGray) > countPixels(pixels, (_r, _g, _b) => true) * 0.45,
    'most of the wolf should have neutral gray fur'
  );
  assert.ok(luminance(sprites.COLORS.furD) < luminance(sprites.COLORS.fur));
});

test('standing wolf keeps the red collar, pale muzzle, and dark nose visible', () => {
  const pixels = renderedPixels(sprites.standRects(0, 'up'), sprites.STAND_W, sprites.STAND_H);

  assert.ok(countPixels(pixels, (r, g, b) => r > 120 && g < 70 && b < 70) >= 8);
  assert.ok(countPixels(pixels, (r, g, b) => r > 210 && g > 210 && b > 210) >= 12);
  assert.ok(countPixels(pixels, (r, g, b) => r < 50 && g < 50 && b < 50) >= 6);
});

test('eyes are three chunky squares: white on top, white beside, black pupil', () => {
  const white = sprites.COLORS.eye;
  const black = sprites.COLORS.pupil;
  const CELL = 3;  // standing eyes: same square size as the sitting eyes

  const stand = sprites.eyeRects('stand', {});
  assert.equal(stand.length, 3, 'one eye made of exactly three squares');
  for (const r of stand) {
    assert.equal(r[2], CELL, 'each square is two grid units wide');
    assert.equal(r[3], CELL, 'each square is two grid units tall');
    assert.ok([white, black].includes(r[4]), 'squares are only white or black');
  }

  const pupil = stand.find(r => r[4] === black);
  const whites = stand.filter(r => r[4] === white);
  assert.ok(
    whites.some(w => w[0] === pupil[0] && w[1] === pupil[1] - CELL),
    'a white square sits directly on top of the pupil (eyebrow)'
  );
  assert.ok(
    whites.some(w => w[1] === pupil[1] && w[0] === pupil[0] - CELL),
    'a white square sits beside the pupil'
  );
  // the eye box is 4x4 grid units, and stays fully on the skull
  const xs = stand.map(r => r[0]), ys = stand.map(r => r[1]);
  assert.equal(Math.max(...xs.map((x, i) => x + stand[i][2])) - Math.min(...xs), CELL * 2);
  assert.equal(Math.max(...ys.map((y, i) => y + stand[i][3])) - Math.min(...ys), CELL * 2);
  for (const r of stand) {
    assert.ok(r[0] >= 31 && r[0] + r[2] <= 43, 'standing eye stays on the skull');
    assert.ok(r[1] >= 10 && r[1] + r[3] <= 21, 'standing eye stays on the skull');
  }
});

test('sitting wolf has two mirrored three-square eyes on the head', () => {
  const black = sprites.COLORS.pupil;
  const CELL = 3;  // sitting eyes are a touch bigger than the standing eye
  const sit = sprites.eyeRects('sit', {});
  assert.equal(sit.length, 6, 'two eyes of three squares each');

  const pupils = sit.filter(r => r[4] === black);
  assert.equal(pupils.length, 2);
  assert.deepEqual(pupils[0], [15, 9, CELL, CELL, black], 'left eye pupil leans inward');
  assert.deepEqual(pupils[1], [23, 9, CELL, CELL, black], 'right eye pupil leans inward too (mirrored)');

  for (const eye of sit) {
    assert.equal(eye[2], CELL, 'sitting eyes are the bigger size');
    assert.ok(eye[0] >= 11 && eye[0] + eye[2] <= 29, 'eye stays on the head horizontally');
    assert.ok(eye[1] >= 2 && eye[1] + eye[3] <= 16, 'eye stays on the head vertically');
  }
});

test('blinking closes the eyes into a fur lid', () => {
  for (const pose of ['stand', 'sit']) {
    const lids = sprites.eyeRects(pose, { blink: true });
    assert.ok(lids.length > 0, `${pose} blinks`);
    for (const lid of lids) {
      assert.equal(lid[4], sprites.COLORS.fur, 'closed eye is fur colored');
      assert.equal(lid[2], 6, 'lid covers the whole eye width');
      assert.equal(lid[3], 6, 'lid covers the whole eye height');
    }
  }
});

test('tray icon wears the same three-square eyes as the sitting wolf', () => {
  const tray = sprites.trayRects();
  const white = sprites.COLORS.eye;
  const black = sprites.COLORS.pupil;

  const whites = tray.filter(r => r[4] === white && r[2] === 3 && r[3] === 3);
  assert.equal(whites.length, 4, 'two eyes, two white squares each (on top + beside)');
  const pupils = tray.filter(r => r[4] === black && r[2] === 3 && r[3] === 3);
  assert.equal(pupils.length, 2, 'two black pupils');

  for (const p of pupils) {
    assert.ok(whites.some(w => w[0] === p[0] && w[1] === p[1] - 3), 'white square on top of the pupil');
    assert.ok(whites.some(w => w[1] === p[1] && Math.abs(w[0] - p[0]) === 3), 'white square beside the pupil');
    // pupils lean inward, like the sitting wolf looking at you
    assert.ok(p[0] > 8 && p[0] < 24, 'pupils sit toward the middle of the face');
  }

  // the tray still shows the muzzle, nose, and collar
  assert.ok(tray.some(r => r[4] === sprites.COLORS.light && r[2] === 7 && r[3] === 6), 'tray muzzle');
  assert.ok(tray.some(r => r[4] === sprites.COLORS.nose && r[2] === 5 && r[3] === 3), 'tray nose');
  assert.ok(tray.some(r => r[4] === sprites.COLORS.collar && r[3] === 3), 'tray collar');
});

test('bone treat is a knobby little bone', () => {
  const bone = sprites.boneRects();
  assert.ok(bone.length >= 3, 'bone is built from a few blocks');

  const colors = new Set(bone.map(r => r[4]));
  assert.deepEqual(
    [...colors].sort(),
    [sprites.COLORS.bone, sprites.COLORS.boneD].sort(),
    'bone only uses its two bone colors'
  );
  for (const r of bone) {
    assert.ok(
      r[0] >= 0 && r[1] >= 0 && r[0] + r[2] <= sprites.BONE_W && r[1] + r[3] <= sprites.BONE_H,
      'every block stays inside the bone box'
    );
  }

  // shape: knobs on top, solid shaft below — that is what reads as a bone
  const px = renderedPixels(bone, sprites.BONE_W, sprites.BONE_H);
  assert.equal(rowPixels(px, sprites.BONE_W, 0), 4, 'top row holds two 2-wide knobs');
  assert.equal(rowPixels(px, sprites.BONE_W, 1), 4, 'knob row below is the same width');
  assert.equal(rowPixels(px, sprites.BONE_W, 2), sprites.BONE_W, 'shaft row is solid');
});
