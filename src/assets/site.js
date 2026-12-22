/* course.ludo.school — interactions and motion.
 * Ported from ui-motion-kit (React + Motion) to plain JS, keeping its spring
 * constants and timelines: PressDown, CopyFeedback, HandDrawnTick, FilterChips,
 * SoftFocusDialog, PlaceholderRoll, ClearField, NoResults, NotFound, DecodeLock, OdometerRoll,
 * LiveSuggestions, SlidingPill, DragToClose, LoadSuccess.
 * Every effect jumps straight to its final state when the OS asks for reduced motion.
 */
(() => {
'use strict';

/* ---------- helpers ---------- */
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const reduced = () => RM.matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const seg = (x, a, b) => clamp((x - a) / (b - a));
const easeInOut = k => { const c = clamp(k); return c < .5 ? 4 * c ** 3 : 1 - (-2 * c + 2) ** 3 / 2; };
const easeOut = k => 1 - (1 - clamp(k)) ** 3;
const easeBack = k => { const c = clamp(k) - 1; return 1 + 2.9 * c ** 3 + 1.9 * c ** 2; };
const EASE_OUT = 'cubic-bezier(.33,1,.68,1)';
const EASE_IN = 'cubic-bezier(.32,0,.67,0)';
const EASE_IN_OUT = 'cubic-bezier(.65,0,.35,1)';
const EASE_BACK = 'cubic-bezier(.34,1.56,.64,1)';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/** Runs frame(t) from 0 to dur seconds; under reduced motion only the last frame. */
function timeline(dur, frame, done) {
  if (reduced()) { frame(dur); if (done) done(); return () => {}; }
  let id;
  const start = performance.now();
  const tick = now => {
    const t = Math.min(dur, (now - start) / 1000);
    frame(t);
    if (t < dur) id = requestAnimationFrame(tick); else if (done) done();
  };
  id = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(id);
}

/** Interruptible damped spring (mass 1, stiffness ω², damping 2ζω): spring(ω, ζ) in the kit. */
function spring(omega, zeta, value, onUpdate) {
  let v = 0, target = value, id = 0, last = 0;
  const step = now => {
    let dt = Math.min(.064, (now - last) / 1000);
    last = now;
    while (dt > 0) {
      const h = Math.min(dt, 1 / 240);
      v += (-omega * omega * (value - target) - 2 * zeta * omega * v) * h;
      value += v * h;
      dt -= h;
    }
    if (Math.abs(value - target) < .0005 && Math.abs(v) < .005) { value = target; v = 0; id = 0; onUpdate(value); return; }
    onUpdate(value);
    id = requestAnimationFrame(step);
  };
  return {
    get value() { return value; },
    to(t) {
      target = t;
      if (reduced()) { cancelAnimationFrame(id); id = 0; value = t; v = 0; onUpdate(value); return; }
      if (!id) { last = performance.now(); id = requestAnimationFrame(step); }
    },
    jump(t) { cancelAnimationFrame(id); id = 0; value = target = t; v = 0; onUpdate(value); },
  };
}

/* ---------- 1. PressDown: buttons sink into their base and settle back (ω 20, ζ .7 — firmer than the kit's .42) ---------- */
function pressable(el) {
  const s = spring(20, .7, 0, p => {
    el.style.setProperty('--depth', clamp(p, -.3, 1).toFixed(4));
    el.style.setProperty('--held', clamp(p).toFixed(4));
  });
  let downAt = -1e9, held = false, timer, raf;
  const down = () => {
    clearTimeout(timer);
    cancelAnimationFrame(raf);
    held = true;
    downAt = performance.now();
    if (reduced()) { s.jump(1); return; }
    const from = s.value;
    const f = now => {
      const k = Math.min(1, (now - downAt) / 100);
      s.jump(lerp(from, 1, k));
      if (k < 1) raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
  };
  // Always reach full depth before springing back, even on a very quick tap.
  const up = () => {
    if (!held) return;
    held = false;
    timer = setTimeout(() => { cancelAnimationFrame(raf); s.to(0); }, Math.max(0, 100 - (performance.now() - downAt)));
  };
  el.addEventListener('pointerdown', e => { if (e.button === 0) down(); });
  ['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach(n => el.addEventListener(n, up));
  el.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) down(); });
  el.addEventListener('keyup', up);
}
$$('.btn').forEach(pressable);

/* ---------- 2. CopyFeedback: copy icon → drawn tick, link highlight and tooltip (1.5 s) ---------- */
$$('[data-copy]').forEach(btn => {
  const cp = $('.cp', btn), ok = $('.ok', btn), tip = $('.tip', btn), sr = $('.sr', btn);
  const url = $('.cert code.url');
  const tick = $('path', ok);
  const len = tick.getTotalLength();
  tick.style.strokeDasharray = `${len} ${len}`;
  let stop = () => {}, clearTimer;
  const frame = t => {
    const amount = Math.min(seg(t, 0, .12), 1 - seg(t, 1.3, 1.5));
    cp.style.opacity = 1 - amount;
    cp.style.transform = `scale(${1 - .5 * amount})`;
    ok.style.opacity = amount;
    ok.style.transform = `scale(${easeBack(seg(t, .04, .3))})`;
    tick.style.strokeDashoffset = len * (1 - seg(t, .04, .24));
    tip.style.opacity = Math.min(seg(t, .06, .16), 1 - seg(t, 1.3, 1.5));
    tip.style.transform = `translateX(-50%) scale(${easeBack(seg(t, .06, .34)) * (1 - seg(t, 1.3, 1.5))})`;
    if (url) url.style.setProperty('--hl', (amount * .4 * (1 - seg(t, .25, .9))).toFixed(3));
  };
  frame(1.5);
  btn.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(btn.dataset.copy); }
    catch { prompt('Sao chép đường dẫn:', btn.dataset.copy); return; }
    stop();
    clearTimeout(clearTimer);
    sr.textContent = 'Đã sao chép đường dẫn';
    if (reduced()) {
      frame(.5);
      clearTimer = setTimeout(() => { frame(1.5); sr.textContent = ''; }, 1500);
      return;
    }
    stop = timeline(1.5, frame, () => { sr.textContent = ''; });
  });
});

