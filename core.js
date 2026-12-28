/* Shared by the website and by the local build (Node). This file carries no names.
   A tree is {rev, title, contact, phone, updated, next, people:[{id, p:father's id, n:name, g:'m'|'f'|'', ...}]}.
   Optional per person: k kunya, d deceased, b birth year, c city, m mother, s spouse, o bio, ph photo, q point to confirm, fa father's name (children of daughters). */
(function (root) {
'use strict';
const GEN = ['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر', 'الحادي عشر', 'الثاني عشر'].map(x => x && 'الجيل ' + x);
const FOUNDER = '#2b4568', BRANCH = ['#1f6f78', '#6b5b95', '#ad5328', '#2f5da8', '#7a6a1c', '#9a3f5f', '#3d7a4a', '#5a5f6b'];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const count = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : n % 100 >= 3 && n % 100 <= 10 ? n + ' ' + few : n + ' ' + many;
const persons = n => count(n, 'شخص واحد', 'شخصان', 'أشخاص', 'شخصاً');

/* ---------- model: plain records -> linked people ---------- */
function link(t) {
  const P = t.people.map(p => ({...p, kids: []})), by = new Map(P.map(p => [p.id, p]));
  let top = null;
  P.forEach(p => { p.up = by.get(p.p) || null; p.up ? p.up.kids.push(p) : top ??= p; });
  let fork = top; while (fork.kids.length === 1) fork = fork.kids[0];          // branches start at the first father with several children
  (function walk(p, gen, br) {
    p.gen = gen; p.br = br; p.color = br ? BRANCH[fork.kids.indexOf(br) % BRANCH.length] : FOUNDER;
    p.desc = 0; p.kids.forEach(k => { walk(k, gen + 1, p === fork ? k : br); p.desc += 1 + k.desc; });
  })(top, 1, null);
  return {P: P.filter(p => p.gen), by, top, fork};
}
const isF = p => p.g === 'f';
const label = p => p.h ? 'كريمة' : p.n || (p.g === 'f' ? 'لم يُسجَّل اسمها' : 'لم يُسجَّل اسمه');
const brief = p => p.h ? 'كريمة' : p.n || '؟';
const joint = p => isF(p) ? ' بنت ' : p.up && isF(p.up) ? ' ابن ' : ' بن ';
const full = p => { let s = label(p); for (let a = p; a.up; a = a.up) s += joint(a) + brief(a.up); return s; };
const kidsTxt = p => {
  const d = p.kids.filter(isF).length, s = p.kids.length - d;
  return [s && count(s, 'ابن واحد', 'ابنان', 'أبناء', 'ابناً'), d && count(d, 'بنت واحدة', 'بنتان', 'بنات', 'بنتاً')].filter(Boolean).join(' و');
};

/* ---------- the public copy: no woman's name, not even inside a kunya ---------- */
function guestCopy(t) {
  const girls = new Map();
  t.people.forEach(p => { if (p.g !== 'm' && p.n) girls.set(p.p, [...(girls.get(p.p) || []), p.n]); });
  return {rev: t.rev, title: t.title, updated: t.updated, people: t.people.map(p => {
    const q = {id: p.id, p: p.p, g: p.g}; if (p.d) q.d = 1;
    if (p.g !== 'm') { q.h = 1; if (!p.g) { delete q.h; q.n = ''; } return q; }
    q.n = p.n; if (p.fa) q.fa = p.fa;
    if (p.k && !(girls.get(p.id) || []).some(n => p.k.includes(n))) q.k = p.k;
    return q;
  })};
}
const familyCopy = ({next, ...t}) => t;

/* ---------- encryption: each code opens its own copy ---------- */
const to64 = b => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
const un64 = s => Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0));
const aes = (raw, use) => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, [use]);
async function derive(code, salt, iter) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt: un64(salt), iterations: iter}, k, 256));
}
async function enc(obj, raw) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({name: 'AES-GCM', iv}, await aes(raw, 'encrypt'), new TextEncoder().encode(JSON.stringify(obj)));
  return {iv: to64(iv), ct: to64(new Uint8Array(ct))};
}
const dec = async (s, raw) => JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name: 'AES-GCM', iv: un64(s.iv)}, await aes(raw, 'decrypt'), un64(s.ct))));
/** admin = {repo, token, codes:{owner,family,guest}, keys:{owner,family,guest} (base64)}; it travels only in the owner's copy. */
async function seal(t, admin, salt, iter) {
  const guest = guestCopy(t);
  if (guest.people.some(p => p.g !== 'm' && p.n)) throw Error('a name leaked into the public copy');
  return {v: 1, rev: t.rev, title: t.title, salt, iter, slots: [
    await enc({mode: 'owner', tree: t, admin}, un64(admin.keys.owner)),
    await enc({mode: 'family', tree: familyCopy(t)}, un64(admin.keys.family)),
    await enc({mode: 'guest', tree: guest}, un64(admin.keys.guest))]};
}
async function unseal(box, raw) { for (const s of box.slots) try { return await dec(s, raw); } catch (e) {} return null; }
function newCode() {                                                            // 12 digits, evenly spread
  let s = ''; while (s.length < 12) for (const b of crypto.getRandomValues(new Uint8Array(24))) if (b < 250 && s.length < 12) s += b % 10;
  return s;
}
const MONTHS = 'يناير فبراير مارس أبريل مايو يونيو يوليو أغسطس سبتمبر أكتوبر نوفمبر ديسمبر'.split(' ');
const today = (d = new Date()) => `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;

/* ---------- radial layout: every name on a rim gets the same length of arc, whatever its ring ---------- */
function radial(top) {
  let a = 0, rings = 0;
  (function walk(p, d) {
    rings = Math.max(rings, d);
    if (!p.kids.length) { const w = 1 / Math.max(d, 1); p.a = a + w / 2; a += w; return; }
    const pad = d === 1 ? .22 : d === 0 ? 0 : .35 / (d + 1);
    a += pad; p.kids.forEach(k => walk(k, d + 1)); a += pad;
    p.a = (p.kids[0].a + p.kids.at(-1).a) / 2;
  })(top, 0);
  const total = a, turn = -Math.PI / 2;
  (function walk(p) { p.a = p.a / total * 2 * Math.PI + turn; p.kids.forEach(walk); })(top);
  return {rings, arc: ring => ring * 2 * Math.PI / total};                      // arc length per name for a ring spacing
}
const polar = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
const f2 = q => q.map(v => v.toFixed(2)).join(',');
const curve = (r, a, R, A) => { const m = (r + R) / 2; return r ? `M${f2(polar(r, a))}C${f2(polar(m, a))} ${f2(polar(m, A))} ${f2(polar(R, A))}` : `M0,0L${f2(polar(R, A))}`; };
const frame = (P, spot, pad) => {                                                // the drawing is rarely round, so crop to what is drawn
  const q = P.map(spot), xs = q.map(v => v[0]), ys = q.map(v => v[1]), x = Math.min(...xs) - pad, y = Math.min(...ys) - pad;
  return [x, y, Math.max(...xs) + pad - x, Math.max(...ys) + pad - y].map(v => v.toFixed(0)).join(' ');
};
/** The shape of the family without any name: lock screen, PDF cover, icons. Each generation is a group with its number in --i, which times
    the growth on the lock screen. `centred` puts the founder in the middle, so the drawing can turn around him. */
function art(t, centred) {
  const {P, top} = link(t), R = 100, lines = [], dots = []; radial(top);
  const at = p => polar((p.gen - 1) * R, p.a), whole = d => d.replace(/-?\d+\.\d+/g, v => Math.round(v)), groups = a => a.map((g, i) => `<g style="--i:${i}">${g}</g>`).join('');
  P.forEach(p => {
    const i = p.gen - 1, [x, y] = at(p); lines[i] ??= ''; dots[i] ??= '';
    if (p.up) lines[i] += `<path pathLength="1" d="${whole(curve((i - 1) * R, p.up.a, i * R, p.a))}"/>`;
    dots[i] += `<circle${p === top ? ' class="top"' : ''} cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${p === top ? 19 : p.kids.length ? 7 : 4.6}"/>`;
  });
  const h = (Math.max(...P.map(p => p.gen)) - 1) * R + 14;                      // the longest branch, so nothing is cut while it turns
  return `<svg viewBox="${centred ? `${-h} ${-h} ${2 * h} ${2 * h}` : frame(P, at, 16)}"><g class="ln">${groups(lines)}</g>${groups(dots)}</svg>`;
}

