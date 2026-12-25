/* Headless tests for Coconut Climb.
   Loads the game's <script> in a Node vm with DOM/canvas/audio stubs,
   then drives it through the window.CC test hooks.
   Run: node test-headless.js   (exit 0 = all pass) */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const m = html.match(/<script>([\s\S]*)<\/script>/);
if (!m) { console.error('FAIL: no <script> block found'); process.exit(1); }
const SRC = m[1];

/* ---------------- stubs ---------------- */
function makeCtx(canvas) {
  const t = {
    canvas,
    measureText: () => ({ width: 10 }),
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
  };
  return new Proxy(t, {
    get(o, k) { if (k in o) return o[k]; return function () {}; },
    set(o, k, v) { o[k] = v; return true; },
  });
}
function makeEl(id) {
  const el = {
    id, style: {}, textContent: '', innerHTML: '', width: 960, height: 600,
    _cls: new Set(),
    _listeners: {},
    classList: {
      add: c => el._cls.add(c),
      remove: c => el._cls.delete(c),
      toggle: (c, f) => { if (f === undefined) f = !el._cls.has(c); f ? el._cls.add(c) : el._cls.delete(c); },
      contains: c => el._cls.has(c),
    },
    addEventListener: (ev, fn) => { (el._listeners[ev] = el._listeners[ev] || []).push(fn); },
    getContext: () => el._ctx,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 600 }),
    setPointerCapture: () => {},
  };
  el._ctx = makeCtx(el);
  return el;
}
function makeGame(src) {
  const els = {};
  const docListeners = {};
  const sandbox = {
    console, Math, JSON, Float32Array, Uint8Array,
    innerWidth: 960, innerHeight: 600,
    localStorage: { _d: {}, getItem(k) { return this._d[k] ?? null; }, setItem(k, v) { this._d[k] = String(v); }, removeItem(k) { delete this._d[k]; } },
    requestAnimationFrame: () => 0,   /* tests drive CC.step() manually */
    addEventListener: () => {},
    document: {
      hidden: false,
      getElementById: id => (els[id] = els[id] || makeEl(id)),
      addEventListener: (ev, fn) => { (docListeners[ev] = docListeners[ev] || []).push(fn); },
      createElement: () => makeEl('anon'),
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox, { filename: 'game-script.js' });
  return sandbox.CC;
}

/* ---------------- tiny assert kit ---------------- */
let pass = 0, fail = 0;
function ok(cond, name) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ FAIL: ' + name); }
}
function stepN(CC, n, dt) { for (let i = 0; i < n; i++) CC.step(dt || 0.05); }
function stepUntil(CC, fn, cap) {
  let n = 0;
  while (!fn(CC.state()) && n < (cap || 120)) { CC.step(0.05); n++; }
  return CC.state();
}
function firstNut(CC, ti) {
  const s = CC.state();
  const tr = s.trees[ti];
  return tr.nuts.filter(n => n.attached)[0];
}
function chopOnce(CC) {
  CC.setChop(true); CC.step(0.05); CC.setChop(false);
}

/* ---------------- 1. clean boot ---------------- */
console.log('boot:');
let CC = makeGame(SRC);
ok(!!CC, 'CC test hooks exposed');
ok(CC.state().mode === 'menu', 'boots to menu');
CC.start();
let s = CC.state();
ok(s.mode === 'playing', 'start() enters playing');
ok(s.total === 21, 'grove holds 21 coconuts (got ' + s.total + ')');
ok(s.attached === 21, 'all coconuts attached at start');
ok(s.lives === 3, 'three helmets at start');
ok(s.paused === false, 'not paused at start');

/* ---------------- 2. climbing ---------------- */
console.log('climbing:');
CC = makeGame(SRC); CC.start();
CC.debugGround(CC.state().trees[0].x);
CC.setMove(0, -1);
CC.step(0.05);
ok(CC.state().eric.mode === 'trunk', 'pressing up at a trunk starts the climb');
s = stepUntil(CC, st => st.eric.mode === 'crown', 80);
ok(s.eric.mode === 'crown', 'holding up reaches the crown');
CC.setMove(0, 0);