/* ---------- 3. HandDrawnTick: a pencil scribbles the "verified" tick (1.05 s) ---------- */
const tickSvg = $('.verified .tick');
if (tickSvg) {
  const NS = 'http://www.w3.org/2000/svg';
  const S = 81.7;
  const jit = (k, a) => .5 * Math.sin(12.9898 * k + 78.233 * a) + .5 * Math.sin(4.1 * k + 2.7 * a);
  const toPath = pts => 'M' + pts.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join('L');
  const C = [[-.5, -.5], [.5, -.5], [.5, .5], [-.5, .5], [-.5, -.5]];
  const box = pass => toPath([0, 1, 2, 3].flatMap(e => Array.from({ length: 9 }, (_, q) => [
    lerp(C[e][0], C[e + 1][0], q / 8) * S + 1.634 * jit(9 * e + q, pass),
    lerp(C[e][1], C[e + 1][1], q / 8) * S + 1.634 * jit(9 * e + q, pass + 3)])));
  const TURN = [[-.36, .02], [-.1, .3], [.62, -.62]];
  const TICK = [0, 1].flatMap(e => Array.from({ length: 15 }, (_, q) => q).filter(q => !(e === 1 && q === 0)).map(q => [
    (lerp(TURN[e][0], TURN[e + 1][0], q / 14) + .012 * jit(20 * e + q, 7)) * S,
    (lerp(TURN[e][1], TURN[e + 1][1], q / 14) + .012 * jit(20 * e + q, 9)) * S]));
  const STEPS = TICK.slice(1).map((p, i) => Math.hypot(p[0] - TICK[i][0], p[1] - TICK[i][1]));
  const LEN = STEPS.reduce((a, b) => a + b, 0);
  const pointAt = d => {
    let rest = d;
    for (let i = 0; i < STEPS.length; i++) {
      if (rest <= STEPS[i]) return [lerp(TICK[i][0], TICK[i + 1][0], rest / STEPS[i]), lerp(TICK[i][1], TICK[i + 1][1], rest / STEPS[i])];
      rest -= STEPS[i];
    }
    return TICK[TICK.length - 1];
  };
  const mk = (tag, attrs, parent = tickSvg) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    parent.appendChild(n);
    return n;
  };
  mk('path', { d: box(0), class: 'b1' });
  mk('path', { d: box(1), class: 'b2' });
  const ink = mk('path', { d: toPath(TICK), class: 'ink' });
  const pen = mk('g', { class: 'pen' });
  const rot = mk('g', { transform: 'rotate(-43)' }, pen);
  mk('path', { d: 'M0 0 4.9-10.8H-4.9Z', fill: '#f3c07a' }, rot);
  mk('path', { d: 'M0 0 1.7-3.6H-1.7Z', fill: '#1a1a1a' }, rot);
  mk('rect', { x: -4.9, y: -61.4, width: 9.8, height: 50.7, fill: '#c84e00' }, rot);
  mk('rect', { x: -4.9, y: -74.5, width: 9.8, height: 9, rx: 2.45, fill: '#e98fa0' }, rot);
  mk('rect', { x: -4.9, y: -66.3, width: 9.8, height: 4.9, fill: '#d6ccb9' }, rot);
  const REST = [-55.6, 40.9];
  const between = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
  const frame = t => {
    const drawn = easeInOut(seg(t, .15, .55));
    ink.style.strokeDasharray = `${LEN * drawn} ${2 * LEN}`;
    ink.style.opacity = drawn > 0 ? 1 : 0;
    let p;
    if (t < .15) p = between(REST, TICK[0], easeInOut(t / .15));
    else if (t < .55) p = pointAt(LEN * drawn);
    else {
      const k = easeInOut(seg(t, .55, 1.05));
      p = between(TICK[TICK.length - 1], REST, k);
      p[1] -= 9.8 * Math.sin(Math.PI * k);
    }
    pen.setAttribute('transform', `translate(${p[0].toFixed(2)} ${p[1].toFixed(2)})`);
    pen.style.opacity = t < .05 ? seg(t, 0, .05) : 1 - seg(t, .8, 1.05);
  };
  frame(0);
  const start = () => setTimeout(() => timeline(1.05, frame), reduced() ? 0 : 350);
  const img = $('.certimg img');
  if (img && !img.complete) img.addEventListener('load', start, { once: true }); else start();
}

