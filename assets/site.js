/* WINTR — one engine: smooth scroll + a single rAF ticker. Every effect runs only while on screen. */
(() => {
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;
const desk = () => innerWidth > 860;
const html = document.documentElement;

/* ---------- photo slots ---------- */
$$('.ph img').forEach(img => {
  const miss = () => { img.parentNode.classList.add('missing'); img.remove(); };
  if (img.complete && img.naturalWidth === 0) miss(); else img.addEventListener('error', miss);
});
$('#yr').textContent = new Date().getFullYear();
(() => { const f = d => d.toLocaleDateString(undefined, { month: 'long', day: 'numeric' }), n = new Date();
  const a = new Date(n); a.setDate(a.getDate() + 90); const b = new Date(n); b.setMonth(b.getMonth() + 1); b.setDate(b.getDate() + 90);
  $('#dNow').textContent = f(a); $('#dLater').textContent = f(b); })();

/* ---------- split headings into masked words ---------- */
$$('.split').forEach(h => {
  let i = 0;
  h.innerHTML = h.textContent.trim().split(/\s+/).map(w => `<span class="ln"><span style="--i:${i++}">${w}</span></span>`).join(' ');
});

/* ---------- visibility: one observer feeds every module ---------- */
const vis = new Map();
const io = new IntersectionObserver(es => es.forEach(e => {
  vis.set(e.target, e.isIntersecting);
  if (e.isIntersecting && (e.target.classList.contains('split') || e.target.classList.contains('reveal'))) e.target.classList.add('in');
}), { rootMargin: '10% 0px 10% 0px' });
const watch = el => { if (el) { vis.set(el, false); io.observe(el); } return el; };
const seen = el => vis.get(el);
$$('.split,.reveal').forEach(watch);

/* ---------- pointer ---------- */
const P = { x: innerWidth / 2, y: innerHeight / 2, moved: false };
addEventListener('pointermove', e => { P.x = e.clientX; P.y = e.clientY; P.moved = true; }, { passive: true });

/* ---------- smooth scroll (desktop wheel only; sticky still works) ---------- */
let target = scrollY, cur = scrollY, wheeling = false;
const maxY = () => document.documentElement.scrollHeight - innerHeight;
if (fine && !reduce) {
  addEventListener('wheel', e => {
    if (e.ctrlKey || html.classList.contains('is-loading')) return;
    if (e.target.closest && e.target.closest('#rail') && Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    e.preventDefault();
    const d = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
    if (!wheeling) cur = target = scrollY;
    target = clamp(target + d, 0, maxY()); wheeling = true;
  }, { passive: false });
  addEventListener('scroll', () => { if (!wheeling || Math.abs(scrollY - cur) > 3) { wheeling = false; cur = target = scrollY; } }, { passive: true });
}
const scrollToY = y => { if (fine && !reduce) { if (!wheeling) cur = scrollY; target = clamp(y, 0, maxY()); wheeling = true; } else scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' }); };
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
  const t = a.getAttribute('href') === '#top' ? document.body : $(a.getAttribute('href')); if (!t) return;
  e.preventDefault(); scrollToY(t.getBoundingClientRect().top + scrollY);
}));

/* ---------- page transition to the application ---------- */
const curtain = $('#curtain');
$$('a[href^="apply.html"]').forEach(a => a.addEventListener('click', e => {
  if (e.metaKey || e.ctrlKey || reduce) return;
  e.preventDefault(); curtain.classList.add('go'); setTimeout(() => location.href = a.href, 720);
}));
addEventListener('pageshow', e => { if (e.persisted) curtain.classList.remove('go'); });

/* ---------- preloader ---------- */
const loader = $('#loader');
const start = () => {
  html.classList.remove('is-loading'); loader.classList.add('done');
  setTimeout(() => $('#hero').classList.add('ready'), 350);
  setTimeout(() => loader.remove(), 1300);
};
if (reduce) { start(); }
else {
  const srcs = ['photos/hero.jpg', 'photos/g1.jpg', 'photos/china.jpg', 'photos/g4.jpg', 'photos/pillar-confidence.jpg', 'photos/g3.jpg', 'photos/pillar-skin.jpg', 'photos/now.jpg'];
  const flash = $('#flash'), count = $('#count'); let loaded = 0, shown = 0, k = 0;
  srcs.forEach(s => { const im = new Image(); im.onload = im.onerror = () => loaded++; im.src = s; im.alt = ''; flash.appendChild(im); });
  const imgs = $$('img', flash);
  const t0 = performance.now();
  const fl = setInterval(() => { imgs.forEach(i => i.classList.remove('on')); imgs[k++ % imgs.length].classList.add('on'); }, 140);
  const step = () => {
    const minT = clamp((performance.now() - t0) / 1900, 0, 1);
    const goal = Math.min(loaded / srcs.length, minT) * 100;
    shown = lerp(shown, goal, .12);
    count.textContent = String(Math.round(shown)).padStart(3, '0');
    if (shown > 99.4) { count.textContent = '100'; clearInterval(fl); setTimeout(start, 180); return; }
    requestAnimationFrame(step);
  }; step();
}

/* ---------- cursor ---------- */
let cursor;
if (fine && !reduce) {
  html.classList.add('has-cursor');
  cursor = document.createElement('div'); cursor.className = 'cursor'; cursor.innerHTML = '<span></span>';
  document.body.appendChild(cursor);
  const lab = $('span', cursor);
  document.addEventListener('pointerover', e => {
    const c = e.target.closest('[data-cursor]'), l = e.target.closest('a,button');
    cursor.classList.toggle('label', !!c); cursor.classList.toggle('link', !c && !!l);
    if (c) lab.textContent = c.dataset.cursor;
  });
}
const C = { x: P.x, y: P.y };

/* ---------- hero ---------- */
const hero = watch($('#hero')), heroImg = $('.hero-still'), nav = $('.nav');
// Higgsfield clip: used only if photos/hero-walk.mp4 exists; the photo stays as poster/fallback.
fetch('photos/hero-walk.mp4', { method: 'HEAD' }).then(r => {
  if (!r.ok) return;
  const vids = $$('#hero video');
  vids.forEach(v => { v.src = 'photos/hero-walk.mp4'; v.preload = 'auto'; });
  vids[0].addEventListener('playing', () => hero.classList.add('has-video'), { once: true });
  const play = () => vids.forEach(v => v.play().catch(() => {}));
  if (!reduce) play();
  new IntersectionObserver(es => es.forEach(e => vids.forEach(v => e.isIntersecting && !reduce ? v.play().catch(() => {}) : v.pause()))).observe(hero);
}).catch(() => {});
const heroIn = $('.hero-in');

/* ---------- mirror ---------- */
const mirror = watch($('#mirror')), mText = $('#mirrorText'), mSig = $('#mirrorSig');
const hotW = /^(rent|grow|Monday|photos|hurt)$/i;
mText.innerHTML = mText.textContent.split(' ').map(t => `<span class="w${hotW.test(t.replace(/[^\w]/g, '')) ? ' hot' : ''}">${t}</span>`).join(' ');
const words = $$('.w', mText); let lit = -1;

/* ---------- horizontal story ---------- */
const hs = watch($('#story')), hsTrack = $('#hsTrack'), hsBar = $('#hsBar'), hsCount = $('#hsCount');
const panels = $$('.panel', hsTrack), pImgs = panels.map(p => $('.ph img', p));
let hsDist = 0, hsTop = 0, hsLeft = [];
const layoutHS = () => {
  if (!desk()) { hs.style.height = ''; return; }
  hsDist = hsTrack.scrollWidth - innerWidth;
  hs.style.height = (hsDist + innerHeight) + 'px';
  hsTop = hs.getBoundingClientRect().top + scrollY;
  hsLeft = panels.map(p => p.offsetLeft + p.offsetWidth / 2);
};

/* ---------- marquee ---------- */
const marq = watch($('#marq')), rows = $$('.marq-row').map(el => ({ el, dir: +el.dataset.marq, x: 0, w: 0 }));
const layoutMarq = () => rows.forEach(r => r.w = r.el.scrollWidth / 2);
let mDir = 1;

/* ---------- counters ---------- */
const co = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return; co.unobserve(e.target);
  const el = e.target, to = +el.dataset.count, dec = +(el.dataset.dec || 0), pre = el.dataset.prefix || '', suf = el.dataset.suffix || '', t0 = performance.now(), D = reduce ? 0 : 1800;
  const f = t => { const k = D ? Math.min(1, (t - t0) / D) : 1, v = to * (1 - Math.pow(1 - k, 4)); el.textContent = pre + v.toFixed(dec) + suf; if (k < 1) requestAnimationFrame(f); };
  requestAnimationFrame(f);
}), { threshold: .6 });
$$('[data-count]').forEach(el => co.observe(el));

