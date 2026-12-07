/* wolf-pet/renderer.js — the wolf: wandering AI, drawing, interaction */
(() => {
'use strict';
const bridge = window.wolf;
const { ipc } = bridge;
const canvas = document.getElementById('wolf');
const ctx = canvas.getContext('2d');
const hintEl = document.getElementById('hint');
const S = window.WolfSprites;

/* ---------- persisted settings ---------- */
const SAVE_KEY = 'wolfPet.v1';
const SCALE_KEY = 'wolfPet.scale';

const state = { sound: true, follow: false, sit: false, fullness: 0, x: 0, y: 0, hintsSeen: false };
try { Object.assign(state, JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch (e) {}
state.fullness = Math.max(0, Math.min(1, state.fullness || 0));
// grid pixels are drawn small so fine detail stays crisp on screen
  let scale = 3;

function persist() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    localStorage.setItem(SCALE_KEY, String(scale));
  } catch (e) {}
  ipc.send('state', { sound: state.sound, follow: state.follow, sit: state.sit, fullness: state.fullness });
}

/* ---------- sounds (tiny procedural WebAudio, no files needed) ---------- */
const Sound = {
  ctx: null,
  ensure() {
    if (!state.sound || this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
    } catch (e) { /* audio is optional */ }
  },
  close() {
    try { if (this.ctx) this.ctx.close(); } catch (e) {}
    this.ctx = null;
  },
  blip(f0, f1, dur, type, vol) {
    this.ensure();
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = type || 'triangle';
      o.frequency.setValueAtTime(f0, t);
      if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol || 0.12, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(this.ctx.destination);
      o.start(t); o.stop(t + dur + 0.03);
    } catch (e) {}
  },
  noise(dur, freq, q, vol) {
    this.ensure();
    if (!this.ctx) return;
    try {
      const c = this.ctx, t = c.currentTime;
      const len = Math.ceil(c.sampleRate * dur);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource(); src.buffer = buf;
      const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q; f.frequency.value = freq;
      const g = c.createGain(); g.gain.value = vol;
      src.connect(f); f.connect(g); g.connect(c.destination);
      src.start(t);
    } catch (e) {}
  },
  pop() { this.blip(540, 880, 0.09, 'triangle', 0.10); },
  pant() { this.noise(0.12, 850, 1.4, 0.10); setTimeout(() => this.noise(0.10, 700, 1.2, 0.07), 130); },
  crunch() { this.noise(0.06, 1400, 2, 0.09); setTimeout(() => this.noise(0.05, 1000, 2, 0.06), 55); },
  thud() { this.noise(0.09, 180, 1.2, 0.10); },
  howl() {
    this.ensure();
    if (!this.ctx) return;
    try {
      const c = this.ctx, t0 = c.currentTime, dur = 1.4;
      const o = c.createOscillator(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(330, t0);
      o.frequency.exponentialRampToValueAtTime(660, t0 + 0.45);
      o.frequency.setValueAtTime(660, t0 + 1.05);
      o.frequency.exponentialRampToValueAtTime(340, t0 + dur);
      lfo.frequency.value = 5.5; lg.gain.value = 14;
      lfo.connect(lg); lg.connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.10, t0 + 0.25);
      g.gain.setValueAtTime(0.10, t0 + 1.0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(c.destination);
      o.start(t0); lfo.start(t0); o.stop(t0 + dur + 0.05); lfo.stop(t0 + dur + 0.05);
    } catch (e) {}
  },
};

/* ---------- sprite caches (offscreen canvas + pixel hit-mask) ---------- */
const caches = new Map();
function getCache(pose, frame, flip, tail) {
  const key = pose + '|' + frame + '|' + (flip ? 1 : 0) + '|' + tail;
  const cached = caches.get(key);
  if (cached) return cached;
  const rects = pose === 'sit' ? S.sitRects(tail) : S.standRects(frame, tail);
  const gw = pose === 'sit' ? S.SIT_W : S.STAND_W;
  const gh = pose === 'sit' ? S.SIT_H : S.STAND_H;
  // how many empty grid rows sit below the paws (used for the ground shadow)
  let maxY = 0;
  for (const r of rects) {
    const bottom = r[1] + r[3];
    if (bottom > maxY) maxY = bottom;
  }
  const bottomMargin = Math.max(0, gh - maxY);
  const cvs = document.createElement('canvas');
  cvs.width = gw * scale; cvs.height = gh * scale;
  const g2 = cvs.getContext('2d');
  g2.imageSmoothingEnabled = false;
  S.drawRects(g2, rects, scale, 0, 0, flip, gw);
  // build a 1-bit mask so only real wolf pixels steal clicks from the app below
  const mask = new Uint8Array(gw * gh);
  try {
    const img = g2.getImageData(0, 0, cvs.width, cvs.height).data;
    for (let y = 0; y < gh; y++) {
      for (let x = 0; x < gw; x++) {
        let on = 0;
        for (let sy = 0; sy < scale && !on; sy++) {
          for (let sx = 0; sx < scale && !on; sx++) {
            if (img[((y * scale + sy) * cvs.width + x * scale + sx) * 4 + 3] > 127) on = 1;
          }
        }
        mask[y * gw + x] = on;
      }
    }
  } catch (e) { /* mask best-effort */ }
  const entry = { canvas: cvs, mask, gw, gh, bottomMargin, w: cvs.width, h: cvs.height };
  caches.set(key, entry);
  return entry;
}
function clearCaches() { caches.clear(); }

/* ---------- layout ---------- */
let W = 0, H = 0, DPR = 1;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.imageSmoothingEnabled = false;
  clampWolf();
  // a bone that was mid-air or lying around may be stranded by the new bounds
  keepBoneReachable();
}
window.addEventListener('resize', resize);

/* ---------- wolf state ---------- */
const SPEED = 85; // px per second
const wolf = { x: 0, y: 0, face: 1, pose: state.sit ? 'sit' : 'stand', frame: 0, walkAcc: 0, tailT: 0, lookX: 0, lookY: 0 };
let targetX = 0, targetY = 0, idleT = 0.6, walking = false, idleForT = 0;
let happyT = 0, blinkT = 0, nextBlink = 2.5, sitForT = 0, zAcc = 0;
let nextHowl = 60 + Math.random() * 120;
const hearts = [];
const zees = [];

/* ---------- feeding: the bone ---------- */
const FULL_PER_BONE = 0.35;    // one bone fills about a third of his belly
const FULL_DECAY_SECS = 1800;  // empties again after ~30 minutes
let bone = null;               // { x, y, groundY, vy, phase, eatT, munches, chomp }
const crumbs = [];

function feedBone() {
  if (state.fullness >= 1) {
    bubble("I'm too full 😴");
    Sound.pant();
    return;
  }
  if (bone) {
    bubble('One bone at a time 🦴');
    return;
  }
  clampWolf(); // never drop a treat for a wolf that is out of reach

  // drop beside the wolf, but always inside the band where he can stand,
  // so the bone can never end up somewhere he cannot walk to
  const band = wolfBand();
  let dropX = wolf.x + (wolf.face > 0 ? 36 : -36);
  dropX = Math.max(24, Math.min(W - 24, dropX));
  dropX = Math.max(band.min, Math.min(band.max, dropX));
  const groundY = Math.min(wolf.y + 46, H - 26);
  bone = { x: dropX, y: -30, groundY, vy: 0, phase: 'fall', eatT: 0, munches: 0, chomp: 0 };
  bubble('🦴!');
  Sound.pop();
}

function spawnCrumbs() {
  for (let i = 0; i < 4; i++) {
    crumbs.push({
      x: bone.x + (Math.random() - 0.5) * 30,
      y: bone.y - 8 - Math.random() * 8,
      vx: (Math.random() - 0.5) * 110,
      vy: -70 - Math.random() * 80,
      life: 1,
    });
  }
}

function finishEating() {
  state.fullness = Math.min(1, state.fullness + FULL_PER_BONE);
  // no speech bubble here — the bone emoji drop is the only text he shows
  for (let i = 0; i < 4; i++) {
    hearts.push({
      x: wolf.x + (Math.random() - 0.5) * 60,
      y: wolf.y - 24,
      vy: -46 - Math.random() * 40,
      life: 1,
      sway: Math.random() * 6.28,
    });
  }
  happyT = Math.max(happyT, 0.8);
  Sound.pop();
  bone = null;
  persist();
}

const mouse = { x: -9999, y: -9999, inside: false };
let captured = false, dragging = false, dragOffX = 0, dragOffY = 0, lastClickAt = 0;

function clampWolf() {
  const c = lastCache;
  const hw = c ? c.w / 2 : 30;
  const hh = c ? c.h / 2 : 40;
  wolf.x = Math.max(hw + 6, Math.min(W - hw - 6, wolf.x));
  wolf.y = Math.max(hh + 6, Math.min(H - hh - 6, wolf.y));
}
/* the band where the wolf himself can stand — treat drop points are kept
   inside it so he can always walk to a bone without leaving the screen */
function wolfBand() {
  const c = lastCache;
  const hw = c ? c.w / 2 : 30;
  const hh = c ? c.h / 2 : 40;
  const min = hw + 10, ymin = hh + 10;
  return {
    min, max: Math.max(min + 1, W - hw - 10),
    ymin, ymax: Math.max(ymin + 1, H - hh - 10),
  };
}
function keepBoneReachable() {
  if (!bone) return;
  const band = wolfBand();
  bone.x = Math.max(band.min, Math.min(band.max, bone.x));
  bone.groundY = Math.min(bone.groundY, H - 26);
}

/* ---------- hint bubble ---------- */
const TIPS = '🐺 Pet me · drag me · double-click to sit · right-click for menu · feed a bone 🦴';
let hintTimer = 0;
function showTips(long) {
  hintEl.textContent = TIPS;
  hintEl.classList.remove('hidden');
  clearTimeout(hintTimer);
  hintTimer = setTimeout(hideHint, long ? 16000 : 3200);
}
function hideHint() { hintEl.classList.add('hidden'); }
function bubble(text, dur) {
  hintEl.textContent = text;
  hintEl.classList.remove('hidden');
  clearTimeout(hintTimer);
  hintTimer = setTimeout(hideHint, (dur || 2.6) * 1000);
}

/* ---------- interactions ---------- */
function pet() {
  if (wolf.pose === 'sit') {
    wolf.pose = 'stand';
    state.sit = false;
  }
  happyT = 1.2;
  const n = 3 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    hearts.push({
      x: wolf.x + (Math.random() - 0.5) * 60,
      y: wolf.y - 24,
      vy: -46 - Math.random() * 40,
      life: 1,
      sway: Math.random() * 6.28,
    });
  }
  Sound.pop();
  if (Math.random() < 0.35) setTimeout(() => Sound.pant(), 180);
  persist();
}
function toggleSit() {
  wolf.pose = wolf.pose === 'sit' ? 'stand' : 'sit';
  state.sit = wolf.pose === 'sit';
  sitForT = state.sit ? Infinity : 0;
  happyT = 0.5;
  Sound.pop();
  persist();
}
function toggleSound() {
  state.sound = !state.sound;
  if (!state.sound) Sound.close();
  persist();
}

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  ipc.send('show-menu', { x: e.screenX, y: e.screenY });
});
canvas.addEventListener('pointerdown', (e) => {
  if (e.button === 2) return;
  Sound.ensure();
  if (!hitTest()) return;
  captured = true;
  try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
  dragOffX = e.clientX - wolf.x;
  dragOffY = e.clientY - wolf.y;
  hideHint();
});
canvas.addEventListener('pointermove', (e) => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  mouse.inside = true;
  if (captured) {
    const dx = e.clientX - (wolf.x + dragOffX);
    const dy = e.clientY - (wolf.y + dragOffY);
    if (!dragging && Math.hypot(dx, dy) > 6) dragging = true;
    if (dragging) {
      wolf.x = e.clientX - dragOffX;
      wolf.y = e.clientY - dragOffY;
      if (Math.abs(dx) > 1) wolf.face = dx > 0 ? 1 : -1;
      clampWolf();
    }
  }
});
canvas.addEventListener('pointerup', () => {
  if (!captured) return;
  captured = false;
  if (dragging) {
    dragging = false;
    Sound.pant();
  } else {
    const now = performance.now();
    if (now - lastClickAt < 350) {
      lastClickAt = 0;
      toggleSit();
    } else {
      lastClickAt = now;
      pet();
    }
  }
});
canvas.addEventListener('pointercancel', () => {
  captured = false;
  dragging = false;
});
canvas.addEventListener('pointerleave', () => {
  if (!captured) mouse.inside = false;
});