/* ---------- 4. FilterChips: highlight springs to the chip (ω 16, ζ .6); cards shrink away, the rest close up ---------- */
const chipsBox = $('.chips');
if (chipsBox) {
  const pill = $('.pill', chipsBox);
  const chips = $$('.chip', chipsBox);
  const cards = $$('.qs .q');
  let x = 0, y = 0, w = 0;
  const draw = () => { pill.style.transform = `translate(${x}px, ${y}px)`; pill.style.width = `${w}px`; };
  const sx = spring(16, .6, 0, v => { x = v; draw(); });
  const sy = spring(16, .6, 0, v => { y = v; draw(); });
  const sw = spring(16, .6, 0, v => { w = v; draw(); });
  const place = (chip, jump) => {
    pill.style.height = `${chip.offsetHeight}px`;
    const to = [chip.offsetLeft, chip.offsetTop, chip.offsetWidth];
    [sx, sy, sw].forEach((s, i) => (jump ? s.jump(to[i]) : s.to(to[i])));
  };
  const current = () => chips.find(c => c.classList.contains('on')) || chips[0];
  chips.forEach(c => c.setAttribute('aria-pressed', c.classList.contains('on')));
  place(current(), true);
  addEventListener('resize', () => place(current(), true));
  if (document.fonts) document.fonts.ready.then(() => place(current(), true));

  let token = 0;
  const anim = (el, kf, o) => el.animate(kf, { fill: 'both', ...o });
  const select = chip => {
    if (chip.classList.contains('on')) return;
    chips.forEach(c => { const on = c === chip; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); });
    place(chip);
    const k = chip.dataset.k;
    const want = c => k === 'all' || c.dataset.k === k;
    const my = ++token;
    cards.forEach(c => c.getAnimations().forEach(a => a.cancel()));
    if (reduced()) { cards.forEach(c => { c.hidden = !want(c); }); return; }
    const leaving = cards.filter(c => !c.hidden && !want(c));
    const exits = leaving.map(c => anim(c, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.15)' }],
      { duration: 250, easing: EASE_OUT }).finished.catch(() => {}));
    Promise.all(exits).then(() => {
      if (my !== token) return;
      const first = new Map(cards.filter(c => !c.hidden && want(c)).map(c => [c, c.getBoundingClientRect()]));
      cards.forEach(c => { c.getAnimations().forEach(a => a.cancel()); c.hidden = !want(c); });
      cards.filter(c => !c.hidden).forEach(c => {
        const a = first.get(c);
        if (a) {
          const b = c.getBoundingClientRect();
          const dx = a.left - b.left, dy = a.top - b.top;
          if (dx || dy) anim(c, [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
            { duration: 400, delay: k === 'all' ? 0 : 80, easing: EASE_IN_OUT, fill: 'backwards' });
        } else {
          anim(c, [{ opacity: 0, transform: 'scale(.15)' }, { opacity: 1, transform: 'none' }],
            { duration: 300, delay: 120, easing: EASE_OUT, fill: 'backwards' });
        }
      });
    });
  };
  chips.forEach(c => c.addEventListener('click', () => select(c)));
  chipsBox.addEventListener('keydown', e => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = chips[(chips.indexOf(document.activeElement) + step + chips.length) % chips.length];
    next.focus();
    select(next);
  });
}