/* ---------- before / after ---------- */
// shown only once both progress photos exist
Promise.all(['photos/progress-before.jpg','photos/progress-after.jpg'].map(u => fetch(u, { method: 'HEAD' }).then(r => r.ok).catch(() => false)))
  .then(ok => { if (ok.every(Boolean)) { $('#ba').hidden = false; layout(); } });
const cmp = watch($('#compare'));
(() => {
  let on = false;
  const set = p => { p = clamp(p, 0, 100); cmp.style.setProperty('--x', p + '%'); cmp.setAttribute('aria-valuenow', Math.round(p)); };
  const mv = e => { const r = cmp.getBoundingClientRect(); set((e.clientX - r.left) / r.width * 100); };
  cmp.addEventListener('pointerdown', e => { on = true; cmp.setPointerCapture(e.pointerId); mv(e); });
  cmp.addEventListener('pointermove', e => { if (on || e.pointerType === 'mouse') mv(e); });
  cmp.addEventListener('pointerup', () => on = false);
  cmp.addEventListener('keydown', e => { const v = +cmp.getAttribute('aria-valuenow'); if (e.key === 'ArrowLeft') set(v - 5); if (e.key === 'ArrowRight') set(v + 5); });
})();

/* ---------- program: floating image follows the pointer ---------- */
const idx = watch($('#idx')), flt = $('#float');
const F = { x: 0, y: 0, vx: 0, active: false, live: false };
if (fine && !reduce) {
  const rowsI = $$('a', idx);
  flt.innerHTML = rowsI.map(a => `<img src="${a.dataset.img}" alt="">`).join('');
  const fimgs = $$('img', flt);
  rowsI.forEach((a, i) => a.addEventListener('pointerenter', () => { fimgs.forEach((im, k) => im.classList.toggle('on', k === i)); }));
  idx.addEventListener('pointerenter', e => { F.active = true; F.live = true; if (!flt.classList.contains('on')) { F.x = e.clientX; F.y = e.clientY; } flt.classList.add('on'); });
  idx.addEventListener('pointerleave', () => { F.active = false; flt.classList.remove('on'); setTimeout(() => { if (!F.active) F.live = false; }, 500); });
}