/* ---------- commands from the menu / tray ---------- */
ipc.on('cmd', (c) => {
  if (!c) return;
  switch (c.kind) {
    case 'sit': toggleSit(); break;
    case 'follow': state.follow = !state.follow; persist(); break;
    case 'sound':
      state.sound = !state.sound;
      if (!state.sound) Sound.close();
      persist();
      break;
    case 'howl': Sound.howl(); break;
    case 'feed': feedBone(); break;
    case 'tips': showTips(); break;
    case 'toast': bubble(c.text || '…'); break;
    case 'zoom':
      scale = Math.max(2, Math.min(6, scale + (c.dir || 1)));
      clearCaches();
      clampWolf();
      persist();
      break;
  }
});

/* ---------- click-through ---------- */
let passthrough = true;
function setPassthrough(ignore) {
  if (ignore === passthrough) return;
  passthrough = ignore;
  ipc.send('passthrough', ignore);
}

let lastCache = null;
let lastX = 0, lastY = 0;
function hitTest() {
  const c = lastCache;
  if (!c || !mouse.inside) return false;
  const gx = Math.floor((mouse.x - lastX) / scale);
  const gy = Math.floor((mouse.y - lastY) / scale);
  if (gx < 0 || gy < 0 || gx >= c.gw || gy >= c.gh) return false;
  return c.mask[gy * c.gw + gx] === 1;
}