/* ================= PDF: book (A4) and wall poster (A1) ================= */
const COLS = 4, CARD = 41, X0 = 11, GAP = (210 - 2 * X0 - COLS * CARD) / (COLS - 1), CAP = 28, TOP = 47, SPACE = 232, MINI = 25;
const FONT = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=Aref+Ruqaa:wght@700&display=block">';
const note = p => p.d ? (isF(p) ? 'رحمها الله' : 'رحمه الله') : p.k || '';

function plan(top) {
  const stub = new Set(), blocks = [];
  const w = (p, d) => !p.kids.length || stub.has(p) || d === COLS - 1 ? 1 : p.kids.reduce((a, k) => a + w(k, d + 1), 0);
  (function open(h) {
    const later = [];
    (function mark(p, d) { if (d && p.kids.length && (d === COLS - 1 || p.kids.reduce((a, k) => a + w(k, d + 1), 0) > CAP)) { stub.add(p); later.push(p); } else p.kids.forEach(k => mark(k, d + 1)); })(h, 0);
    const ws = h.kids.map(k => w(k, 1)), total = ws.reduce((a, b) => a + b, 0), n = Math.ceil(total / CAP);
    let parts = [[]], acc = 0;
    h.kids.forEach((k, i) => { if (parts.at(-1).length && parts.length < n && acc + ws[i] / 2 > total / n * parts.length) parts.push([]); parts.at(-1).push(k); acc += ws[i]; });
    parts.forEach((items, i) => blocks.push({h, items, i, n: parts.length, w: items.reduce((a, k) => a + w(k, 1), 0)}));
    later.forEach(open);
  })(top);
  const pages = []; let used = Infinity;                                          // small households share a page
  blocks.forEach(b => {
    const need = b.w * 9.4 + MINI;
    if (used + need > SPACE + MINI) { pages.push([]); used = 0; }
    pages.at(-1).push(b); used += need;
  });
  return {pages, stub};
}