/* ---------- timeline ---------- */
const trk = watch($('#track')), steps = $$('.step', trk);

/* ---------- rail ---------- */
const rail = watch($('#rail')), railT = $('#railTrack');
const R = { auto: -.5, x: 0, v: -.4, down: false, sx: 0, ox: 0, lx: 0, moved: 0, touched: false };
rail.addEventListener('pointerdown', e => { R.down = true; R.touched = true; R.sx = e.clientX; R.ox = R.x; R.lx = e.clientX; R.moved = 0; rail.setPointerCapture(e.pointerId); rail.classList.add('grab'); });
rail.addEventListener('pointermove', e => { if (!R.down) return; const dx = e.clientX - R.sx; R.moved = Math.max(R.moved, Math.abs(dx)); R.v = e.clientX - R.lx; R.lx = e.clientX; R.x = R.ox + dx; });
const rUp = () => { R.down = false; rail.classList.remove('grab'); };
rail.addEventListener('pointerup', rUp); rail.addEventListener('pointercancel', rUp);
rail.addEventListener('wheel', e => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { e.preventDefault(); R.touched = true; R.v = -e.deltaX * .5; } }, { passive: false });

const close = $('#close');
/* ---------- layout ---------- */
const layout = () => { layoutHS(); layoutMarq(); };
layout(); addEventListener('resize', layout); addEventListener('load', layout);
document.fonts && document.fonts.ready.then(layout);