/* ---------- 5. SoftFocusDialog: the image comes into focus out of a blur, the page behind softens ---------- */
const lb = $('#lb');
if (lb && lb.showModal) {
  const img = $('img', lb), bd = $('.bd', lb);
  let stop = () => {}, closing = false;
  const pose = (scale, blur, opacity, dim) => {
    img.style.transform = `scale(${scale})`;
    img.style.filter = blur > .05 ? `blur(${blur}px)` : 'none';
    img.style.opacity = opacity;
    bd.style.opacity = dim;
    bd.style.backdropFilter = bd.style.webkitBackdropFilter = dim > .01 ? `blur(${6 * dim}px)` : 'none';
  };
  /* DragToClose: on phones the image rides up in a sheet; pull it down and let go to close */
  const phone = matchMedia('(max-width: 640px)');
  const sheet = $('.sheet', lb);
  let rise = null;
  const sheetY = y => { sheet.style.transform = `translateY(${y.toFixed(1)}px)`; bd.style.opacity = clamp(1 - y / Math.max(1, sheet.offsetHeight)); };
  const openSheet = (src, alt) => {
    stop(); closing = false;
    img.src = src; img.alt = alt || '';
    img.style.cssText = ''; bd.style.backdropFilter = bd.style.webkitBackdropFilter = 'none';
    lb.showModal();
    const h = sheet.offsetHeight || innerHeight * .6;
    rise = rise || spring(14, .7, h, sheetY);
    rise.jump(h); rise.to(0);
  };
  const closeSheet = () => {
    if (closing || !lb.open) return;
    closing = true;
    const from = rise ? rise.value : 0, h = sheet.offsetHeight;
    stop = timeline(.25, t => sheetY(lerp(from, h, (seg(t, 0, .25)) ** 3)), () => { lb.close(); closing = false; sheet.style.transform = ''; });
  };
  let drag = null;
  sheet.addEventListener('pointerdown', e => {
    if (!phone.matches) return;
    drag = { y0: e.clientY, from: rise ? rise.value : 0, t: performance.now(), y: e.clientY, v: 0 };
    sheet.setPointerCapture(e.pointerId);
  });
  sheet.addEventListener('pointermove', e => {
    if (!drag) return;
    const now = performance.now();
    drag.v = (e.clientY - drag.y) / Math.max(1, now - drag.t) * 1000;
    drag.y = e.clientY; drag.t = now;
    let y = drag.from + e.clientY - drag.y0;
    if (y < 0) y = -22 * (1 - Math.exp(y / 40));   // rubber band above the rest position
    rise.jump(y);
  });
  const endDrag = () => {
    if (!drag) return;
    const moved = rise.value, v = drag.v;
    drag = null;
    if (moved > sheet.offsetHeight * .34 || v > 500) closeSheet(); else rise.to(0);
  };
  sheet.addEventListener('pointerup', endDrag);
  sheet.addEventListener('pointercancel', endDrag);

  const open = (src, alt) => {
    if (phone.matches) return openSheet(src, alt);
    stop();
    closing = false;
    sheet.style.transform = '';
    img.src = src;
    img.alt = alt || '';
    pose(1.14, 12, 0, 0);
    lb.showModal();
    stop = timeline(.45, t => {
      const k = easeOut(t / .45);
      pose(lerp(1.14, 1, k), 12 * (1 - k), easeOut(t / .28), easeOut(t / .35));
    });
  };
  const close = () => {
    if (phone.matches) return closeSheet();
    if (closing || !lb.open) return;
    closing = true;
    stop();
    stop = timeline(.36, t => {
      const k = easeOut(seg(t, .06, .34));
      pose(lerp(1, 1.08, k), 10 * k, 1 - k, 1 - easeOut(t / .36));
    }, () => { lb.close(); closing = false; });
  };
  $$('.zoom').forEach(b => b.addEventListener('click', () => open(b.dataset.src, $('img', b)?.alt)));
  lb.addEventListener('cancel', e => { e.preventDefault(); close(); });
  lb.addEventListener('click', e => { if (e.target === bd || e.target === lb || (e.target === img && !phone.matches)) close(); });
  $('form button', lb).addEventListener('click', e => { e.preventDefault(); close(); });
} else {
  $$('.zoom').forEach(b => b.addEventListener('click', () => window.open(b.dataset.src, '_blank')));
}