/* ---------- AI ---------- */
function update(dt) {
  happyT = Math.max(0, happyT - dt);
  wolf.tailT += dt;
  nextBlink -= dt;
  if (nextBlink <= 0) {
    blinkT = 0.14;
    nextBlink = 2.5 + Math.random() * 4;
  }
  blinkT = Math.max(0, blinkT - dt);
  nextHowl -= dt;
  if (nextHowl <= 0) {
    nextHowl = 90 + Math.random() * 120;
    if (state.sound && !dragging) Sound.howl();
  }

  // hunger slowly comes back, so he'll want another bone later
  state.fullness = Math.max(0, state.fullness - dt / FULL_DECAY_SECS);

  // bone physics
  if (bone) {
    if (bone.phase === 'fall') {
      bone.vy += 900 * dt;
      bone.y += bone.vy * dt;
      if (bone.y >= bone.groundY) {
        bone.y = bone.groundY;
        bone.phase = 'idle';
        Sound.thud();
      }
    } else {
      bone.chomp = Math.max(0, bone.chomp - dt * 4);
    }
  }
  // crumb particles
  for (let i = crumbs.length - 1; i >= 0; i--) {
    const c = crumbs[i];
    c.vy += 240 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.life -= dt * 1.4;
    if (c.life <= 0) crumbs.splice(i, 1);
  }

  const followActive = state.follow && mouse.inside;

  if (dragging) {
    walking = false;
    idleForT = 0;
  } else if (bone && (bone.phase === 'idle' || bone.phase === 'eating')) {
    // food comes first: stand up and trot over to the bone
    if (wolf.pose === 'sit') {
      wolf.pose = 'stand';
      state.sit = false;
      sitForT = 0;
    }
    walking = false;
    if (bone.phase === 'idle') {
      idleForT = 0;
      keepBoneReachable();
      const dx = bone.x - wolf.x;
      // line up with the bone's height while trotting over, so the eat pose sits right
      const dy = (bone.groundY - 26) - wolf.y;
      const band = wolfBand();
      if (Math.abs(dy) > 6) {
        const stepY = Math.min(SPEED * 0.8 * dt, Math.abs(dy));
        wolf.y = Math.max(band.ymin, Math.min(band.ymax, wolf.y + Math.sign(dy) * stepY));
      }
      if (Math.abs(dx) > 16) {
        const step = SPEED * 1.25 * dt;
        wolf.x = Math.max(band.min, Math.min(band.max, wolf.x + Math.sign(dx) * Math.min(step, Math.abs(dx))));
        wolf.face = dx > 0 ? 1 : -1;
        walking = true;
      } else {
        bone.phase = 'eating';
        bone.eatT = 0;
        bone.munches = 0;
      }
    } else {
      // munch munch munch
      wolf.face = bone.x >= wolf.x ? 1 : -1;
      idleForT += dt;
      bone.eatT += dt;
      if (bone.eatT >= (bone.munches + 1) * 0.6) {
        bone.munches++;
        bone.chomp = 1;
        Sound.crunch();
        spawnCrumbs();
        if (bone.munches === 2) {
          hearts.push({ x: bone.x, y: bone.y - 14, vy: -50, life: 1, sway: 0 });
        }
      }
      if (bone.eatT >= 2.1) finishEating();
    }
  } else if (wolf.pose === 'sit' && !followActive) {
    walking = false;
    idleForT += dt;
    sitForT -= dt;
    if (sitForT <= 0) {
      wolf.pose = 'stand';
      state.sit = false;
      persist();
    }
  } else {
    if (followActive) {
      const dx = mouse.x - wolf.x;
      const dy = mouse.y - wolf.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 90) {
        const step = SPEED * 1.15 * dt;
        wolf.x += (dx / dist) * step;
        wolf.y += (dy / dist) * step;
        wolf.face = dx > 0 ? 1 : -1;
        walking = true;
        idleForT = 0;
      } else {
        walking = false;
        idleForT += dt;
      }
    } else if (walking) {
      const dx = targetX - wolf.x;
      const dy = targetY - wolf.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 4) {
        walking = false;
        idleT = 0.7 + Math.random() * 2.5;
      } else {
        const step = SPEED * dt;
        wolf.x += (dx / dist) * step;
        wolf.y += (dy / dist) * step;
        wolf.face = dx > 0 ? 1 : -1;
      }
      idleForT = 0;
    } else {
      idleForT += dt;
      idleT -= dt;
      if (idleT <= 0) {
        const r = Math.random();
        if (r < 0.6) {
          targetX = 60 + Math.random() * Math.max(80, W - 120);
          targetY = H * 0.2 + Math.random() * Math.max(40, H * 0.72);
          walking = true;
          idleForT = 0;
        } else if (r < 0.78) {
          wolf.pose = 'sit';
          state.sit = true;
          sitForT = 4 + Math.random() * 5;
          persist();
        } else {
          idleT = 1.5 + Math.random() * 2;
        }
      }
    }
  }
  clampWolf();

  // walk cycle
  if (walking && wolf.pose === 'stand' && !dragging) {
    wolf.walkAcc += dt * 7;
    wolf.frame = Math.floor(wolf.walkAcc) % 4;
  } else {
    wolf.frame = 0;
  }

  // pupils follow the cursor
  const ldx = mouse.inside ? mouse.x - wolf.x : 0;
  const ldy = mouse.inside ? mouse.y - wolf.y : 0;
  wolf.lookX = Math.abs(ldx) < 800 ? Math.sign(ldx) : 0;
  wolf.lookY = Math.abs(ldy) < 800 ? Math.sign(ldy) : 0;

  // sleepy Z's
  if (wolf.pose === 'sit' && idleForT > 6) {
    zAcc += dt;
    if (zAcc > 2.2) {
      zAcc = 0;
      zees.push({ x: wolf.x + 16, y: wolf.y - 30, vy: -14, life: 1 });
    }
  }

  // effects
  for (let i = hearts.length - 1; i >= 0; i--) {
    const h = hearts[i];
    h.y += h.vy * dt;
    h.vy += 30 * dt;
    h.life -= dt * 1.1;
    h.sway += dt * 3;
    if (h.life <= 0) hearts.splice(i, 1);
  }
  for (let i = zees.length - 1; i >= 0; i--) {
    const z = zees[i];
    z.y += z.vy * dt;
    z.life -= dt * 0.8;
    if (z.life <= 0) zees.splice(i, 1);
  }
}

