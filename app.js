/* The website. Names arrive encrypted in data.json; the visitor's code opens one of three copies: owner, family, guest. */
'use strict';
{
const {GEN, esc, count, persons, link, isF, label, brief, joint, full, kidsTxt, derive, seal, unseal, enc, dec, to64, un64, newCode, today, radial, polar, curve, book, poster} = Tree;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const mem = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} return null; };
const KEY = 'alsalem.key', DRAFT = 'alsalem.draft', LOOK = 'alsalem.look';
const wide = () => matchMedia('(min-width:900px)').matches;
let toastT; const toast = (m, ms = 3200) => { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, ms); };
const digits = s => String(s).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x6f0).replace(/\D/g, '');
const four = c => c.replace(/(\d{4})(?=\d)/g, '$1 ');
const setTitle = t => { document.title = t; $$('.ttl').forEach(e => e.textContent = t); };

/* ================= dark or light ================= */
const doc = document.documentElement, night = matchMedia('(prefers-color-scheme:dark)'), calm = matchMedia('(prefers-reduced-motion:reduce)'); let look = mem(LOOK);      // the visitor's own choice; until one is made, the device decides
$$('.look').forEach(b => b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><g class="sun"><circle cx="12" cy="12" r="4.200"/><path d="M12 2.300v2.200M12 19.500v2.200M2.300 12h2.200M19.500 12h2.200M5.140 5.140 6.700 6.700M17.300 17.300l1.560 1.560M5.140 18.860 6.700 17.300M17.300 6.700l1.560-1.560"/></g><path class="moon" d="M20.200 14.300A8.300 8.300 0 0 1 9.700 3.800a8.300 8.300 0 1 0 10.500 10.500z"/></svg><span></span>');
function paint() {
  const dark = look ? look === 'dark' : night.matches; doc.dataset.theme = dark ? 'dark' : 'light';
  $$('.look').forEach(b => { b.lastChild.textContent = dark ? 'فاتح' : 'غامق'; b.setAttribute('aria-label', dark ? 'حوّل إلى الوضع الفاتح' : 'حوّل إلى الوضع الغامق'); });
  $('meta[name=theme-color]').content = getComputedStyle(doc).getPropertyValue($('#lock').hidden ? '--green' : '--lock').trim();
}
function tint() {                      // Safari on iPhone keeps the old colour in its own bars until something new touches the edges
  if (!CSS.supports('-webkit-touch-callout', 'none')) return;
  if (!$('#lock').hidden) { $$('.edge').forEach(e => e.remove()); return $('#lock').insertAdjacentHTML('beforeend', '<i class="edge" style="top:0"></i><i class="edge" style="bottom:0"></i>'); }
  const b = document.body.style;
  b.overflow = 'auto'; b.minHeight = 'calc(100% + 1px)'; scrollTo(0, 1);
  requestAnimationFrame(() => requestAnimationFrame(() => { scrollTo(0, 0); b.overflow = b.minHeight = ''; }));
}
$$('.look').forEach(b => b.addEventListener('click', () => {      // the new look opens as a circle from the button itself
  look = doc.dataset.theme === 'dark' ? 'light' : 'dark'; mem(LOOK, look);
  if (!document.startViewTransition || calm.matches) { paint(); return tint(); }
  const r = b.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const move = document.startViewTransition(paint); move.finished.then(tint);
  move.ready.then(() => doc.animate({clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`]}, {duration: 460, easing: 'cubic-bezier(.77,0,.175,1)', pseudoElement: '::view-transition-new(root)'})).catch(() => {});
}));
night.addEventListener?.('change', () => { if (!look) { paint(); tint(); } }); paint();

/* ================= the drawing on the lock screen ================= */
const lock = $('#lock'), art = $('#lock .pic svg'), wait = ms => new Promise(r => setTimeout(r, Math.max(0, ms)));
{ const g = $('#lock .ln'), f = g.cloneNode(true); f.setAttribute('class', 'fl'); g.after(f); }
const turn = art.getAnimations?.()[0]; let pace = 1, ramp = 0, since = 0;
function speed(to) {
  if (!turn) return; const from = pace, id = ++ramp, t0 = performance.now();
  const step = now => { if (id !== ramp) return; const t = Math.min(1, Math.max(0, (now - t0) / 500)); turn.playbackRate = pace = from + (to - from) * t; if (t < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
function working(on) { lock.classList.toggle('busy', on); speed(on ? 22 : 1); if (on) since = performance.now(); }
async function unveil() {             // long enough for the drawing to be seen, then it opens into the tree
  if (!calm.matches) await wait(1300 - (performance.now() - since));
  lock.classList.add('open'); await wait(calm.matches ? 200 : 600); lock.hidden = true; delete doc.dataset.known; paint(); tint();
}

/* ================= lock ================= */
let BOX, RAW;                                       // the encrypted file as published, and this visitor's key
const loadBox = async () => { const r = await fetch('data.json?t=' + Date.now(), {cache: 'no-store'}); if (!r.ok) throw Error('load'); BOX = await r.json(); setTitle(BOX.title); };
let boxReady = loadBox(); boxReady.catch(() => {});
let busy = false;
async function tryCode() {
  const c = digits($('#code').value), msg = $('#lockMsg');
  if (busy) return;
  if (c.length !== 12) { msg.textContent = 'الرمز 12 رقماً، والمكتوب ' + c.length + '.'; return; }
  if (!self.crypto?.subtle) { msg.textContent = 'هذا المتصفح لا يدعم فتح الشجرة. افتح الرابط من Safari أو Chrome.'; return; }
  busy = true; $('#go').disabled = true; $('#go').textContent = 'جاري الفتح…'; msg.textContent = ''; $('#code').blur(); working(true);
  try {
    await boxReady.catch(() => (boxReady = loadBox()));
    let raw, d;                                      // in an Arabic line the three groups show in reverse order, so a code copied by eye is tried that way too
    for (const v of new Set([c, c.slice(8) + c.slice(4, 8) + c.slice(0, 4)])) { raw = await derive(v, BOX.salt, BOX.iter); d = await unseal(BOX, raw); if (d) break; }
    if (d) { mem(KEY, to64(raw)); lock.classList.add('splash'); return await start(d, raw); }
    msg.textContent = 'الرمز غير صحيح. راجع الأرقام في الرسالة التي وصلتك.'; lock.classList.add('wrong'); setTimeout(() => lock.classList.remove('wrong'), 400);
  } catch (e) { console.error(e); msg.textContent = 'تعذّر الفتح. تأكد من الاتصال وحاول مرة أخرى.'; }
  lock.classList.remove('splash'); working(false); busy = false; $('#go').disabled = false; $('#go').textContent = 'افتح الشجرة';
}
$('#lockForm').addEventListener('submit', e => { e.preventDefault(); tryCode(); });
$('#code').addEventListener('input', e => { const c = digits(e.target.value).slice(0, 12); const at = digits(e.target.value.slice(0, e.target.selectionStart)).length, end = at + Math.floor(Math.max(0, Math.min(at, 12) - 1) / 4); e.target.value = four(c); e.target.setSelectionRange(end, end); $('#lockMsg').textContent = ''; if (c.length === 12) tryCode(); });

/* ================= model ================= */
let T, A = null, mode, P = [], byId = new Map(), root, fork, cur, view = 'browse';
const guest = () => mode === 'guest', owner = () => mode === 'owner';
const norm = s => String(s || '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\u064b-\u0652]/g, '').replace(/(^|\s)(بن|بنت|ابن|ابنة)(?=\s)/g, ' ').replace(/(^|\s)عبد\s+ال/g, '$1عبدال').replace(/\s+/g, ' ').trim();
const ini = p => p.h ? '•' : p.n ? p.n.replace(/^ال/, '').charAt(0) : '؟';
const small = p => p.h || p.n ? brief(p) : 'لم يُسجَّل';
const late = p => p.d ? (isF(p) ? 'رحمها الله' : 'رحمه الله') : '';
const sub = p => [late(p) || p.k, p.fa && (isF(p) ? 'بنت ' : 'ابن ') + p.fa, p.kids.length ? kidsTxt(p) : ''].filter(Boolean).join(' · ');
const flag = p => p.q && p.n ? '<u title="يحتاج تأكيد">؟</u>' : '';
function model() {
  const m = link(T); P = m.P; byId = m.by; root = m.top; fork = m.fork;
  P.forEach(p => p.find = norm(full(p)));
}

/* ================= person page ================= */
const go = p => `data-go="${p.id}"`;
const face = (p, cls) => `<span class="${cls}"${p.ph ? ` style="background-image:url('${esc(p.ph)}')"` : ''}>${p.ph ? '' : esc(ini(p))}</span>`;
function lineage(p) {                               // every ancestor in the name can be tapped
  let h = esc(label(p)); for (let a = p; a.up; a = a.up) h += joint(a) + `<button ${go(a.up)}>${esc(brief(a.up))}</button>`;
  return h;
}
const row = p => `<button class="row${isF(p) ? ' f' : ''}" style="--c:${p.color}" ${go(p)}>${face(p, 'dot')}
  <span class="t"><b>${esc(label(p))}${flag(p)}</b>${sub(p) ? `<small>${esc(sub(p))}</small>` : ''}</span><span class="num">${p.id}</span></button>`;
function page(p) {
  const sibs = p.up ? p.up.kids.filter(k => k !== p) : [], gens = Math.max(...P.map(x => x.gen));
  const facts = ['رقم ' + p.id, p !== root && GEN[p.gen], p.br && p.br !== p && (isF(p.br) ? 'ذرية ' : 'فرع ') + brief(p.br), late(p), p.b && 'مواليد ' + p.b, p.c].filter(Boolean);
  const kin = (t, v) => v ? `<section class="sec"><h3>${t}</h3><div class="pills"><span class="pill">${esc(v)}</span></div></section>` : '';
  return `<div>
  <section class="hero" style="--c:${p.color}">
    ${p.up ? `<button class="up" ${go(p.up)}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9.5 6 6 6-6 6"/></svg>${esc(brief(p.up))}</button>` : ''}
    <div class="who">${face(p, 'av')}<div><h2>${esc(label(p))}${flag(p)}</h2>${p.k ? `<div class="kun">${esc(p.k)}</div>` : ''}</div></div>
    ${p.up ? `<p class="lin">${lineage(p)}</p>` : ''}
    ${p === root ? `<div class="nums"><div><b>${P.length}</b><span>${count(P.length, 'شخص', 'شخصان', 'أشخاص', 'شخصاً').replace(/^\d+ /, '')}</span></div><div><b>${gens}</b><span>أجيال</span></div><div><b>${fork.kids.length}</b><span>فروع</span></div></div>` : `<div class="facts">${facts.map(f => `<span>${esc(f)}</span>`).join('')}</div>`}
  </section>
  ${owner() ? `<div class="tools"><button class="main" data-add="${p.id}">أضف ابناً أو بنتاً</button><button class="second" data-edit="${p.id}">عدّل البيانات</button></div>` : ''}
  ${p.q && !guest() ? `<div class="ask"><b>يحتاج تأكيداً</b>${esc(p.q)}</div>` : ''}
  ${p.kids.length ? `<section class="sec"><h3>${p === fork ? 'الأبناء، وهم رؤوس الفروع' : 'الأبناء والبنات'} <small>${kidsTxt(p)}</small></h3><div class="rows">${p.kids.map(row).join('')}</div></section>` : ''}
  ${kin(isF(p) ? 'الزوج' : 'الزوجة', p.s)}${kin('الأم', p.m)}
  ${p.o ? `<section class="sec"><h3>نبذة</h3><p style="margin:0 4px;white-space:pre-line">${esc(p.o)}</p></section>` : ''}
  ${sibs.length ? `<section class="sec"><h3>الإخوة والأخوات</h3><div class="pills">${sibs.map(s => `<button class="pill" ${go(s)}>${esc(small(s))}</button>`).join('')}</div></section>` : ''}
  ${mode === 'family' ? `<section class="help"><h3>عندك تصحيح أو إضافة؟</h3><p>اكتبها هنا وأرسلها على الواتساب إلى ${esc(T.contact || 'المسؤول عن الشجرة')}.</p><button class="main" data-form="${p.id}">أرسل ملاحظة</button></section>` : ''}
  <div class="foot"><span>آخر تحديث ${esc(T.updated)}</span><button id="out">خروج</button></div></div>`;
}

/* ================= pan / zoom ================= */
function zoomer(svg, g) {
  const st = {k: 1, x: 0, y: 0, moved: false}; let anim = 0;
  const apply = () => g.setAttribute('transform', `translate(${st.x} ${st.y}) scale(${st.k})`);
  const cl = k => Math.max(.04, Math.min(3, k));
  const at = (mx, my, k) => { k = cl(k); st.x = mx - (mx - st.x) * (k / st.k); st.y = my - (my - st.y) * (k / st.k); st.k = k; apply(); };
  const size = () => ({w: svg.clientWidth || svg.parentNode.clientWidth, h: svg.clientHeight || svg.parentNode.clientHeight});
  const to = (k, x, y, ms = 380) => {
    cancelAnimationFrame(anim); const s = {...st}, t0 = performance.now();
    if (!ms || matchMedia('(prefers-reduced-motion:reduce)').matches) { Object.assign(st, {k, x, y}); return apply(); }
    const step = now => { const t = Math.min(1, Math.max(0, (now - t0) / ms)), e = 1 - (1 - t) ** 3; st.k = s.k + (k - s.k) * e; st.x = s.x + (x - s.x) * e; st.y = s.y + (y - s.y) * e; apply(); if (t < 1) anim = requestAnimationFrame(step); };
    anim = requestAnimationFrame(step);
  };
  svg.addEventListener('wheel', e => { e.preventDefault(); const r = svg.getBoundingClientRect(); at(e.clientX - r.left, e.clientY - r.top, st.k * Math.exp(-e.deltaY * (e.ctrlKey ? .012 : .0018))); }, {passive: false});
  const pts = new Map(); let down, pinch;
  svg.addEventListener('pointerdown', e => {
    if (e.button) return; cancelAnimationFrame(anim); pts.set(e.pointerId, {x: e.clientX, y: e.clientY});
    if (pts.size === 1) { down = {x: e.clientX, y: e.clientY}; st.moved = false; }
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = {d: Math.hypot(a.x - b.x, a.y - b.y) || 1, k: st.k}; st.moved = true; }
  });
  addEventListener('pointermove', e => {
    const o = pts.get(e.pointerId); if (!o) return; const c = {x: e.clientX, y: e.clientY}; pts.set(e.pointerId, c);
    if (pts.size === 1) { if (!st.moved && Math.hypot(c.x - down.x, c.y - down.y) > 7) { st.moved = true; svg.classList.add('drag'); } if (st.moved) { st.x += c.x - o.x; st.y += c.y - o.y; apply(); } }
    else if (pinch) { const [a, b] = [...pts.values()], r = svg.getBoundingClientRect(); at((a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top, pinch.k * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d); }
  });
  const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!pts.size) svg.classList.remove('drag'); };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  return {st, apply, to, size,
    by(f) { const {w, h} = size(), k = cl(st.k * f); to(k, w / 2 - (w / 2 - st.x) * (k / st.k), h / 2 - (h / 2 - st.y) * (k / st.k), 200); },
    fit(b, pad, ms) { const {w, h} = size(), k = cl(Math.min(1, (w - pad * 2) / b.w, (h - pad * 2) / b.h)); to(k, w / 2 - (b.x + b.w / 2) * k, h / 2 - (b.y + b.h / 2) * k, ms); },
    center(x, y, k, ms, fx = .5, fy = .5) { const {w, h} = size(); to(k, w * fx - x * k, h * fy - y * k, ms); }};
}
const S = (t, a = {}, par) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const k in a) e.setAttribute(k, a[k]); par?.append(e); return e; };
const rtl = s => '\u2067' + s + '\u2069';           // the drawings are laid out left to right, their text is not
const pathIds = p => { const s = new Set(); while (p) { s.add(p.id); p = p.up; } return s; };

/* ================= tree ================= */
const NW = 164, NH = 54, COL = 214, ROW = 64, open = new Set();
const tSvg = $('#treeSvg'); S('defs', {}, tSvg).innerHTML = '<clipPath id="cc" clipPathUnits="objectBoundingBox"><circle cx=".5" cy=".5" r=".5"/></clipPath>';
const tG = S('g', {}, tSvg), tz = zoomer(tSvg, tG); let pos = new Map(), treeReady = false;
function drawTree(anchor) {
  const old = anchor && pos.get(anchor), nodes = [], links = []; let leaf = 0; pos = new Map();
  (function walk(p, d) {
    const k = open.has(p.id) ? p.kids : [], me = {x: -d * COL, y: 0}; pos.set(p.id, me); nodes.push(p);
    if (!k.length) me.y = leaf++ * ROW; else { k.forEach(c => { walk(c, d + 1); links.push([p, c]); }); me.y = (pos.get(k[0].id).y + pos.get(k.at(-1).id).y) / 2; }
  })(root, 0);
  if (old) { const n = pos.get(anchor); tz.st.x += (old.x - n.x) * tz.st.k; tz.st.y += (old.y - n.y) * tz.st.k; tz.apply(); }
  tG.textContent = '';
  const on = pathIds(cur), lg = S('g', {}, tG), top = Math.min(...nodes.map(n => pos.get(n.id).y)) - 52;
  for (let d = 0; d <= Math.max(...nodes.map(n => -pos.get(n.id).x / COL)); d++) S('text', {class: 'gl', x: -d * COL, y: top, 'text-anchor': 'middle'}, tG).textContent = GEN[d + 1] || '';
  links.sort((a, b) => on.has(a[1].id) - on.has(b[1].id)).forEach(([a, b]) => {
    const p = pos.get(a.id), q = pos.get(b.id), x1 = p.x - NW / 2, x2 = q.x + NW / 2, m = (x1 + x2) / 2;
    S('path', {class: 'link' + (on.has(b.id) ? ' on' : ''), d: `M${x1},${p.y}C${m},${p.y} ${m},${q.y} ${x2},${q.y}`}, lg);
  });
  nodes.forEach(p => {
    const {x, y} = pos.get(p.id), s = sub(p), g = S('g', {class: 'node' + (p === cur ? ' sel' : ''), transform: `translate(${x},${y})`, tabindex: 0, role: 'button', 'aria-label': label(p)}, tG);
    S('rect', {class: 'card', x: -NW / 2, y: -NH / 2, width: NW, height: NH, rx: 14}, g);
    S('circle', {cx: NW / 2 - 28, cy: 0, r: 18, fill: p.color, 'fill-opacity': isF(p) ? .6 : 1}, g);
    if (p.ph) S('image', {href: p.ph, x: NW / 2 - 46, y: -18, width: 36, height: 36, 'clip-path': 'url(#cc)', preserveAspectRatio: 'xMidYMid slice'}, g);
    else S('text', {class: 'ini', x: NW / 2 - 28, y: 5, 'text-anchor': 'middle'}, g).textContent = ini(p);
    S('text', {class: 'nm', x: NW / 2 - 54, y: s ? -1 : 6, 'text-anchor': 'end'}, g).textContent = rtl(small(p) + (p.q && p.n ? ' ؟' : ''));
    if (s) S('text', {class: 'sb', x: NW / 2 - 54, y: 16, 'text-anchor': 'end'}, g).textContent = rtl(s);
    g.addEventListener('click', () => { if (!tz.st.moved) choose(p); }); g.addEventListener('keydown', e => { if (e.key === 'Enter') choose(p); });
    if (p.kids.length) {
      const t = S('g', {class: 'tog', transform: `translate(${-NW / 2},0)`}, g);
      S('circle', {class: 'big', r: 24}, t); S('circle', {r: 15, stroke: p.color}, t);
      S('text', {y: 4, 'text-anchor': 'middle'}, t).textContent = open.has(p.id) ? '−' : p.desc;
      t.addEventListener('click', e => { e.stopPropagation(); if (tz.st.moved) return; const opening = !open.has(p.id); opening ? open.add(p.id) : open.delete(p.id); drawTree(p.id);
        if (opening && !wide()) { const c = pos.get(p.id), k = Math.max(.8, tz.st.k); tz.center(c.x, c.y, k, 380, 1 - (NW / 2 * k - 30) / tz.size().w, .45); } });
    }
  });
  $('#allBtn').textContent = allOpen() ? 'اطوِ الفروع' : 'افتح الفروع';
}
const firstOpen = () => { open.clear(); for (let p = root; ; p = p.kids[0]) { open.add(p.id); if (p === fork || !p.kids.length) break; } if (wide()) fork.kids.forEach(p => open.add(p.id)); };
const allOpen = () => P.every(p => !p.kids.length || open.has(p.id));
const box = () => { const v = [...pos.values()], xs = v.map(a => a.x), ys = v.map(a => a.y), x = Math.min(...xs) - NW / 2 - 20, y = Math.min(...ys) - 76; return {x, y, w: Math.max(...xs) + NW / 2 + 10 - x, h: Math.max(...ys) + NH / 2 + 10 - y}; };
function showInTree(ms) {
  for (let a = cur.up; a; a = a.up) open.add(a.id);
  drawTree(); const c = pos.get(cur.id) || pos.get(root.id), {w, h} = tz.size(), b = box();
  if (cur === root) {                               // whole picture on a laptop, founder at the right edge on a phone
    const k = Math.max(.72, Math.min(1, (w - 60) / b.w, (h - 60) / b.h));
    b.w * k <= w - 20 ? tz.to(k, w / 2 - (b.x + b.w / 2) * k, b.h * k <= h ? h / 2 - (b.y + b.h / 2) * k : h / 2 - c.y * k, ms) : tz.center(c.x, c.y, k, ms, 1 - 84 / w * 1.15);
  } else tz.center(c.x, c.y, Math.max(.8, tz.st.k), ms, wide() ? .5 : .42, wide() ? .5 : .38);
}
$$('[data-t]').forEach(b => b.addEventListener('click', () => {
  const a = b.dataset.t;
  if (a === 'in') tz.by(1.35); if (a === 'out') tz.by(1 / 1.35); if (a === 'fit') tz.fit(box(), 14);
  if (a === 'all') { if (allOpen()) firstOpen(); else P.forEach(p => p.kids.length && open.add(p.id)); tz.st.k = .8; showInTree(0); }
}));

/* ================= radial ================= */
const RING = 156, rSvg = $('#radSvg'), rG = S('g', {}, S('g', {class: 'spin'}, rSvg)), rz = zoomer(rSvg, rG); let rPos = new Map(), radReady = false;
const rBox = () => { const v = [...rPos.values()], xs = v.map(a => a.x), ys = v.map(a => a.y), x = Math.min(...xs) - 70, y = Math.min(...ys) - 70; return {x, y, w: Math.max(...xs) + 70 - x, h: Math.max(...ys) + 70 - y}; };
function drawRadial() {
  rG.textContent = ''; const {rings} = radial(root), on = pathIds(cur); rPos = new Map();
  for (let d = 1; d <= rings; d++) S('circle', {class: 'ring', r: d * RING}, rG);
  P.filter(p => p.up).sort((a, b) => on.has(a.id) - on.has(b.id)).forEach(p => S('path', {class: 'link' + (on.has(p.id) ? ' on' : ''), d: curve((p.gen - 2) * RING, p.up.a, (p.gen - 1) * RING, p.a)}, rG));
  P.forEach(p => {
    const [x, y] = polar((p.gen - 1) * RING, p.a), g = S('g', {class: 'rn' + (p === cur ? ' sel' : ''), transform: `translate(${x},${y})`}, rG); rPos.set(p.id, {x, y});
    if (p === root) { S('circle', {r: 44, fill: p.color}, g); S('text', {y: 6, 'text-anchor': 'middle', style: 'font-size:19px;font-weight:700;fill:#fff;stroke:none'}, g).textContent = p.n; }
    else {
      S('circle', {r: 15, style: 'fill:transparent;stroke:none'}, g); S('circle', {r: p.kids.length ? 7 : 5, fill: p.color, 'fill-opacity': isF(p) ? .55 : 1}, g);
      const deg = p.a * 180 / Math.PI, flip = Math.cos(p.a) < 0;
      S('text', {transform: `rotate(${flip ? deg + 180 : deg})`, x: flip ? -11 : 11, y: 4, 'text-anchor': flip ? 'end' : 'start', style: p.kids.length ? 'font-weight:700' : ''}, g).textContent = brief(p);
    }
    g.addEventListener('click', () => { if (!rz.st.moved) choose(p); });
  });
}
rSvg.addEventListener('pointerdown', () => $('.hint').hidden = true);
const showInRadial = ms => { drawRadial(); $('.hint').hidden = cur !== root; const c = rPos.get(cur.id); cur === root || !c ? rz.fit(rBox(), 8, ms) : rz.center(c.x, c.y, Math.max(.95, rz.st.k), ms, .5, wide() ? .5 : .38); };
$$('[data-r]').forEach(b => b.addEventListener('click', () => { const a = b.dataset.r; if (a === 'in') rz.by(1.35); if (a === 'out') rz.by(1 / 1.35); if (a === 'fit') rz.fit(rBox(), 8); }));

/* ================= navigation ================= */
let inAdmin = false;
function choose(p) {                                // a tap inside a drawing: laptop fills the side page, phone shows a short card first
  cur = p; if (wide()) { inAdmin = false; renderPanel(); setHash(String(p.id)); navOn(); } else peek(p);
  view === 'radial' ? drawRadial() : drawTree();
}
function peek(p) {
  const e = $('#peek'); e.hidden = false; $$('.ctl').forEach(c => c.classList.add('lift'));
  e.innerHTML = `<div class="who" style="--c:${p.color}">${face(p, 'av')}<div><h3>${esc(label(p))}</h3><small>${esc([p.up && joint(p).trim() + ' ' + brief(p.up), sub(p)].filter(Boolean).join(' · '))}</small></div><button class="x" aria-label="إغلاق">×</button></div><button class="main" ${go(p)}>${isF(p) ? 'افتح صفحتها' : 'افتح صفحته'}</button>`;
  e.querySelector('.x').addEventListener('click', unpeek);
}
const unpeek = () => { $('#peek').hidden = true; $$('.ctl').forEach(c => c.classList.remove('lift')); };
function renderPanel(keep) { const s = $('#panel').scrollTop; $('#panel').innerHTML = inAdmin ? adminPage() : page(cur); $('#panel').scrollTop = keep ? s : 0; }
let lastHash = null;
const setHash = h => { lastHash = h; if (location.hash.slice(1) !== h) location.hash = h; };
const navOn = () => $$('nav button').forEach(b => { const v = b.dataset.v, on = inAdmin ? v === 'admin' : v === view || (wide() && view === 'browse' && v === 'tree'); b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'page' : 'false'); });
function setView(v, ms) {
  view = v; document.body.dataset.view = v; unpeek(); navOn();
  if (v === 'radial') { showInRadial(radReady ? ms : 0); radReady = true; } else if (v === 'tree' || wide()) { showInTree(treeReady ? ms : 0); treeReady = true; }
}
function openPerson(id) {
  const p = byId.get(+id); if (!p) return; cur = p; inAdmin = false; renderPanel(); setHash(String(p.id));
  setView(wide() ? (view === 'radial' ? 'radial' : 'tree') : 'browse');
}
function openAdmin() { inAdmin = true; renderPanel(); setHash('admin'); if (wide()) navOn(); else setView('browse'); }
function route() {
  const h = location.hash.slice(1); if (h === lastHash) return; lastHash = h;
  if (h === 'admin' && owner()) return openAdmin();
  if (h === 'tree' || h === 'circle') { if (inAdmin) { inAdmin = false; renderPanel(); } return setView(h === 'tree' ? 'tree' : 'radial'); }
  cur = byId.get(+h) || root; inAdmin = false; renderPanel(); setView(wide() ? (view === 'radial' ? 'radial' : 'tree') : 'browse');
}
document.addEventListener('click', e => {
  const t = e.target, hit = a => t.closest(`[data-${a}]`);
  let x;
  if (x = hit('go')) { $('#hits').hidden = true; openPerson(x.dataset.go); }
  if (x = hit('form')) noteForm(byId.get(+x.dataset.form));
  if (owner()) {
    if (x = hit('add')) addForm(byId.get(+x.dataset.add));
    if (x = hit('edit')) editForm(byId.get(+x.dataset.edit));
    if (x = hit('do')) actions[x.dataset.do](x.dataset.arg);
  }
  if (t.id === 'out') leave();
  if (!t.closest('.search')) $('#hits').hidden = true;
});
function leave() {
  if (log.length) return ask('عندك تعديلات لم تُنشر', 'إذا خرجت الآن ستُحذف التعديلات غير المنشورة من هذا الجهاز.', 'اخرج واحذفها', out, true);
  out();
}
const out = () => { mem(KEY, null); mem(DRAFT, null); history.replaceState(null, '', location.pathname); location.reload(); };
$('#home').addEventListener('click', () => openPerson(root.id));
$$('nav button').forEach(b => b.addEventListener('click', () => { const v = b.dataset.v; if (v === 'admin') return openAdmin(); if (v === 'browse') return openPerson(cur.id); if (inAdmin) { inAdmin = false; renderPanel(); } setHash(v === 'tree' ? 'tree' : 'circle'); setView(v); }));
let wasWide = wide();
addEventListener('resize', () => { if (!T || wide() === wasWide) return; wasWide = wide(); renderPanel(); setView(wasWide ? 'tree' : 'browse', 0); });

/* ================= search ================= */
const q = $('#q'), hits = $('#hits'); let found = [], act = 0;
function search(s, ok = () => true) {
  const n = norm(s), num = digits(s); if (!n) return [];
  if (num && num === norm(s).replace(/^رقم /, '').replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660)) return P.filter(p => p.id === +num && ok(p));
  const rank = p => norm(p.n) === n ? 0 : p.find.startsWith(n) ? 1 : 2;
  return P.filter(p => p.n && ok(p) && (p.find.startsWith(n) || (' ' + p.find).includes(' ' + n) || norm(p.k).includes(n))).sort((a, b) => rank(a) - rank(b) || a.gen - b.gen);
}
q.addEventListener('input', find); q.addEventListener('focus', find);
function find() {
  if (!norm(q.value)) { hits.hidden = true; return; }
  const all = search(q.value); found = all.slice(0, 40); act = 0;
  hits.innerHTML = found.length ? found.map((p, i) => `<button ${go(p)} class="${i ? '' : 'on'}"><b>${esc(label(p))}</b> <span class="num">${p.id}</span><small>${esc(p.up ? full(p).slice(label(p).length).trim() : 'رأس الشجرة')}</small></button>`).join('') + (all.length > 40 ? `<p>${all.length} نتيجة. أضف اسم الأب لتضييق البحث، مثل: محمد سعد.</p>` : '') : '<p>لا يوجد اسم مطابق. جرّب الاسم الأول واسم الأب، مثل: محمد سعد.</p>';
  hits.hidden = false; hits.scrollTop = 0;
}
hits.addEventListener('click', e => { if (e.target.closest('button')) { q.value = ''; q.blur(); } });
q.addEventListener('keydown', e => {
  if (e.key === 'Escape') { hits.hidden = true; q.blur(); }
  if (e.key === 'Enter' && found[act] && !hits.hidden) { hits.hidden = true; q.value = ''; q.blur(); openPerson(found[act].id); }
  if (/^Arrow(Down|Up)$/.test(e.key) && found.length) { e.preventDefault(); act = (act + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length; $$('#hits button').forEach((b, i) => { b.classList.toggle('on', i === act); if (i === act) b.scrollIntoView({block: 'nearest'}); }); }
});

/* ================= dialogs ================= */
const dlg = $('#dlg');
function sheet(title, text, body) {
  dlg.innerHTML = `<form><header><div><h3>${title}</h3>${text ? `<p>${text}</p>` : ''}</div><button type="button" class="x" aria-label="إغلاق">×</button></header>${body}</form>`;
  dlg.querySelector('.x').addEventListener('click', () => dlg.close());
  const f = dlg.querySelector('form'); f.addEventListener('submit', e => e.preventDefault());
  if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; return f;
}
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
function ask(title, text, yes, fn, bad) {
  sheet(title, text, `<button type="button" class="main w${bad ? ' danger' : ''}" id="yes">${yes}</button><button type="button" class="second w" id="no">رجوع</button>`);
  $('#yes').addEventListener('click', () => { dlg.close(); fn(); }); $('#no').addEventListener('click', () => dlg.close());
}
async function copy(text, done = 'نُسخ') {
  try { await navigator.clipboard.writeText(text); toast(done); }
  catch (e) { const t = document.createElement('textarea'); t.value = text; (dlg.open ? dlg : document.body).append(t); t.select(); toast(document.execCommand('copy') ? done : 'لم يُنسخ. انسخه يدوياً.'); t.remove(); }
}
function noteForm(p) {                              // a relative's note, sent by the relative on WhatsApp
  const f = sheet(`ملاحظة على ${esc(label(p))}`, `رقم ${p.id}. اكتب ما تعرفه فقط.`, `
    <label class="w">التصحيح أو الإضافة<textarea name="n" placeholder="مثلاً: الاسم الصحيح…، أو أضيفوا ابناً اسمه…"></textarea></label>
    <label class="w">اسمك<input name="w" placeholder="ليُعرف من أرسل"></label>
    <p class="w note">يفتح الزر واتساب والرسالة جاهزة${T.phone ? '' : `. اختر ${esc(T.contact || 'المسؤول عن الشجرة')} من جهات الاتصال`} ثم أرسلها.</p>
    <a class="main w" id="wa" target="_blank" rel="noopener">افتح واتساب</a><button type="button" class="second w" id="cp">انسخ النص</button>`);
  const text = () => [T.title, `رقم ${p.id}: ${full(p)}`, f.n.value.trim(), f.w.value.trim() && 'المرسل: ' + f.w.value.trim()].filter(Boolean).join('\n');
  const phone = digits(T.phone || '').replace(/^00/, '').replace(/^05/, '9665');
  const upd = () => $('#wa').href = `https://wa.me/${phone}?text=${encodeURIComponent(text())}`;
  const empty = () => { if (f.n.value.trim()) return false; toast('اكتب الملاحظة أولاً'); return true; };
  f.addEventListener('input', upd); upd();
  $('#wa').addEventListener('click', e => { if (empty()) e.preventDefault(); }); $('#cp').addEventListener('click', () => empty() || copy(text(), 'نُسخ النص'));
}

/* ================= owner: every change goes through edit() ================= */
let undo = [], log = [], base = 0, from = '', clean = '';      // base, from = the published version these edits start from, and its fingerprint
const rec = id => T.people.find(x => x.id === id);
const tidy = s => String(s || '').replace(/\s+/g, ' ').trim();
const nameId = p => `${label(p)} (رقم ${p.id})`;
function edit(text, fn) {
  undo.push(JSON.stringify({T, A, log})); if (undo.length > 40) undo.shift();
  fn(); log.push(text); refresh();
}
function refresh(focus) {
  const keep = focus || cur?.id, up = cur?.up?.id; model(); cur = byId.get(keep) || byId.get(up) || root; setTitle(T.title);
  renderPanel(true); if (view === 'radial') drawRadial(); else if (wide() || view === 'tree') drawTree();
  bar(); saveDraft();
}
function bar() {
  const b = $('#bar'); b.hidden = !log.length; document.body.classList.toggle('dirty', !!log.length);
  b.innerHTML = `<b>${count(log.length, 'تعديل واحد لم يُنشر', 'تعديلان لم يُنشرا', 'تعديلات لم تُنشر', 'تعديلاً لم يُنشر')}</b>${undo.length ? '<button data-do="undo">تراجع</button>' : ''}<button class="pub" data-do="review">انشر</button>`;
}
async function saveDraft() {              // unfinished work survives closing the page, encrypted with the owner's key
  if (!log.length) return mem(DRAFT, null);
  try { mem(DRAFT, JSON.stringify(await enc({from, T, A, log}, RAW))); } catch (e) { console.error(e); }
}
const kin = (p, s = new Set()) => { s.add(p.id); p.kids.forEach(k => kin(k, s)); return s; };

function addForm(p) {
  const f = sheet(`إضافة إلى ${esc(label(p))}`, 'اكتب كل اسم في سطر. الاسم الأول فقط يكفي.', `
    <fieldset class="seg w" aria-label="النوع"><label><input type="radio" name="g" value="m" checked><span>أبناء</span></label><label><input type="radio" name="g" value="f"><span>بنات</span></label></fieldset>
    <label class="w">الأسماء<textarea name="n" placeholder="محمد"></textarea></label>
    ${isF(p) ? '<label class="w">اسم الأب<input name="fa" placeholder="الاسم الكامل"></label>' : ''}
    <button type="button" class="main w" id="save">أضف</button>
    ${p === root ? `<button type="button" class="second w" id="above">أضف والد ${esc(label(p))} فوقه</button>` : ''}`);
  f.n.focus();
  $('#save').addEventListener('click', () => {
    const names = f.n.value.split('\n').map(tidy).filter(Boolean), g = f.g.value, fa = tidy(f.fa?.value);
    if (!names.length) return toast('اكتب اسماً واحداً على الأقل');
    const twice = names.filter(n => p.kids.some(k => k.n === n));
    edit(`إضافة ${names.join('، ')} إلى ${nameId(p)}`, () => { names.forEach(n => T.people.push({id: T.next++, p: p.id, n, g, ...(fa && {fa})})); open.add(p.id); });
    f.n.value = ''; f.n.focus(); toast((names.length === 1 ? 'أُضيف ' + names[0] : `أُضيف ${names.length} أسماء`) + (twice.length ? `. تنبيه: «${twice[0]}» موجود من قبل` : ''));
  });
  $('#above')?.addEventListener('click', () => {
    const n = tidy(f.n.value.split('\n')[0]); if (!n) return toast('اكتب اسم الأب في الخانة أولاً');
    dlg.close(); edit(`إضافة ${n} والداً لـ${nameId(p)}`, () => { const id = T.next++; rec(p.id).p = id; T.people.unshift({id, p: null, n, g: 'm'}); }); firstOpen(); openPerson(root.id);
  });
}

function editForm(p) {
  const v = k => esc(p[k] || ''), sibs = p.up ? p.up.kids : [], at = sibs.indexOf(p);
  const inp = (k, l, ph = '', w) => `<label${w ? ' class="w"' : ''}>${l}<input name="${k}" value="${v(k)}" placeholder="${ph}"></label>`;
  let ph = p.ph || '', father = p.up;
  const f = sheet(`تعديل ${esc(label(p))}`, 'رقم ' + p.id, `
    ${inp('n', 'الاسم', 'الاسم الأول', 1)}
    ${p.kids.length ? '' : `<fieldset class="seg w" aria-label="النوع"><label><input type="radio" name="g" value="m"${p.g === 'm' ? ' checked' : ''}><span>ذكر</span></label><label><input type="radio" name="g" value="f"${p.g === 'f' ? ' checked' : ''}><span>أنثى</span></label></fieldset>`}
    ${inp('k', 'الكنية', isF(p) ? 'أم محمد' : 'أبو محمد')}<label class="check"><input type="checkbox" name="d"${p.d ? ' checked' : ''}>${isF(p) ? 'متوفاة' : 'متوفى'}</label>
    <label class="w">نقطة تحتاج تأكيداً<input name="q" value="${v('q')}" placeholder="اتركها فارغة إذا كان كل شيء مؤكداً"></label>
    <details><summary>بيانات إضافية</summary><div>${inp('b', 'سنة الميلاد', '1405هـ')}${inp('c', 'مكان الإقامة', 'المدينة')}${inp('m', 'اسم الأم', '', 1)}${inp('s', isF(p) ? 'الزوج' : 'الزوجة أو الزوجات', '', 1)}${p.up && isF(p.up) ? inp('fa', 'اسم الأب', '', 1) : ''}
      <label class="w">نبذة<textarea name="o">${v('o')}</textarea></label>
      <label class="w">الصورة<input type="file" id="file" accept="image/*"></label><button type="button" class="txt w" id="noph"${ph ? '' : ' hidden'}>احذف الصورة</button></div></details>
    ${p.up ? `<details><summary>الترتيب والنقل</summary><div>
      <label class="w">ترتيبه بين إخوته<select name="at">${sibs.map((s, i) => `<option value="${i}"${i === at ? ' selected' : ''}>${i + 1}${i === at ? ' (الحالي)' : ' · مكان ' + esc(small(s))}</option>`).join('')}</select></label>
      <label class="w">الأب: <b id="dad">${esc(full(p.up))}</b><input id="who" placeholder="للنقل إلى أب آخر، اكتب اسمه أو رقمه" autocomplete="off"></label><div class="picks w" id="picks"></div></div></details>` : ''}
    <button type="button" class="main w" id="save">احفظ</button>
    ${p === root ? '' : `<button type="button" class="del w" id="del">احذف من الشجرة</button>`}`);
  $('#file').addEventListener('change', async e => {
    try {
      const im = await createImageBitmap(e.target.files[0], {imageOrientation: 'from-image'}), s = Math.min(im.width, im.height), c = document.createElement('canvas'); c.width = c.height = 280;
      c.getContext('2d').drawImage(im, (im.width - s) / 2, (im.height - s) * .35, s, s, 0, 0, 280, 280); ph = c.toDataURL('image/jpeg', .8); $('#noph').hidden = false; toast('الصورة جاهزة، اضغط احفظ');
    } catch (x) { toast('لم تُفتح الصورة. جرّب صورة JPG أو PNG.'); }
  });
  $('#noph').addEventListener('click', () => { ph = ''; $('#noph').hidden = true; });
  $('#who')?.addEventListener('input', e => {
    const no = kin(p); $('#picks').innerHTML = search(e.target.value, x => !no.has(x.id) && x.g === 'm').slice(0, 6).map(x => `<button type="button" data-pick="${x.id}">${esc(label(x))}<small>${esc(full(x))} · رقم ${x.id}</small></button>`).join('');
  });
  $('#picks')?.addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if (!b) return; father = byId.get(+b.dataset.pick); $('#dad').textContent = full(father); $('#picks').innerHTML = ''; $('#who').value = ''; });
  $('#save').addEventListener('click', () => {
    const n = {}; for (const k of ['n', 'k', 'q', 'b', 'c', 'm', 's', 'fa']) if (f[k]) n[k] = tidy(f[k].value);
    n.o = f.o.value.trim(); n.d = f.d.checked ? 1 : 0; n.g = f.g ? f.g.value || p.g : p.g; n.ph = ph;
    if (n.n && !p.n && n.q === (p.q || '')) n.q = '';               // the unread name has just been supplied
    const diff = Object.keys(n).filter(k => (n[k] || '') !== (p[k] || '')), moved = father !== p.up, place = f.at && +f.at.value !== at && !moved;
    if (!diff.length && !moved && !place) return dlg.close();
    const what = [diff.includes('n') && `الاسم من «${p.n || 'غير مسجل'}» إلى «${n.n || 'غير مسجل'}»`, diff.some(k => k !== 'n') && 'البيانات', moved && `نقله إلى ${nameId(father)}`, place && 'الترتيب'].filter(Boolean).join('، ');
    dlg.close();
    edit(`تعديل ${nameId(p)}: ${what}`, () => {
      const r = rec(p.id); diff.forEach(k => n[k] || k === 'n' || k === 'g' ? r[k] = n[k] : delete r[k]);
      if (moved) { r.p = father.id; T.people.splice(T.people.indexOf(r), 1); T.people.push(r); open.add(father.id); }
      if (place) { const order = sibs.map(s => rec(s.id)), slots = order.map(x => T.people.indexOf(x)); order.splice(+f.at.value, 0, order.splice(at, 1)[0]); slots.forEach((i, j) => T.people[i] = order[j]); }
    }); toast('حُفظ في هذا الجهاز. اضغط انشر ليظهر للجميع.');
  });
  $('#del')?.addEventListener('click', () => ask(`حذف ${esc(label(p))}؟`, p.desc ? `سيُحذف معه ${persons(p.desc)} من ذريته. يمكنك التراجع قبل النشر.` : 'يمكنك التراجع قبل النشر.', 'احذف', () => {
    const ids = kin(p), up = p.up.id; edit(`حذف ${nameId(p)}${p.desc ? ` مع ${persons(p.desc)} من ذريته` : ''}`, () => { T.people = T.people.filter(x => !ids.has(x.id)); }); openPerson(up);
  }, true));
}

/* ================= owner: publishing ================= */
const api = p => `https://api.github.com/repos/${A.repo}/${p}`;
async function gh(path, o = {}) {
  const r = await fetch(api(path), {cache: 'no-store', ...o, headers: {Accept: 'application/vnd.github+json', ...o.headers, Authorization: 'Bearer ' + A.token}});
  if (!r.ok) throw Object.assign(Error('github ' + r.status), {status: r.status}); return r;
}
const rawBox = async ref => (await gh('contents/data.json?ref=' + ref, {headers: {Accept: 'application/vnd.github.raw+json'}})).json();
async function live() {
  const j = await (await gh('contents/data.json?ref=main', {headers: {Accept: 'application/vnd.github.object+json'}})).json();
  return {sha: j.sha, box: j.content ? JSON.parse(new TextDecoder().decode(un64(j.content))) : await rawBox('main')};
}
const fingerprint = async (t, a) => a ? to64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([t.title, t.contact, t.phone, t.people, a.codes]))))) : '';
async function packed(rev) { T.rev = rev; T.updated = today(); return seal(T, A, BOX.salt, BOX.iter); }
async function published(b) {
  from = await fingerprint(T, A);
  BOX = b; base = b.rev; log = []; undo = []; clean = JSON.stringify({T, A}); mem(DRAFT, null);
  if (A.keys.owner !== to64(RAW)) { RAW = un64(A.keys.owner); mem(KEY, A.keys.owner); }
  refresh();
}
async function publish(over) {
  const b = $('#send'); b.disabled = true; b.textContent = 'جاري النشر…';
  try {
    const now = await live();
    if (now.box.rev !== base && !over) return ask('نُشرت نسخة أحدث من جهاز آخر', 'إذا تابعت ستحل نسختك محل تلك النسخة. وتبقى النسخة الأخرى محفوظة في «النسخ السابقة».', 'انشر نسختي', () => { review(); publish(true); }, true);
    const box = await packed(now.box.rev + 1), body = {message: 'Update the tree', content: to64(new TextEncoder().encode(JSON.stringify(box))), sha: now.sha, branch: 'main', committer: {name: 'alsalem-tree', email: A.mail}};
    await gh('contents/data.json', {method: 'PUT', body: JSON.stringify(body)});
    await published(box); dlg.close(); toast('نُشرت التعديلات. تظهر للجميع خلال دقيقتين تقريباً.', 5000);
  } catch (e) {
    console.error(e); T.rev = base;
    const m = [401, 403, 404].includes(e.status) ? 'توقفت صلاحية النشر. تعديلاتك محفوظة في هذا الجهاز. اطلب ممن جهّز الموقع تجديدها.' : e.status === 409 ? 'تغيّر الملف أثناء النشر. اضغط انشر مرة أخرى.' : 'لم يكتمل النشر. تعديلاتك محفوظة في هذا الجهاز. تأكد من الاتصال وحاول مرة أخرى.';
    if ($('#pmsg')) { $('#pmsg').textContent = m; b.disabled = false; b.textContent = 'انشر الآن'; } else toast(m, 6000);
  }
}
function save(name, data, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], {type})); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); }
function review() {
  const list = `<ul class="log w">${log.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`, drop = '<button type="button" class="del w" id="drop">تجاهل كل التعديلات</button>';
  if (A.token) { sheet('نشر التعديلات', 'بعد النشر يراها كل من عنده الرابط والرمز.', `${list}<p class="w note" id="pmsg" role="alert"></p><button type="button" class="main w" id="send">انشر الآن</button>${drop}`); $('#send').addEventListener('click', () => publish()); }
  else {
    sheet('إرسال التعديلات', 'النشر المباشر لم يُفعّل بعد. نزّل ملف التعديلات وأرسله إلى من جهّز لك الموقع ليضعه فيه. الملف مشفّر.', `${list}<button type="button" class="main w" id="send">نزّل ملف التعديلات</button>${drop}`);
    $('#send').addEventListener('click', async () => { const b = await packed(base + 1); T.rev = base; save('data.json', JSON.stringify(b), 'application/json'); toast('نزل الملف data.json. أرسله كما هو.', 5000); });
  }
  $('#drop').addEventListener('click', () => ask('تجاهل كل التعديلات؟', 'ترجع الشجرة إلى آخر نسخة منشورة.', 'تجاهلها', () => { const s = JSON.parse(clean); T = s.T; A = s.A; log = []; undo = []; refresh(); }, true));
}