/* ---------- 11. OdometerRoll: each changed digit rolls through the numbers in between, right column first ---------- */
function odo(el, n) {
  const old = +el.dataset.n;
  if (old === n) return;
  el.dataset.n = n;
  el.getAnimations({ subtree: true }).forEach(a => a.cancel());
  clearTimeout(el._t);
  const to = String(n);
  if (reduced() || !el.offsetParent) { el.textContent = to; return; }
  const from = String(old), w = Math.max(to.length, from.length);
  const a = from.padStart(w, ' '), b = to.padStart(w, ' '), up = n > old;
  el.textContent = '';
  let end = 0;
  for (let i = 0; i < w; i++) {
    if (a[i] === b[i]) { el.append(a[i]); continue; }
    const seq = [a[i]];
    if (a[i] !== ' ' && b[i] !== ' ') {
      for (let d = +a[i]; d !== +b[i];) { d = (d + (up ? 1 : 9)) % 10; seq.push(String(d)); }
    } else seq.push(b[i]);
    const col = document.createElement('span'); col.className = 'col';
    const strip = document.createElement('span');
    strip.style.position = 'absolute'; strip.style.left = strip.style.right = '0'; strip.style.top = '0';
    (up ? seq : [...seq].reverse()).forEach((ch, k) => {
      const c = document.createElement('span'); c.textContent = ch; c.style.top = `${k * 1.25}em`; strip.append(c);
    });
    col.append(strip); el.append(col);
    const last = `${-(seq.length - 1) * 1.25}em`, delay = 50 * (w - 1 - i);
    end = Math.max(end, delay + 600);
    strip.animate(up ? [{ transform: 'none' }, { transform: `translateY(${last})` }] : [{ transform: `translateY(${last})` }, { transform: 'none' }],
      { duration: 600, delay, easing: EASE_OUT, fill: 'both' });
  }
  el._t = setTimeout(() => { el.textContent = to; }, end + 30);
}