/* ---------------- 3. chopping releases a coconut ---------------- */
console.log('chopping:');
CC = makeGame(SRC); CC.start();
CC.debugClimb(0);
chopOnce(CC);
s = CC.state();
ok(s.attached === 20, 'chop detached a coconut (attached 21 -> ' + s.attached + ')');
ok(s.falling.length === 1, 'the chopped coconut is falling');

/* ---------------- 4. cart catch scores ---------------- */
console.log('catch:');
CC = makeGame(SRC); CC.start();
const nutA = firstNut(CC, 0);
CC.debugSetCart(nutA.x);
CC.debugClimb(0);
chopOnce(CC);
s = stepUntil(CC, st => st.falling.length === 0, 120);
ok(s.banked === 1, 'coconut landed in the cart and banked');
ok(s.score >= 100, 'catch scored at least 100 (got ' + s.score + ')');
ok(s.combo === 1, 'combo started (×' + s.combo + ')');
ok(s.lives === 3, 'no bonk when the cart does the catching');

/* ---------------- 4b. wider cart catch zone ---------------- */
console.log('catch zone:');
CC = makeGame(SRC); CC.start();
const nutA2 = firstNut(CC, 0);
CC.debugSetCart(nutA2.x - 48);           /* drop lands 48px off cart centre — inside the widened ±52 zone */
CC.debugClimb(0);
chopOnce(CC);
s = stepUntil(CC, st => st.falling.length === 0, 120);
ok(s.banked === 1, 'nut 48px off centre is still caught by the widened cart');
CC = makeGame(SRC); CC.start();
const nutA3 = firstNut(CC, 0);
CC.debugSetCart(nutA3.x - 60);           /* 60px off centre — outside the zone */
CC.debugClimb(0);
chopOnce(CC);
s = stepUntil(CC, st => st.falling.length === 0, 120);
ok(s.banked === 0 && s.pickups === 1, 'nut 60px off centre misses the cart and lands as a pickup');

/* ---------------- 5. bonk ---------------- */
console.log('bonk:');
CC = makeGame(SRC); CC.start();
const nutB = firstNut(CC, 0);
CC.debugSetCart(920);                    /* cart parked far away */
CC.debugClimb(0);
chopOnce(CC);
CC.debugGround(nutB.x);                  /* Eric stands right under the drop */
s = stepUntil(CC, st => st.lives < 3, 120);
ok(s.lives === 2, 'falling coconut bonked Eric (helmets 3 -> ' + s.lives + ')');
ok(s.combo === 0, 'bonk reset the combo');

/* ---------------- 6. ground pickup ---------------- */
console.log('pickup:');
CC = makeGame(SRC); CC.start();
const nutC = firstNut(CC, 1);
CC.debugSetCart(920);
CC.debugClimb(1);
chopOnce(CC);
s = stepUntil(CC, st => st.pickups === 1, 120);
ok(s.pickups === 1, 'missed coconut landed as a ground pickup');
ok(s.banked === 0, 'nothing banked yet');
CC.debugGround(nutC.x);
CC.step(0.05);
s = CC.state();
ok(s.banked === 1, 'walking over the pickup banks it');
ok(s.score === 40, 'pickup worth 40 (got ' + s.score + ')');

/* ---------------- 7. ground movement + cart push ---------------- */
console.log('movement:');
CC = makeGame(SRC); CC.start();
CC.debugGround(200);
CC.debugSetCart(300);
CC.setMove(1, 0);
stepN(CC, 24);
CC.setMove(0, 0);
s = CC.state();
ok(s.eric.x > 260, 'Eric walked right (' + s.eric.x.toFixed(0) + ')');
ok(s.cartX > 310, 'Eric pushed the cart along (' + s.cartX.toFixed(0) + ')');