/* =================== THE ONE TICKER =================== */
let lastY = scrollY, vel = 0;
const tick = t => {
  // smooth scroll
  if (wheeling) {
    cur = lerp(cur, target, .095);
    if (Math.abs(target - cur) < .4) { cur = target; wheeling = false; }
    scrollTo(0, cur);
  }
  const Y = scrollY, dy = Y - lastY; lastY = Y;
  vel = lerp(vel, dy, .15);

  nav.classList.toggle('solid', Y > innerHeight * .7);
  // cursor
  if (cursor) { C.x = lerp(C.x, P.x, .22); C.y = lerp(C.y, P.y, .22); cursor.style.transform = `translate3d(${C.x}px,${C.y}px,0)`; }

  // hero
  if (seen(hero)) {
    const k = clamp(Y / innerHeight, 0, 1);
    heroImg.style.transform = `translate3d(0,${k * 12}%,0) scale(${1.04 + k * .06})`;
    heroIn.style.transform = `translate3d(0,${k * -18}vh,0)`; heroIn.style.opacity = 1 - k * 1.3;
  }

  // mirror
  if (seen(mirror)) {
    const r = mirror.getBoundingClientRect(), p = clamp(-r.top / (r.height - innerHeight), 0, 1);
    const n = Math.floor(p * 1.25 * words.length);
    if (n !== lit) { lit = n; words.forEach((w, i) => w.classList.toggle('on', i < n)); mSig.classList.toggle('on', p > .82); }
  }

  // story
  if (seen(hs) && desk()) {
    const p = clamp((Y - hsTop) / hsDist, 0, 1), x = -p * hsDist;
    hsTrack.style.transform = `translate3d(${x}px,0,0)`;
    hsBar.style.transform = `scaleX(${p})`;
    hsCount.textContent = `0${Math.min(4, 1 + Math.round(p * 3))} / 04`;
    pImgs.forEach((im, i) => { if (!im) return; const c = (hsLeft[i] + x - innerWidth / 2) / innerWidth; im.style.transform = `translate3d(${c * -9}%,0,0) scale(1.02)`; });
  }

  // marquee
  if (seen(marq)) {
    if (Math.abs(dy) > .5) mDir = dy > 0 ? 1 : -1;
    const sp = 1.1 + Math.min(Math.abs(vel) * .35, 22);
    rows.forEach(r => { r.x -= sp * r.dir * mDir; if (r.x <= -r.w) r.x += r.w; if (r.x > 0) r.x -= r.w; r.el.style.transform = `translate3d(${r.x}px,0,0) skewX(${clamp(-vel * .15, -8, 8)}deg)`; });
  }

  // program float
  if (F.live) {
    const nx = lerp(F.x, P.x, .14); F.vx = lerp(F.vx, nx - F.x, .3); F.x = nx; F.y = lerp(F.y, P.y, .14);
    const w = flt.offsetWidth, h = flt.offsetHeight;
    flt.style.transform = `translate3d(${F.x - w / 2}px,${F.y - h / 2}px,0) rotate(${clamp(F.vx * .6, -14, 14)}deg)`;
  }

  // timeline
  if (seen(trk) && desk()) {
    const r = trk.getBoundingClientRect(), p = clamp((innerHeight * .85 - r.top) / (innerHeight * .6), 0, 1);
    trk.style.setProperty('--p', p.toFixed(3));
    steps.forEach((s, i) => s.classList.toggle('lit', p >= i / 2 - .001));
  }

  // rail
  if (seen(rail)) {
    const min = Math.min(0, rail.clientWidth - railT.scrollWidth);
    if (!R.down) { R.x += R.v; R.v = R.touched ? R.v * .94 : lerp(R.v, R.auto, .03); if (R.touched && Math.abs(R.v) < .05) R.touched = false; }
    if (R.x > 0) { R.x = R.down ? lerp(R.x, 0, .04) : lerp(R.x, 0, .14); if (!R.down) { R.v = 0; R.auto = -.5; } }
    if (R.x < min) { R.x = R.down ? lerp(R.x, min, .04) : lerp(R.x, min, .14); if (!R.down) { R.v = 0; R.auto = .5; } }
    railT.style.transform = `translate3d(${R.x}px,0,0)`;
  }

  requestAnimationFrame(tick);
};
requestAnimationFrame(tick);
rail.addEventListener('click', e => { if (R.moved > 6) { e.preventDefault(); e.stopPropagation(); } }, true);
})();