/* ---------- 6–8. Certificate search: PlaceholderRoll, ClearField, NoResults ---------- */
const q = $('#q');
if (q) {
  const bar = $('.sbar'), mag = $('.mag', bar), roll = $('.roll', bar), word = $('.w', roll);
  const fall = $('.fall', bar), clr = $('.clr', bar);
  const empty = $('#empty'), qq = $('.qq', empty), status = $('#qstatus');
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  const items = $$('#list li').map(li => [li, norm(li.dataset.q)]);
  const groups = $$('#list .grp').map(g => [g, $$('li', g), $('.gc .num', g)]);
  const tally = $('.tally .num');
  const people = items.map(([li]) => ({ name: $('.n', li).textContent, code: $('code', li)?.textContent || '', href: $('a', li).href }));
  q.placeholder = '';

  /* 6. PlaceholderRoll: example searches roll through the placeholder, pausing while you type */
  const words = [];
  const first = $('#list li');
  if (first) {
    words.push($('.n', first).textContent.trim());
    const id = $('code', first)?.textContent.trim();
    if (id) words.push(id);
  }
  words.push('Thanh âm', 'Triết học');
  let wi = 0, rollTimer;
  const showWord = (i, animate) => {
    const old = $('span', word);
    const n = document.createElement('span');
    n.textContent = words[i];
    word.appendChild(n);
    if (!animate || reduced()) { if (old) old.remove(); return; }
    n.animate([{ transform: 'translateY(22px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 280, easing: EASE_OUT });
    if (old) old.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-22px)', opacity: 0 }], { duration: 280, easing: EASE_OUT })
      .finished.then(() => old.remove(), () => old.remove());
    mag.animate([{ transform: 'none' }, { transform: 'translateY(-4px) rotate(-14deg)' }, { transform: 'none' }], { duration: 230 });
  };
  showWord(0, false);
  const sync = () => {
    roll.hidden = q.value !== '';
    bar.classList.toggle('focus', document.activeElement === q);
    clearInterval(rollTimer);
    const paused = q.value !== '' || document.activeElement === q;
    if (!paused && !reduced() && words.length > 1)
      rollTimer = setInterval(() => { wi = (wi + 1) % words.length; showWord(wi, true); }, 2200);
  };

  /* 7. ClearField: × makes the letters fall away, last one first */
  let clrShown = false;
  const showClear = on => {
    if (on === clrShown) return;
    clrShown = on;
    clr.tabIndex = on ? 0 : -1;
    clr.getAnimations().forEach(a => a.cancel());
    clr.style.transform = on ? 'none' : 'scale(0)';
    if (reduced()) return;
    if (on) clr.animate([{ transform: 'scale(0) rotate(90deg)' }, { transform: 'none' }], { duration: 250, easing: EASE_BACK });
    else clr.animate([{ transform: 'none' }, { transform: 'scale(0)' }], { duration: 230, easing: EASE_IN });
  };
  const ctx = document.createElement('canvas').getContext('2d');
  clr.addEventListener('click', () => {
    const chars = [...q.value].slice(0, 32);
    if (!reduced() && chars.length) {
      const cs = getComputedStyle(q);
      ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const left = q.offsetLeft + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth) - q.scrollLeft;
      fall.innerHTML = '';
      fall.style.font = `${cs.fontWeight} ${cs.fontSize}/${q.offsetHeight}px ${cs.fontFamily}`;
      fall.style.top = `${q.offsetTop}px`;
      chars.forEach((ch, j) => {
        const s = document.createElement('span');
        s.textContent = ch;
        s.style.left = `${left + ctx.measureText(chars.slice(0, j).join('')).width}px`;
        fall.appendChild(s);
        s.animate([{ transform: 'none', opacity: 1 }, { transform: `translateY(36px) rotate(${j % 2 ? 52 : -52}deg)`, opacity: 0 }],
          { duration: 320, delay: 25 * (chars.length - 1 - j), easing: EASE_IN, fill: 'both' });
      });
      setTimeout(() => { fall.innerHTML = ''; }, 350 + 25 * chars.length);
    }
    q.value = '';
    q.focus({ preventScroll: true });
    run();
  });

  /* 8. NoResults: when nothing matches, the magnifier shakes its head with a "?" */
  const svg = $('.nomag', empty), qmark = $('text', svg);
  let debounce, stopShake = () => {}, lastEmpty = '';
  const shake = () => {
    stopShake();
    svg.style.rotate = '0deg';
    if (reduced()) return;
    empty.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: EASE_OUT });
    svg.animate([{ transform: 'scale(0)' }, { transform: 'none' }], { duration: 200, easing: EASE_OUT });
    qmark.animate([{ transform: 'scale(0)' }, { transform: 'none' }], { duration: 250, delay: 150, easing: EASE_BACK, fill: 'backwards' });
    $$('.txt > *', empty).forEach((el, i) => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: 100 + 100 * i, fill: 'backwards' }));
    stopShake = timeline(1.2, t => {
      const r = t >= 1.2 || t < .05 ? 0 : 20 * Math.sin(2 * Math.PI * 3.2 * (t - .05)) * Math.exp(-4 * (t - .05));
      svg.style.rotate = `${r.toFixed(2)}deg`;
    });
  };
  /* 12. LiveSuggestions: matching names drop in under the field, the typed part in bold; arrows + Enter open one */
  const list = $('#sug');
  let found = [], at = -1, shown = new Set(), closed = false;
  if (list) {
    q.setAttribute('role', 'combobox');
    q.setAttribute('aria-controls', 'sug');
    q.setAttribute('aria-autocomplete', 'list');
    q.setAttribute('aria-expanded', 'false');
  }
  const mark = (text, v) => {
    const nt = [...text].map(ch => norm(ch) || ch).join('');
    const i = nt.indexOf(v);
    const esc = t => t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    if (i < 0 || nt.length !== text.length) return esc(text);
    return esc(text.slice(0, i)) + '<b>' + esc(text.slice(i, i + v.length)) + '</b>' + esc(text.slice(i + v.length));
  };
  const select = i => {
    at = i;
    $$('li', list).forEach((li, k) => li.setAttribute('aria-selected', k === at ? 'true' : 'false'));
    if (at >= 0) q.setAttribute('aria-activedescendant', `sug${at}`); else q.removeAttribute('aria-activedescendant');
  };
  function suggest(raw) {
    if (!list) return;
    const v = norm(raw.trim());
    const open = v.length >= 2 && !closed && document.activeElement === q;
    found = open ? people.map(p => ({ p, i: norm(p.name).indexOf(v), j: norm(p.code).indexOf(v) }))
      .filter(x => x.i >= 0 || x.j >= 0)
      .sort((x, y) => ((x.i < 0 ? 99 : x.i) - (y.i < 0 ? 99 : y.i)) || x.p.name.localeCompare(y.p.name, 'vi'))
      .slice(0, 5).map(x => x.p) : [];
    q.setAttribute('aria-expanded', found.length ? 'true' : 'false');
    if (!found.length) { list.hidden = true; shown = new Set(); select(-1); return; }
    const before = shown;
    shown = new Set(found.map(p => p.href));
    list.innerHTML = found.map((p, i) => `<li role="option" id="sug${i}" data-href="${p.href}"><span>${mark(p.name, v)}</span><code>${mark(p.code, v)}</code></li>`).join('');
    const wasHidden = list.hidden;
    list.hidden = false;
    select(-1);
    if (reduced()) return;
    if (wasHidden) list.animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: EASE_OUT });
    let k = 0;
    $$('li', list).forEach(li => {
      if (before.has(li.dataset.href)) return;
      li.animate([{ opacity: 0, transform: 'translateY(-12px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 70 * k++, easing: EASE_OUT, fill: 'backwards' });
    });
  }
  if (list) {
    list.addEventListener('pointerdown', e => e.preventDefault());
    list.addEventListener('pointermove', e => { const li = e.target.closest('li'); if (li) select($$('li', list).indexOf(li)); });
    list.addEventListener('click', e => { const li = e.target.closest('li'); if (li) location.href = li.dataset.href; });
    q.addEventListener('keydown', e => {
      if (e.isComposing || list.hidden) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const n = found.length;
        select(e.key === 'ArrowDown' ? (at + 1) % n : (at <= 0 ? n - 1 : at - 1));
      } else if (e.key === 'Enter' && at >= 0) { e.preventDefault(); location.href = found[at].href; }
      else if (e.key === 'Escape') { e.preventDefault(); closed = true; suggest(q.value); }
    });
    q.addEventListener('input', () => { closed = false; });
    q.addEventListener('blur', () => { list.hidden = true; q.setAttribute('aria-expanded', 'false'); shown = new Set(); });
    q.addEventListener('focus', () => suggest(q.value));
  }

  const run = () => {
    const raw = q.value.trim();
    const v = norm(raw);
    let n = 0;
    items.forEach(([li, t]) => { const ok = !v || t.includes(v); li.hidden = !ok; if (ok) n++; });
    groups.forEach(([g, lis, c]) => { const k = lis.filter(li => !li.hidden).length; g.hidden = !k; if (c && k) odo(c, k); });
    if (tally) odo(tally, n);
    suggest(raw);
    showClear(q.value !== '');
    sync();
    clearTimeout(debounce);
    if (!v) { empty.hidden = true; lastEmpty = ''; status.textContent = ''; return; }
    // Wait for a pause in the typing before saying "nothing".
    debounce = setTimeout(() => {
      if (n) { empty.hidden = true; lastEmpty = ''; status.textContent = `${n} chứng chỉ phù hợp`; return; }
      qq.textContent = raw;
      status.textContent = `Không tìm thấy chứng chỉ cho “${raw}”`;
      const was = !empty.hidden;
      empty.hidden = false;
      if (!was || lastEmpty !== raw) shake();
      lastEmpty = raw;
    }, 250);
  };
  q.addEventListener('input', run);
  q.addEventListener('focus', sync);
  q.addEventListener('blur', sync);
  const p = new URLSearchParams(location.search).get('q');
  if (p) q.value = p;
  run();
}