/* ================= owner: the management page ================= */
const site = () => location.origin + location.pathname;
const invite = role => `${T.title}\n${site()}\nالرمز:\n${A.codes[role]}`;
function adminPage() {
  const asks = P.filter(p => p.q || !p.n), codeCard = (role, h, t, share) => `<div class="cardx"><h4>${h}</h4><p>${t}</p><div class="code">${four(A.codes[role])}</div><div class="two">${share ? `<button class="second" data-do="invite" data-arg="${role}">انسخ الدعوة</button>` : ''}<button class="txt" data-do="recode" data-arg="${role}">أصدر رمزاً جديداً</button></div></div>`;
  return `<div class="adm"><h2>إدارة الشجرة</h2><p>كل ما هنا يظهر لك وحدك.</p>
  <section class="sec"><h3>النشر</h3><div class="cardx">${A.token ? '<div class="ok">النشر المباشر مفعّل</div><p>عدّل من صفحة أي شخص، ثم اضغط «انشر» مرة واحدة لكل تعديلاتك.</p><button class="second" data-do="versions">النسخ السابقة</button>' : '<div class="wait">النشر المباشر لم يُفعّل بعد</div><p>تستطيع التعديل الآن. تُحفظ تعديلاتك في هذا الجهاز، وتنزّلها ملفاً لمن جهّز الموقع حتى يُفعَّل النشر.</p>'}</div></section>
  ${asks.length ? `<section class="sec"><h3>أسماء تحتاج تأكيداً<small>${asks.length}</small></h3><div class="rows">${asks.map(p => `<button class="row${isF(p) ? ' f' : ''}" style="--c:${p.color}" ${go(p)}>${face(p, 'dot')}<span class="t"><b>${esc(label(p))}</b><small>${esc((p.up ? joint(p).trim() + ' ' + brief(p.up) + '. ' : '') + (p.q || ''))}</small></span><span class="num">${p.id}</span></button>`).join('')}</div></section>` : ''}
  <section class="sec"><h3>من يفتح الشجرة</h3>
    ${codeCard('family', 'رمز الأسرة', 'يعرض كل الأسماء، بلا تعديل.', 1)}${codeCard('guest', 'رمز الضيوف', 'تظهر النساء باسم «كريمة»، بلا تعديل.', 1)}${codeCard('owner', 'رمز الإدارة', 'من عنده هذا الرمز يعدّل ويحذف وينشر. لا ترسله إلا لمن يشاركك الإدارة.')}</section>
  <section class="sec"><h3>عن الشجرة</h3><div class="cardx"><label>العنوان<input id="s-title" value="${esc(T.title)}"></label><label>من يستقبل ملاحظات الأسرة<input id="s-contact" value="${esc(T.contact)}" placeholder="الاسم"></label><label>رقم الواتساب لاستقبالها<input id="s-phone" inputmode="tel" dir="ltr" value="${esc(T.phone)}" placeholder="05xxxxxxxx"></label><button class="second" data-do="about">احفظ</button></div></section>
  <section class="sec"><h3>نسخ وملفات</h3><div class="cardx"><p>تُبنى من آخر تعديلاتك. تُفتح في نافذة جديدة، ومنها اختر «حفظ كملف PDF». الأفضل من اللابتوب.</p><div class="two"><button class="second" data-do="pdf" data-arg="family">PDF للأسرة</button><button class="second" data-do="pdf" data-arg="guest">PDF عامة</button><button class="second" data-do="poster">لوحة كبيرة</button><button class="second" data-do="csv">السجل لـExcel</button></div></div></section>
  <div class="foot"><span>آخر تحديث ${esc(T.updated)}</span><button id="out">خروج</button></div></div>`;
}
const actions = {
  undo() { const s = JSON.parse(undo.pop()); T = s.T; A = s.A; log = s.log; refresh(); toast('تراجعنا عن آخر تعديل'); },
  review,
  invite: role => copy(invite(role), 'نُسخت الدعوة. الصقها في الواتساب.'),
  recode: role => ask('إصدار رمز جديد؟', 'يتوقف الرمز الحالي بعد النشر، ويحتاج كل من يستخدمه إلى الرمز الجديد.', 'أصدر رمزاً جديداً', async () => {
    const code = newCode(), key = to64(await derive(code, BOX.salt, BOX.iter)), name = {family: 'الأسرة', guest: 'الضيوف', owner: 'الإدارة'}[role];
    edit(`رمز جديد: ${name}`, () => { A.codes[role] = code; A.keys[role] = key; }); toast('الرمز الجديد يعمل بعد النشر. احفظه الآن.', 5000);
  }),
  about() {
    const n = {title: tidy($('#s-title').value) || T.title, contact: tidy($('#s-contact').value), phone: tidy($('#s-phone').value)};
    if (['title', 'contact', 'phone'].every(k => n[k] === T[k])) return toast('لا يوجد تغيير');
    edit('تعديل بيانات الشجرة', () => Object.assign(T, n)); toast('حُفظ. اضغط انشر ليظهر للجميع.');
  },
  poster() {
    const f = sheet('اللوحة الكبيرة', 'ورقة واحدة فيها كل الأسماء. اختر لونها.', '<button type="button" class="second w" data-p="poster" style="background:#fff;color:#17263c">فاتحة، للطباعة</button><button type="button" class="second w" data-p="night" style="background:#17263c;color:#f3efe9;border-color:#5d7796">غامقة، للعرض والإرسال</button>');
    f.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) { dlg.close(); actions.pdf(b.dataset.p); } });
  },
  pdf(kind) {
    const w = window.open('', '_blank'); if (!w) return toast('المتصفح منع النافذة. اسمح بالنوافذ المنبثقة ثم حاول.');
    const t = {...T, updated: today()}; w.document.write(kind === 'poster' || kind === 'night' ? poster(t, {dark: kind === 'night'}) : book(t, {guest: kind === 'guest'})); w.document.close();
    w.document.title = `${T.title} - ${{family: 'نسخة الأسرة', guest: 'نسخة عامة', poster: 'لوحة كبيرة', night: 'لوحة كبيرة غامقة'}[kind]} - ${t.updated}`;   // the name the saved file gets
    setTimeout(async () => { try { await w.document.fonts.ready; } catch (e) {} w.focus(); w.print(); }, 1200);
  },
  csv() {
    const c = v => /[",\n]/.test(v = String(v ?? '')) ? `"${v.replace(/"/g, '""')}"` : v;
    const rows = P.map(p => [p.id, p.n, full(p), p.g === 'm' ? 'ذكر' : p.g === 'f' ? 'أنثى' : '', p.gen, p.br ? brief(p.br) : '', p.up?.id, p.up ? brief(p.up) : '', p.k, p.d ? 'متوفى' : '', p.b, p.c, p.m, p.s, p.q]);
    save('سجل ' + T.title + '.csv', '\ufeff' + [['الرقم', 'الاسم', 'الاسم الكامل', 'الجنس', 'الجيل', 'الفرع', 'رقم الأب', 'اسم الأب', 'الكنية', 'الحالة', 'سنة الميلاد', 'مكان الإقامة', 'الأم', 'الزوج أو الزوجة', 'يحتاج تأكيداً'], ...rows].map(r => r.map(c).join(',')).join('\r\n'), 'text/csv');
  },
  async versions() {
    const f = sheet('النسخ السابقة', 'اختر نسخة لتراجعها. لا يتغير شيء عند الناس حتى تضغط انشر.', '<div class="picks w" id="vers">جاري التحميل…</div>');
    try {
      const list = await (await gh('commits?path=data.json&per_page=20')).json();
      $('#vers').innerHTML = list.map((c, i) => { const d = new Date(c.commit.committer.date); return `<button type="button" data-sha="${esc(c.sha)}">${i ? '' : 'المنشورة الآن · '}${today(d)}<small>الساعة ${d.toLocaleTimeString('ar-SA-u-nu-latn', {hour: 'numeric', minute: '2-digit'})}</small></button>`; }).join('');
      f.addEventListener('click', async e => {
        const b = e.target.closest('[data-sha]'); if (!b) return; const old = await unseal(await rawBox(b.dataset.sha), RAW).catch(() => null);
        if (!old) return toast('هذه النسخة محفوظة برمز إدارة قديم، ولا تُفتح بالرمز الحالي.', 5000);
        dlg.close(); edit('الرجوع إلى نسخة ' + old.tree.updated, () => { const next = Math.max(T.next, old.tree.next); T = {...old.tree, rev: base, next}; }); openPerson(root.id); toast('فُتحت النسخة القديمة. راجعها ثم انشر.', 5000);
      });
    } catch (e) { $('#vers').textContent = 'تعذّر تحميل النسخ. حاول مرة أخرى.'; }
  }
};

/* ================= start ================= */
async function start(d, raw) {
  RAW = raw; mode = d.mode;
  if (d.admin?.token) {                             // the owner starts from the newest version, even before the site has caught up
    A = d.admin;
    try { const b = await Promise.race([rawBox('main'), new Promise((_, no) => setTimeout(no, 5000))]); if (b.rev > BOX.rev) { const n = await unseal(b, raw); if (n) { d = n; BOX = b; } } } catch (e) {}
  }
  T = d.tree; A = d.admin || null; base = T.rev; clean = JSON.stringify({T, A});
  $('nav [data-v=admin]').hidden = !owner();
  let back = null;
  if (owner() && mem(DRAFT)) try { back = await dec(JSON.parse(mem(DRAFT)), raw); } catch (e) { mem(DRAFT, null); }
  from = await fingerprint(T, A);                         // compare what is written, not version numbers: turning on publishing also makes a new version
  if (back && await fingerprint(back.T, back.A) === from) { back = null; mem(DRAFT, null); }
  const same = back && back.from === from;
  if (same) { T = back.T; A = {...back.A, token: A.token, repo: A.repo, mail: A.mail}; log = back.log; }
  setTitle(T.title); model(); $('#app').hidden = false; dispatchEvent(new CustomEvent('opened', {detail: mode}));      // for the counter
  firstOpen(); cur = root; bar();
  lastHash = null; route(); addEventListener('hashchange', route);
  await unveil();
  if (back && !same) ask('عندك تعديلات قديمة لم تُنشر', `نُشرت نسخة أحدث بعدها. التعديلات: ${back.log.map(esc).join('؛ ')}`, 'احذف القديمة وابدأ من الأحدث', () => mem(DRAFT, null));
  else if (back) toast('رجعت تعديلاتك التي لم تُنشر');
}
(async () => {
  const k = mem(KEY), form = () => { delete doc.dataset.known; working(false); };      // a returning visitor sees the drawing only, then the tree
  if (!k || !self.crypto?.subtle) return form();
  working(true); since = 0;
  try { await boxReady; const raw = un64(k), d = await unseal(BOX, raw); if (d) return await start(d, raw); mem(KEY, null); } catch (e) { console.error(e); }
  form();
})();
}