/* ---------- draw ---------- */
function render() {
  const excited = happyT > 0 || (state.follow && mouse.inside && !walking && !dragging);
  // tame wolves carry their tail LOW (wild wolves hold it level),
  // so the resting wag is a lazy down/level, and it lifts when excited
  const tailV = excited
    ? (wolf.tailT % 0.28 < 0.14 ? 'up' : 'mid')
    : (wolf.tailT % 0.9 < 0.45 ? 'dn' : 'mid');
  const pose = wolf.pose;
  const frame = (pose === 'stand' && walking && !dragging) ? wolf.frame : (dragging ? 1 : 0);
  const flip = wolf.face < 0;
  const cache = getCache(pose, frame, flip, tailV);
  lastCache = cache;

  let yOff = 0;
  if (happyT > 0) yOff -= Math.sin(Math.PI * (1 - happyT / 1.2)) * 5 * (happyT / 1.2);
  if (dragging) yOff += 2;
  const x0 = wolf.x - cache.w / 2;
  const y0 = wolf.y - cache.h / 2 + yOff;
  lastX = x0;
  lastY = y0;

  ctx.clearRect(0, 0, W, H);

  // soft ground shadow sits right under the paws
  const feetY = y0 + (cache.gh - cache.bottomMargin) * scale;
  ctx.globalAlpha = dragging ? 0.10 : 0.14;
  ctx.fillStyle = '#000000';
  const shW = Math.min(cache.w * 0.5, 12 * scale);
  ctx.fillRect(Math.round(x0 + cache.w / 2 - shW / 2), Math.round(feetY - 2 * scale), shW, 2 * scale);
  ctx.globalAlpha = 1;

  // wolf body
  ctx.drawImage(cache.canvas, Math.round(x0), Math.round(y0));

  // eyes (chunky three-square pixels; blink = fur lid over the eye box)
  const flipW = pose === 'sit' ? S.SIT_W : S.STAND_W;
  S.drawRects(ctx, S.eyeRects(pose, { blink: blinkT > 0 }), scale, x0, y0, flip, flipW);

  // bone treat (drops in, bobs on the ground, shrinks with each munch)
  if (bone) {
    const bob = bone.phase === 'fall' ? 0 : Math.sin(wolf.tailT * 3.2) * 1.5;
    const shrink = Math.round((1 - 0.45 * bone.chomp) * 2) / 2; // half steps keep pixels crisp
    const cs = scale * shrink;
    const bx = Math.round(bone.x - (S.BONE_W * cs) / 2);
    const by = Math.round(bone.y - (S.BONE_H * cs) / 2 + bob);
    if (bone.phase !== 'fall') {
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = '#000000';
      ctx.fillRect(Math.round(bx + S.BONE_W * scale * 0.2), Math.round(bone.y + 12), S.BONE_W * scale * 0.6, 2);
      ctx.globalAlpha = 1;
    }
    S.drawRects(ctx, S.boneRects(), cs, bx, by, false, S.BONE_W);
  }
  // crumb particles while he eats
  for (const c of crumbs) {
    ctx.globalAlpha = Math.max(0, Math.min(1, c.life));
    ctx.fillStyle = S.COLORS.bone;
    ctx.fillRect(Math.round(c.x), Math.round(c.y), 2, 2);
    ctx.globalAlpha = 1;
  }

  // hearts and Z's
  for (const h of hearts) {
    ctx.globalAlpha = Math.max(0, Math.min(1, h.life));
    S.drawRects(ctx, S.effectRects('heart'), scale * 0.8, h.x + Math.sin(h.sway) * 3, h.y, false, 7);
    ctx.globalAlpha = 1;
  }
  for (const z of zees) {
    ctx.globalAlpha = Math.max(0, Math.min(1, z.life));
    S.drawRects(ctx, S.effectRects('zed'), scale, z.x, z.y, false, 5);
    ctx.globalAlpha = 1;
  }

  // position the hint bubble above (or below) the wolf
  if (!hintEl.classList.contains('hidden')) {
    hintEl.style.left = wolf.x + 'px';
    const top = y0 - 14;
    if (top < 60) {
      hintEl.style.top = (y0 + cache.h + 10) + 'px';
      hintEl.classList.add('below');
    } else {
      hintEl.style.top = top + 'px';
      hintEl.classList.remove('below');
    }
  }

  // only the wolf's pixels take clicks; everything else belongs to the app below
  setPassthrough(!(hitTest() || dragging));
  canvas.classList.toggle('dragging', dragging);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}

/* ---------- boot ---------- */
resize();
wolf.x = state.x || W * 0.5;
wolf.y = state.y || H * 0.8;
targetX = wolf.x;
targetY = wolf.y;
clampWolf();
if (!state.hintsSeen) {
  state.hintsSeen = true;
  showTips(true);
  persist();
}
requestAnimationFrame(frame);
setInterval(() => {
  state.x = wolf.x;
  state.y = wolf.y;
  persist();
}, 4000);
ipc.send('state', { sound: state.sound, follow: state.follow, sit: state.sit, fullness: state.fullness });
ipc.send('ready');

// exposed for debugging and for the phone build's on-screen controls
window.__wolf = {
  wolf, state, scale: () => scale, bone: () => bone,
  feed: feedBone, sit: toggleSit, sound: toggleSound, tips: showTips,
};
})();