function book(t, {guest = false} = {}) {
  if (guest) t = guestCopy(t);
  const {P, top, fork} = link(t), {pages, stub} = plan(top), title = esc(t.title), who = t.contact ? esc(t.contact) : 'المسؤول عن الشجرة';
  const FIRST = guest ? 2 : 3, at = new Map(), out = [];
  pages.forEach((bs, i) => bs.forEach(b => { if (!at.has(b.h)) at.set(b.h, i + FIRST); }));
  const foot = guest ? 'نسخة عامة' : 'نسخة خاصة بالأسرة، نرجو عدم نشرها';
  const page = (body, cls = '') => out.push(`<section class="${cls}">${body}${cls === 'cover' ? '' : `<footer><span>${title}</span><span>${foot}</span><span>${esc(t.updated)} · صفحة ${out.length + 1}</span></footer>`}</section>`);

  function tree(b, y0, row) {
    const cards = [], lines = []; let y = y0, cols = 0;
    const put = (p, col, ks) => {
      cols = Math.max(cols, col);
      let yc; const ys = ks.map(k => put(k, col + 1, stub.has(k) ? [] : k.kids));
      if (ys.length) yc = (ys[0] + ys.at(-1)) / 2; else { yc = y + row / 2; y += row; }
      const s = stub.has(p) && col ? `أبناؤه في صفحة ${at.get(p)}` : note(p), h = Math.min(row - 1.1, s ? 11.6 : 9.4), tight = s && h < 9.6;
      cards.push(`<div class="card${isF(p) ? ' f' : ''}${!p.n && !p.h ? ' miss' : ''}${col ? '' : ' head'}${tight ? ' row' : ''}" style="right:${(X0 + col * (CARD + GAP)).toFixed(2)}mm;top:${(yc - h / 2).toFixed(2)}mm;height:${h.toFixed(2)}mm;--c:${p.color}"><i>${p.id}</i><span><b>${esc(label(p))}${p.q && p.n && !guest ? '<u>؟</u>' : ''}</b>${s ? `<small>${esc(s)}</small>` : ''}</span></div>`);
      const a = 210 - X0 - col * (CARD + GAP) - CARD, z = a - GAP, m = (a + z) / 2;
      ys.forEach(v => lines.push(`<path d="M${f2([a, yc])}C${f2([m, yc])} ${f2([m, v])} ${f2([z, v])}" stroke="${p.color}"/>`));
      return yc;
    };
    put(b.h, 0, b.items);
    const heads = Array.from({length: cols + 1}, (_, i) => `<div class="gen" style="right:${(X0 + i * (CARD + GAP)).toFixed(2)}mm;top:${(y0 - 7).toFixed(2)}mm">${GEN[b.h.gen + i] || ''}</div>`).join('');
    return [heads + `<svg class="links" viewBox="0 0 210 297">${lines.join('')}</svg>` + cards.join(''), y];
  }

  const men = P.filter(p => p.g === 'm').length, women = P.filter(isF).length, gens = Math.max(...P.map(p => p.gen));
  page(`<div class="art">${art(t)}</div><h1>${title}</h1><p>${persons(P.length)} في ${count(gens, 'جيل واحد', 'جيلين', 'أجيال', 'جيلاً')}</p><em>${guest ? 'نسخة عامة' : 'نسخة الأسرة'} · ${esc(t.updated)}</em>`, 'cover');

  if (!guest) {
    const miss = P.filter(p => !p.n), ask = P.filter(p => p.n && p.q);
    page(`<header><h2>قبل أن تبدأ</h2><p>هذه النسخة للاطلاع. اقرأها على مهلك، وأرسل ما تراه ناقصاً أو غير صحيح.</p></header>
<div class="flow"><div class="nums"><div><b>${P.length}</b>شخصاً</div><div><b>${gens}</b>أجيال</div><div><b>${men}</b>رجلاً</div><div><b>${women}</b>امرأة</div></div>
<h3>كيف تقرأ الصفحات</h3>
<ul><li>الأب على اليمين، وأبناؤه وبناته إلى يساره.</li><li>الرقم الممتلئ لابن، والرقم المفرّغ لبنت. وهو رقم ثابت لصاحبه.</li><li>إذا كتبنا تحت الاسم «أبناؤه في صفحة …» فانتقل إلى تلك الصفحة.</li></ul>
<h3>كيف ترسل ملاحظتك</h3>
<ul><li>اكتب الرقم ثم الملاحظة، مثل: <q>رقم (…): الاسم الصحيح (…)</q> أو <q>رقم (…): أضيفوا ابناً اسمه (…)</q></li><li>أرسلها إلى ${who}. ومن يفضّل الورق يكتب في آخر صفحة ثم يصوّرها.</li></ul>
${miss.length || ask.length ? `<h3>أسماء نحتاج تأكيدها</h3><ul>${miss.length ? `<li>لم يُقرأ الاسم: ${miss.map(p => `رقم ${p.id} (${p.g === 'f' ? 'بنت ' : 'من أبناء '}${esc(p.up ? p.up.n : '')}، صفحة ${where(p)})`).join('، ')}.</li>` : ''}${ask.length ? `<li>الاسم يحتاج مراجعة، وبجانبه علامة <u>؟</u>: ${ask.map(p => `${esc(p.n)} (${p.id})`).join('، ')}.</li>` : ''}</ul>` : ''}</div>`);
  }
  function where(p) {                                                            // the page that shows this person's card
    const i = pages.findIndex(bs => bs.some(b => { const has = (k, d) => k === p || d < COLS - 1 && !stub.has(k) && k.kids.some(x => has(x, d + 1)); return b.items.some(k => has(k, 1)); }));
    return i + FIRST;
  }

  const chain = p => { let s = ''; for (let a = p; a.up; a = a.up) s += joint(a) + brief(a.up); return s.trim(); };
  pages.forEach(bs => {
    const rows = bs.reduce((a, b) => a + b.w, 0), row = Math.min(12.6, (SPACE - (bs.length - 1) * MINI) / rows);
    let y = TOP, body = '';
    bs.forEach((b, i) => {
      const part = b.n > 1 ? ` <small>${b.i + 1} من ${b.n}</small>` : '', name = b.h === top ? (guest ? 'بداية الشجرة' : 'بداية الشجرة') : `ذرية ${esc(label(b.h))}`;
      const info = b.h === top ? `${esc(top.n)} وأبناؤه، ثم أول الفروع` : `${esc(chain(b.h))} · ${persons(b.h.desc)}`;
      if (i) { body += `<div class="mini" style="top:${(y + 5).toFixed(2)}mm;--c:${b.h.color}"><b>${name}${part}</b><span>${info}</span></div>`; y += MINI; }
      else body += `<header style="--c:${b.h.color}"><h2>${name}${part}</h2><p>${info}</p></header>`;
      const [h, end] = tree(b, y, row); body += h; y = end;
    });
    page(body);
  });
  if (!guest) page(`<header><h2>ملاحظاتي</h2><p>اكتب هنا، ثم صوّر الصفحة وأرسلها إلى ${who}.</p></header><div class="flow"><div class="me"><span>الاسم</span><span>الجوال</span></div><table><tr><th>رقم الشخص</th><th>التصحيح أو الإضافة</th></tr>${'<tr><td></td><td></td></tr>'.repeat(15)}</table></div>`);
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${title}</title>${FONT}<style>${BOOK}</style></head><body>${out.join('')}</body></html>`;
}

const BASE = `*{box-sizing:border-box}html{-webkit-print-color-adjust:exact;print-color-adjust:exact}body{margin:0;font-family:"IBM Plex Sans Arabic",sans-serif;color:#1a2230;line-height:1.6}
.art path{fill:none;stroke:#5d7796;stroke-width:1.9}.art circle{fill:#e5ad74}`;
const BOOK = `@page{size:210mm 297mm;margin:0}${BASE}
section{position:relative;width:210mm;height:297mm;overflow:hidden;break-after:page;background:#fff}section:last-child{break-after:auto}
header{position:absolute;top:10mm;right:11mm;left:11mm;padding-right:5mm;border-right:1.6mm solid var(--c,#c98549)}
h2{margin:0;font-size:24pt;line-height:1.3;font-weight:700}h2 small,.mini small{font-size:12pt;font-weight:500;color:#5b6676;margin-right:2mm}
header p{margin:0;font-size:11.5pt;color:#465163}
footer{position:absolute;bottom:6.5mm;right:11mm;left:11mm;display:flex;justify-content:space-between;font-size:8.5pt;color:#5b6676;border-top:.25mm solid #d3dae3;padding-top:1.4mm}
.cover{background:#17263c;color:#f3efe9;text-align:center}.cover .art{position:absolute;top:18mm;right:13mm;width:184mm;height:184mm}
.cover h1{position:absolute;top:207mm;width:100%;margin:0;font:700 50pt/1.35 "Aref Ruqaa",serif}.cover p{position:absolute;top:237mm;width:100%;margin:0;font-size:19pt;font-weight:500}
.cover em{position:absolute;top:252mm;right:0;left:0;font-style:normal;font-size:13pt;color:#e5ad74}
.flow{position:absolute;top:38mm;right:11mm;left:11mm;font-size:13pt}
.nums{display:flex;gap:16mm;font-size:12.5pt;color:#465163;margin:0 0 6mm}.nums b{display:block;font-size:32pt;line-height:1.1;color:#2b4568}
h3{font-size:17pt;margin:0 0 2mm;color:#2b4568}ul{margin:0 0 6mm;padding-right:7mm}li{margin-bottom:1.6mm}li::marker{color:#c98549}q{quotes:"«" "»";color:#8a4a1e;font-weight:500}
u{text-decoration:none;color:#a2451a;font-weight:700;margin-right:1mm}
.gen{position:absolute;width:${CARD}mm;font-size:9.5pt;font-weight:500;color:#5b6676;text-align:center}
.links{position:absolute;inset:0;width:210mm;height:297mm}.links path{fill:none;stroke-width:.42;stroke-opacity:.55}
.card{position:absolute;width:${CARD}mm;display:flex;align-items:center;gap:1.8mm;border:.3mm solid color-mix(in srgb,var(--c) 42%,#fff);border-radius:2.2mm;background:#fff;padding:0 1.1mm}
.card i{flex:none;min-width:9.4mm;height:5.8mm;border-radius:2.9mm;background:var(--c);color:#fff;font-style:normal;font-weight:700;font-size:9.5pt;line-height:5.8mm;text-align:center;padding:0 .8mm}
.card.f i{background:#fff;color:var(--c);border:.4mm solid var(--c);line-height:5mm;padding:0 .4mm}
.card span{display:flex;flex-direction:column;white-space:nowrap;min-width:0}.card b{font-size:12.5pt;font-weight:600;line-height:6mm}.card small{font-size:8.2pt;color:#465163;line-height:3.7mm;margin-top:-.4mm}
.card.row b{font-size:10.6pt;line-height:3.8mm}.card.row small{font-size:7.2pt;line-height:2.8mm;margin-top:0}
.card.head{background:color-mix(in srgb,var(--c) 11%,#fff);border-width:.5mm}.card.head b{font-weight:700}
.card.miss{border:.4mm dashed #c0722f;background:#fdf5ec}.card.miss b{font-size:9.6pt;font-weight:500;color:#7a3f16}
.mini{position:absolute;right:11mm;left:11mm;border-bottom:.4mm solid var(--c);padding-bottom:.6mm;display:flex;align-items:baseline;gap:4mm;white-space:nowrap}.mini b{font-size:15pt;color:var(--c)}.mini span{font-size:10.5pt;color:#465163}
.me{display:flex;gap:10mm;margin-bottom:8mm}.me span{flex:1;border-bottom:.3mm solid #8a94a3;padding-bottom:1mm;color:#465163}
table{width:100%;border-collapse:collapse;table-layout:fixed}th{text-align:right;font-size:12.5pt;background:#f8ecdf;padding:1.5mm 3mm}th:first-child{width:34mm}td{height:12mm}th,td{border:.3mm solid #c5ccd6}`;

/** One A1 sheet with every name, to be printed large or zoomed on a phone. */
function poster(t, {guest = false, dark = false} = {}) {
  if (guest) t = guestCopy(t);
  const bg = dark ? '#17263c' : '#fff', lift = c => dark ? '#' + [1, 3, 5].map(i => Math.round(parseInt(c.slice(i, i + 2), 16) * .55 + 255 * .45).toString(16)).join('') : c;   // on dark paper, lines and dots need a lighter tone of the branch colour
  const {P, top, fork} = link(t), {rings, arc} = radial(top), RING = 260 / rings, fs = Math.min(5.2, arc(RING) * .92);
  const lines = P.filter(p => p.up).map(p => `<path d="${curve((p.gen - 2) * RING, p.up.a, (p.gen - 1) * RING, p.a)}" stroke="${lift(p.color)}"/>`).join('');
  const marks = P.map(p => {
    const [x, y] = polar((p.gen - 1) * RING, p.a), c = p.color;
    if (p === top) return `<circle r="15" fill="${c}" stroke="#c98549" stroke-width="1.2"/><text text-anchor="middle" y="3" font-size="9" class="w">${esc(p.n)}</text>`;
    const deg = p.a * 180 / Math.PI, flip = Math.cos(p.a) < 0;
    if (p.kids.length || p.gen <= fork.gen + 1) {
      const s = esc(label(p)), wide = 5.6 * (.62 * s.length + 1.1) / 2 + 2, tall = 6.1;
      const level = p.gen < 5 && !P.some(o => o !== p && o !== top && [0, 5, 10].some(e => { const [u, v] = polar((o.gen - 1) * RING + (o.kids.length ? 0 : e), o.a); return Math.abs(u - x) < wide && Math.abs(v - y) < tall; }));   // large and flat only where it covers nobody
      const z = level ? 5.6 : fs * 1.08, wd = z * (.62 * s.length + 1.1), h = z * (level ? 1.45 : 1.3);
      return `<g transform="translate(${f2([x, y])}) rotate(${(level ? 0 : flip ? deg + 180 : deg).toFixed(2)})"><rect x="${-wd / 2}" y="${-h / 2}" width="${wd}" height="${h}" rx="${h / 2}" fill="${c}" stroke="${dark ? lift(c) : '#fff'}" stroke-width=".6"/><text text-anchor="middle" y="${z * .33}" font-size="${z}" class="w">${s}</text></g>`;
    }
    return `<g transform="translate(${f2([x, y])}) rotate(${(flip ? deg + 180 : deg).toFixed(2)})"><circle r="1.15" fill="${isF(p) ? bg : lift(c)}" stroke="${lift(c)}" stroke-width=".5"/><text x="${flip ? -2.3 : 2.3}" y="${fs * .33}" text-anchor="${flip ? 'end' : 'start'}" font-size="${fs.toFixed(2)}">${esc(brief(p))}</text></g>`;
  }).join('');
  const key = fork.kids.filter(b => b.kids.length).map(b => `<span><i style="background:${lift(b.color)}"></i>${isF(b) ? 'ذرية' : 'فرع'} ${esc(label(b))} <small>${b.desc + 1}</small></span>`).join('');
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${esc(t.title)}</title>${FONT}<style>@page{size:594mm 841mm;margin:0}${BASE}
body{width:594mm;height:841mm;position:relative;overflow:hidden;background:${bg}}
h1{position:absolute;top:26mm;width:100%;margin:0;text-align:center;font:700 150pt/1.3 "Aref Ruqaa",serif;color:#17263c}
.t{position:absolute;top:120mm;left:14mm;width:566mm;height:612mm}.t text{font-family:"IBM Plex Sans Arabic";font-weight:600;fill:#1a2230;direction:ltr}.t text.w{fill:#fff}.t path{fill:none;stroke-width:.6;stroke-opacity:.55}
.key{position:absolute;bottom:48mm;width:100%;display:flex;justify-content:center;gap:26mm;font-size:34pt;font-weight:600}.key i{display:inline-block;width:10mm;height:10mm;border-radius:50%;margin-left:5mm;vertical-align:-.6mm}.key small{font-weight:400;color:#5b6676;font-size:28pt}
.b{position:absolute;bottom:24mm;width:100%;text-align:center;font-size:24pt;color:#5b6676;margin:0}${dark ? '\nbody{color:#eaeef5}h1{color:#f3efe9}.t text{fill:#eaeef5}.t path{stroke-opacity:.75}.key small,.b{color:#b4c0d0}' : ''}</style></head><body><h1>${esc(t.title)}</h1>
<svg class="t" viewBox="${frame(P, p => polar((p.gen - 1) * RING + 14, p.a), 3)}">${lines}${marks}</svg><div class="key">${key}</div>
<p class="b">${persons(P.length)} · كل حلقة جيل · الدائرة المفرّغة لبنت · ${guest ? 'نسخة عامة' : 'نسخة خاصة بالأسرة'} · ${esc(t.updated)}</p></body></html>`;
}

root.Tree = {GEN, esc, count, persons, link, isF, label, brief, joint, full, kidsTxt, guestCopy, derive, seal, unseal, enc, dec, to64, un64, newCode, today, radial, polar, curve, art, book, poster, plan};
if (typeof module !== 'undefined') module.exports = root.Tree;
})(globalThis);