/* ---------- 9. NotFound: a magnifier searches the page, finds nothing and becomes the 0 of 404 ---------- */
const nf = $('.nf');
if (nf) {
  const lens = $('.lens', nf), handle = $('.h', lens), glass = $('.g', lens), ring = $('.o', lens);
  const fours = $$('.four', nf), bars = $$('.bar', nf);
  const SEARCH = 1.6;
  let from = null;
  const ink = k => `rgb(${Math.round(lerp(26, 200, k))},${Math.round(lerp(26, 78, k))},${Math.round(lerp(26, 0, k))})`;
  const frame = t => {
    const m = t - SEARCH;
    const wx = 107.5 * Math.sin(2 * Math.PI * t / 1.6), wy = 4.25 + 36.5 * Math.sin(2 * Math.PI * t / .8);
    if (m < 0 || !from) from = reduced() ? [0, 0] : [wx, wy];
    const glide = easeInOut(seg(m, 0, .2));
    const h = seg(m, .2, .3);
    const four = easeBack(seg(m, .2, .5));
    const sk = m - .2;
    const sx = sk > 0 && sk < .6 ? 8.6 * Math.sin(2 * Math.PI * 7 * sk) * Math.exp(-7 * sk) : 0;
    const x = (m < 0 ? wx : lerp(from[0], 0, glide)) + sx;
    const y = m < 0 ? wy : lerp(from[1], 0, glide);
    lens.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`;
    handle.style.opacity = glass.style.opacity = 1 - h;
    ring.setAttribute('r', lerp(23.6, 28, h).toFixed(2));
    ring.style.strokeWidth = lerp(7.5, 14, h);
    ring.style.stroke = ink(h);
    bars.forEach(b => { b.style.opacity = 1 - .75 * h; });
    fours.forEach(f => { f.style.transform = `translateX(${sx.toFixed(2)}px) scale(${four})`; });
  };
  timeline(SEARCH + .9, frame);
}
/* ---------- 10. DecodeLock: the certificate code scrambles, then locks in one character at a time ---------- */
const cid = $('code.cid');
if (cid && !reduced()) {
  const text = cid.textContent, pool = 'ABCDEFGHKLMNPQRSTUVWXYZ0123456789';
  const hash = i => { const v = Math.sin(127.1 * i + 311.7) * 43758.5453; return v - Math.floor(v); };
  cid.textContent = '';
  const cells = [...text].map((ch, i) => { const s = document.createElement('span'); s.textContent = ch; s.setAttribute('aria-hidden', 'true'); cid.append(s); return s; });
  let k = 0;
  const lockAt = cells.map((s, i) => /[A-Z0-9]/.test(text[i]) ? .12 + Math.min(1, .07 * k++) : 0);
  timeline(1.45, t => {
    cells.forEach((s, i) => {
      const L = lockAt[i];
      if (!L) return;
      if (t < L) { s.className = 'noise'; s.textContent = pool[Math.floor(hash(Math.floor(t * 15) * 13 + i * 7) * pool.length)]; return; }
      if (s.className !== 'lock') { s.className = 'lock'; s.textContent = text[i]; }
      const k2 = seg(t, L, L + .22);
      s.style.transform = k2 < 1 ? `scale(${(1 + .16 * (1 - easeOut(k2))).toFixed(3)})` : '';
      const f = 1 - seg(t, L, L + .3);
      s.style.color = f > 0 ? `color-mix(in srgb, var(--accent) ${Math.round(100 * f)}%, var(--ink))` : '';
    });
  }, () => { cid.textContent = text; });
}

/* ---------- 13. SlidingPill: section tabs follow the page; the pill's edges ride separate springs ---------- */
const toc = $('.toc');
if (toc) {
  const inner = $('.in', toc), pill = $('.pill', toc), tabs = $$('a', toc);
  const targets = tabs.map(a => document.getElementById(decodeURIComponent(a.hash.slice(1))));
  let L = 0, R = 0;
  const draw = () => { pill.style.transform = `translateX(${L.toFixed(1)}px)`; pill.style.width = `${Math.max(0, R - L).toFixed(1)}px`; pill.style.opacity = R - L > 2 ? 1 : 0; };
  const lead = (v => spring(19, .75, 0, x => { v === 'l' ? L = x : R = x; draw(); }));
  const sl = lead('l'), sr = lead('r');
  const trail = { l: spring(11, .85, 0, x => { L = x; draw(); }), r: spring(11, .85, 0, x => { R = x; draw(); }) };
  let cur = -1;
  const go = i => {
    if (i === cur) return;
    const first = cur < 0;
    const prev = cur; cur = i;
    tabs.forEach((a, k) => a.classList.toggle('on', k === i));
    const all = () => { sl.jump(L); trail.l.jump(L); sr.jump(R); trail.r.jump(R); };
    if (i < 0) { all(); sr.to(L); return; }
    const a = tabs[i], l = a.offsetLeft, r = l + a.offsetWidth;
    if (first || reduced()) { [sl, sr, trail.l, trail.r].forEach(s => s.jump(0)); L = l; R = r; draw(); }
    else if (i > prev) { all(); trail.l.to(l); sr.to(r); }
    else { all(); sl.to(l); trail.r.to(r); }
    const m = a.offsetLeft - (inner.clientWidth - a.offsetWidth) / 2;
    inner.scrollTo({ left: m, behavior: reduced() ? 'auto' : 'smooth' });
  };
  const spy = () => {
    const y = toc.offsetHeight + 24;
    let i = -1;
    const bottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
    targets.forEach((t, k) => { if (t && t.getBoundingClientRect().top <= (bottom ? innerHeight - 40 : y)) i = k; });
    go(i);
    toc.classList.toggle('stuck', toc.getBoundingClientRect().top <= 0.5);
  };
  addEventListener('scroll', spy, { passive: true });
  addEventListener('resize', () => { const i = cur; cur = -2; go(i); });
  tabs.forEach((a, k) => a.addEventListener('click', e => {
    e.preventDefault();
    const t = targets[k]; if (!t) return;
    scrollTo({ top: t.getBoundingClientRect().top + scrollY - toc.offsetHeight - 8, behavior: reduced() ? 'auto' : 'smooth' });
    history.replaceState(null, '', a.hash);
  }));
  spy();
}

/* ---------- 14. LoadSuccess: "Tải PDF" turns into a spinner while the file downloads, then a drawn tick ---------- */
$$('.btn.dl').forEach(btn => {
  const lbl = $('.lbl', btn), sp = $('.sp', btn), ck = $('.ck', btn), sr = $('.sr', btn), text = lbl.textContent;
  let busy = false, spin;
  btn.addEventListener('click', async e => {
    if (!window.fetch || !URL.createObjectURL) return;
    e.preventDefault();
    if (busy) return;
    busy = true;
    btn.classList.remove('done'); btn.classList.add('busy');
    lbl.textContent = 'Đang tải';
    if (!reduced()) spin = sp.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 750, iterations: Infinity });
    const t0 = performance.now();
    try {
      const blob = await (await fetch(btn.href)).blob();
      await new Promise(r => setTimeout(r, Math.max(0, 450 - (performance.now() - t0))));
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = btn.getAttribute('download') || '';
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      spin?.cancel();
      btn.classList.replace('busy', 'done');
      lbl.textContent = 'Đã tải'; sr.textContent = 'Đã tải xong PDF';
      ck.style.strokeDashoffset = '0';
      if (!reduced()) ck.animate([{ strokeDashoffset: 20 }, { strokeDashoffset: 0 }], { duration: 300, easing: EASE_OUT });
      setTimeout(() => { btn.classList.remove('done'); lbl.textContent = text; ck.style.strokeDashoffset = ''; sr.textContent = ''; busy = false; }, 2200);
    } catch {
      spin?.cancel(); btn.classList.remove('busy'); lbl.textContent = text; busy = false;
      location.href = btn.href;
    }
  });
});
})();