/* ---------------- 8. pause freezes state ---------------- */
console.log('pause:');
CC = makeGame(SRC); CC.start();
CC.debugClimb(0);
chopOnce(CC);
stepN(CC, 3);                            /* coconut mid-fall */
CC.setPaused(true);
const fz = CC.state();
ok(fz.paused === true, 'paused flag set');
ok(fz.falling.length === 1, 'coconut is mid-fall at freeze time');
stepN(CC, 30);
const fz2 = CC.state();
ok(Math.abs(fz2.elapsed - fz.elapsed) < 1e-9, 'timer frozen while paused');
ok(Math.abs(fz2.falling[0].y - fz.falling[0].y) < 1e-9, 'falling coconut frozen while paused');
ok(fz2.attached === fz.attached && fz2.score === fz.score, 'grove and score frozen while paused');
CC.setPaused(false);
stepN(CC, 5);
ok(CC.state().elapsed > fz.elapsed, 'timer runs again after resume');
CC.togglePause();
ok(CC.state().paused === true, 'togglePause pauses');
CC.togglePause();
ok(CC.state().paused === false, 'togglePause resumes');

/* ---------------- 9. negative control A: no chop, no fall ---------------- */
console.log('negative control (idle at crown):');
CC = makeGame(SRC); CC.start();
CC.debugClimb(0);
stepN(CC, 60);                           /* 3 seconds admiring the view */
s = CC.state();
ok(s.attached === 21, 'no coconut releases without a chop');
ok(s.falling.length === 0 && s.banked === 0, 'nothing fell, nothing banked');

/* ---------------- 10. negative control B: mutated bonk switch ---------------- */
console.log('negative control (mutated BONK_ENABLED=false):');
const MUT = SRC.replace('var BONK_ENABLED = true;', 'var BONK_ENABLED = false;');
ok(MUT !== SRC, 'mutation applied to source copy');
CC = makeGame(MUT); CC.start();
const nutD = firstNut(CC, 0);
CC.debugSetCart(920);
CC.debugClimb(0);
chopOnce(CC);
CC.debugGround(nutD.x);
s = stepUntil(CC, st => st.pickups >= 1, 120);
ok(s.lives === 3, 'mutated build: coconut on the head costs no helmet');
ok(s.pickups >= 1, 'mutated build: coconut becomes a pickup instead');

/* ---------------- 11. win — clear the whole grove through real mechanics ---------------- */
console.log('win:');
CC = makeGame(SRC); CC.start();
let guard = 0;
while (CC.state().mode === 'playing' && guard < 40) {
  guard++;
  const st = CC.state();
  let ti = -1, nut = null;
  for (let i = 0; i < st.trees.length; i++) {
    const cand = st.trees[i].nuts.filter(n => n.attached)[0];
    if (cand) { ti = i; nut = cand; break; }
  }
  if (ti < 0) break;
  CC.debugSetCart(nut.x);
  CC.debugClimb(ti);
  chopOnce(CC);
  stepUntil(CC, s2 => s2.falling.length === 0, 120);
}
s = CC.state();
ok(s.mode === 'won', 'grove cleared -> won (mode=' + s.mode + ', rounds=' + guard + ')');
ok(s.banked === s.total, 'every coconut banked (' + s.banked + '/' + s.total + ')');
ok(s.score > 2000, 'win score includes catches + clear bonus (' + s.score + ')');
ok(s.lives === 3, 'a clean win costs no helmets');

/* ---------------- 12. game over — three bonks ---------------- */
console.log('game over:');
CC = makeGame(SRC); CC.start();
for (let b = 0; b < 3; b++) {
  const st = CC.state();
  let ti = -1, nut = null;
  for (let i = 0; i < st.trees.length; i++) {
    const cand = st.trees[i].nuts.filter(n => n.attached)[0];
    if (cand) { ti = i; nut = cand; break; }
  }
  CC.debugSetCart(nut.x > 480 ? 30 : 930);   /* cart at the far end of the grove */
  CC.debugClimb(ti);
  chopOnce(CC);
  CC.debugGround(nut.x);
  stepUntil(CC, s2 => s2.lives < 3 - b, 120);
  stepN(CC, 45);                         /* burn off stun + invincibility */
}
s = CC.state();
ok(s.lives === 0, 'three bonks cost all three helmets');
ok(s.mode === 'gameover', 'game over after the third bonk');

/* ---------------- summary ---------------- */
console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
