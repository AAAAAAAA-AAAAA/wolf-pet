/* ============================================================
   wolf-pet/sprites.js
   Pixel-art sprite data for the desktop wolf.

   HIGH-RESOLUTION match of the MINECRAFT tamed wolf:
   blocky body, protruding snout, thin straight legs, straight
   lowered tail, red collar band, light-gray MC fur palette.
   Rendered at 2 finer grid pixels per 1/2 unit so shapes stay
   crisp but far more detailed. Everything is data + a tiny
   rasterizer, shared by renderer and tray icon.
   ============================================================ */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.WolfSprites = api;
})(typeof self !== 'undefined' ? self : globalThis, function () {
  /* ---------- palette (Minecraft wolf colors) ---------- */
  const C = {
    fur:     '#c6c6c6',  // main fur: Minecraft wolf light gray
    furD:    '#9c9c9c',  // shaded fur (far legs, mouth)
    furDD:   '#7e7e7e',  // tail tip
    light:   '#ececec',  // muzzle / belly / paws
    nose:    '#232323',  // black nose
    eye:     '#ffffff',
    pupil:   '#3a3a3a',
    ear:     '#b5b5b5',  // inner ear
    collar:  '#cb2b2b',  // tamed wolf red collar
    collarD: '#93211f',  // collar shadow
    heart:   '#d9484a',
    z:       '#9a927f',
    bone:    '#f0e7d2',  // bone treat
    boneD:   '#cdbf9c',  // bone underside shading
  };
  const P = { F: C.fur, D: C.furD, E: C.furDD, L: C.light, N: C.nose, R: C.ear, C: C.collar, S: C.collarD };
  const EXTRA_COLORS = { H: C.heart, Z: C.z, b: C.bone, d: C.boneD, W: C.eye };

  /* ---------- finer grid: 48x40 (twice the old resolution) ---------- */
  const STAND_W = 48;
  const STAND_H = 40;
  const SIT_W = 40;
  const SIT_H = 44;

  /* eye anchors (top-left of each eye box), facing right.
     Stand: pulled toward the snout, sitting a touch high on the skull.
     Sit: lowered so the eyes meet the middle of the head. */
  const STAND_EYES = [[36, 13]];
  const SIT_EYES = [[12, 6], [23, 6]];  // right eye pulled in so the big eye stays on the head
  const EYE_CELL = 3;                  // standing eye squares: 3x3 grid units
  const SIT_EYE_CELL = 3;              // sitting eye squares: a touch chunkier

  /* ============================================================
     STANDING WOLF — side view, facing right
     ============================================================ */
  const BODY = [
    /* -- torso & rump -- */
    [10, 14, 18, 8, 'F'],   // main torso
    [11, 12, 15, 3, 'F'],   // back line
    [12, 20, 15, 2, 'L'],   // belly
    [9, 15, 2, 7, 'D'],     // rear flank shade
    [10, 22, 18, 2, 'D'],   // belly bottom shade
    /* -- neck & collar -- */
    [27, 14, 6, 8, 'F'],    // neck
    [25, 18, 9, 3, 'C'],    // collar band (tamed!)
    [25, 20, 9, 2, 'S'],    // collar shadow
    /* -- head -- */
    [31, 10, 13, 12, 'F'],  // skull
    [32, 12, 11, 8, 'D'],   // cheek shade
    [31, 11, 1, 10, 'D'],   // nape shade
    [34, 8, 3, 3, 'F'], [35, 9, 1, 1, 'R'],  // back ear
    [39, 8, 3, 3, 'F'], [40, 9, 1, 1, 'R'],  // front ear
    [43, 17, 5, 4, 'L'],    // snout protruding
    [46, 17, 2, 3, 'N'],    // nose (sits on the snout, no boss sticking up)
    [43, 21, 5, 1, 'D'],    // mouth line
  ];

  /* walk frames — Minecraft choppy gait */
  const F_PASS = {
    dy: -2,
    far:  [[8, 26, 3, 5, 'D'], [8, 31, 4, 3, 'D'], [25, 26, 3, 5, 'D'], [25, 31, 4, 3, 'D']],
    near: [[13, 26, 3, 5, 'F'], [12, 31, 5, 3, 'L'], [27, 26, 3, 5, 'F'], [26, 31, 5, 3, 'L']],
  };
  const FRAMES = [
    { dy: 0,
      far:  [[8, 24, 3, 9, 'D'], [8, 32, 4, 4, 'D'], [25, 24, 3, 9, 'D'], [25, 32, 4, 4, 'D']],
      near: [[13, 24, 3, 9, 'F'], [12, 32, 5, 4, 'L'], [27, 24, 3, 9, 'F'], [26, 32, 5, 4, 'L']] },
    F_PASS,
    { dy: 0,
      far:  [[13, 24, 3, 9, 'D'], [13, 32, 4, 4, 'D'], [25, 24, 3, 9, 'D'], [25, 32, 4, 4, 'D']],
      near: [[16, 24, 3, 9, 'F'], [15, 32, 5, 4, 'L'], [21, 24, 3, 9, 'F'], [20, 32, 5, 4, 'L']] },
    F_PASS,
  ];

  /* tail — tame wolves carry it LOW */
  const TAIL = {
    up:  [[2, 16, 8, 3, 'F'], [2, 16, 2, 3, 'E']],
    mid: [[2, 18, 8, 3, 'F'], [2, 18, 2, 3, 'E']],
    dn:  [[2, 20, 8, 3, 'F'], [2, 20, 2, 3, 'E']],
  };

  /* ============================================================
     SITTING WOLF — front view (like in-game)
     ============================================================ */
  const SIT_TAIL = {
    up: [[32, 20, 4, 12, 'F'], [32, 20, 2, 4, 'E']],
    dn: [[32, 26, 4, 12, 'F'], [32, 34, 2, 4, 'E']],
  };
  const SIT_BODY = [
    /* folded haunches */
    [4, 24, 11, 14, 'F'],
    [4, 28, 11, 3, 'D'],
    [4, 34, 11, 4, 'L'],
    [26, 24, 11, 14, 'F'],
    [26, 28, 11, 3, 'D'],
    [26, 34, 11, 4, 'L'],
    /* chest */
    [11, 14, 18, 22, 'F'],
    [13, 26, 14, 2, 'L'],
    /* front legs — straight, tucked a little closer to the body */
    [16, 24, 3, 12, 'F'], [15, 35, 5, 4, 'L'],
    [21, 24, 3, 12, 'F'], [20, 35, 5, 4, 'L'],
    /* collar */
    [12, 16, 16, 3, 'C'], [12, 19, 16, 2, 'S'],
    /* head */
    [11, 2, 18, 14, 'F'],
    [13, 5, 14, 8, 'D'],
    [9, 1, 4, 4, 'F'], [10, 2, 1, 1, 'R'],
    [27, 1, 4, 4, 'F'], [29, 2, 1, 1, 'R'],
    [17, 12, 7, 6, 'L'],
    [19, 13, 3, 2, 'N'],
  ];

  /* ---------- small effects ---------- */
  const HEART = [
    [1, 0, 2, 1, 'H'], [4, 0, 2, 1, 'H'],
    [0, 1, 7, 2, 'H'],
    [1, 3, 5, 1, 'H'],
    [2, 4, 3, 1, 'H'],
    [3, 5, 1, 1, 'H'],
  ];
  const ZED = [
    [0, 0, 4, 1, 'Z'], [3, 1, 1, 1, 'Z'], [2, 2, 1, 1, 'Z'], [1, 3, 1, 1, 'Z'], [0, 4, 4, 1, 'Z'],
  ];
  /* ---------- bone treat (8x4) ---------- */
  const BONE_W = 8, BONE_H = 4;
  const BONE = [
    [0, 0, 2, 2, 'b'], [6, 0, 2, 2, 'b'],  // end knobs
    [0, 2, 8, 2, 'b'],                     // shaft
    [0, 3, 8, 1, 'd'],                     // shaded underside
  ];

  /* ---------- tray icon (34x34 wolf head, 1 grid unit = 2px) ---------- */
  /* tray icon — the same face he makes when sitting: three-square eyes
     (white on top, white beside, black pupil), muzzle, nose, collar */
  const TRAY = [
    [6, 6, 22, 18, 'F'],
    [4, 2, 6, 6, 'F'], [6, 4, 2, 2, 'R'],
    [24, 2, 6, 6, 'F'], [27, 4, 2, 2, 'R'],
    [11, 10, 3, 3, 'W'], [8, 13, 3, 3, 'W'], [11, 13, 3, 3, 'N'],
    [20, 10, 3, 3, 'W'], [23, 13, 3, 3, 'W'], [20, 13, 3, 3, 'N'],
    [13, 16, 7, 6, 'L'],
    [14, 17, 5, 3, 'N'],
    [6, 24, 22, 3, 'C'], [6, 27, 22, 2, 'S'],
  ];

  /* ---------- helpers ---------- */
  function colorOf(letter) {
    if (P[letter]) return P[letter];
    if (EXTRA_COLORS[letter]) return EXTRA_COLORS[letter];
    return letter;
  }
  function shift(r, dy) {
    return [r[0], r[1] + dy, r[2], r[3], r[4]];
  }
  function standRects(frame, tail) {
    const f = FRAMES[frame | 0] || FRAMES[0];
    const t = TAIL[tail] || TAIL.up;
    const out = [];
    t.forEach(r => out.push(shift(r, f.dy)));
    f.far.forEach(r => out.push(shift(r, f.dy)));
    BODY.forEach(r => out.push(shift(r, f.dy)));
    f.near.forEach(r => out.push(shift(r, f.dy)));
    return out.map(r => [r[0], r[1], r[2], r[3], colorOf(r[4])]);
  }
  function sitRects(tail) {
    const t = SIT_TAIL[tail] || SIT_TAIL.up;
    return t.concat(SIT_BODY).map(r => [r[0], r[1], r[2], r[3], colorOf(r[4])]);
  }
  function boneRects() {
    return BONE.map(r => [r[0], r[1], r[2], r[3], colorOf(r[4])]);
  }
  /* three-square eye, much chunkier than before:
       [W]        white square on top (the eyebrow)
     [W][B]       white square beside the black pupil
     The fourth cell stays fur so the eye reads as exactly three squares. */
  function eyeRects(pose, look) {
    const blink = !!(look && look.blink);
    const anchors = pose === 'sit' ? SIT_EYES : STAND_EYES;
    const cell = pose === 'sit' ? SIT_EYE_CELL : EYE_CELL;
    const out = [];
    for (let i = 0; i < anchors.length; i++) {
      const x = anchors[i][0], y = anchors[i][1];
      if (blink) {
        out.push([x, y, cell * 2, cell * 2, C.fur]); // closed lid fills the eye box
        continue;
      }
      const mirror = pose === 'sit' && i === 1;  // front view: the right eye mirrors the left
      const px = mirror ? 0 : cell;               // pupil column (bottom-left when mirrored)
      const py = cell;                            // pupil row: a white square always sits on top
      const sideX = mirror ? x + cell : x;        // the white square beside the pupil
      out.push([x + px, y, cell, cell, C.eye]);           // white on top
      out.push([sideX, y + py, cell, cell, C.eye]);       // white beside
      out.push([x + px, y + py, cell, cell, C.pupil]);    // black pupil
    }
    return out;
  }
  function effectRects(kind) {
    return (kind === 'heart' ? HEART : ZED).map(r => [r[0], r[1], r[2], r[3], colorOf(r[4])]);
  }
  function drawRects(ctx, rects, scale, ox, oy, flip, flipW) {
    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      const gx = flip ? flipW - r[0] - r[2] : r[0];
      ctx.fillStyle = r[4];
      ctx.fillRect(ox + gx * scale, oy + r[1] * scale, r[2] * scale, r[3] * scale);
    }
  }
  function rasterize(rects, gw, gh, scale) {
    const w = gw * scale, h = gh * scale;
    const data = new Uint8Array(w * h * 4);
    function hexToRgba(hex) {
      const m = /^#?([0-9a-f]{6})$/i.exec(hex);
      if (!m) return [0, 0, 0, 0];
      const v = parseInt(m[1], 16);
      return [(v >> 16) & 255, (v >> 8) & 255, v & 255, 255];
    }
    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      const [cr, cg, cb, ca] = hexToRgba(r[4]);
      for (let y = r[1] * scale; y < (r[1] + r[3]) * scale; y++) {
        for (let x = r[0] * scale; x < (r[0] + r[2]) * scale; x++) {
          if (x < 0 || y < 0 || x >= w || y >= h) continue;
          const o = (y * w + x) * 4;
          data[o] = cr; data[o + 1] = cg; data[o + 2] = cb; data[o + 3] = ca;
        }
      }
    }
    return { width: w, height: h, data };
  }

  return {
    COLORS: C,
    STAND_W, STAND_H, SIT_W, SIT_H,
    TRAY_W: 34, TRAY_H: 34,
    standRects, sitRects, eyeRects, boneRects, effectRects, drawRects, rasterize,
    BONE_W, BONE_H,
    trayRects: () => TRAY.map(r => [r[0], r[1], r[2], r[3], colorOf(r[4])]),
  };
});