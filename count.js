/* Visit counter: says that the page is open, on what kind of device, and that a code was accepted. It sends no name, code or visitor id. The numbers: counter/. */
'use strict';
{
const TO = 'wss://alsalem.shajara-app.workers.dev/live', KEY = 'alsalem.seen', HALF = 18e5;      // back within half an hour is the same visit
let ws = null, beat, tries = 0, left = 0, counted = false, role = null, device = null, seen = [];
try { seen = (localStorage.getItem(KEY) || '').split(' ').filter(Boolean); } catch (e) {}
const keep = k => { if (seen.includes(k)) return; seen.push(k); try { localStorage.setItem(KEY, seen.join(' ')); } catch (e) {} };

async function kind() {
  const ua = navigator.userAgent;
  if (/iPhone|iPod/.test(ua)) return 'iphone';
  if (/iPad/.test(ua) || /Macintosh/.test(ua) && navigator.maxTouchPoints > 1) return 'ipad';      // an iPad calls itself a Mac
  if (/HarmonyOS|HUAWEI|HONOR/i.test(ua)) return 'huawei';
  if (/Android/.test(ua)) {
    let m = ''; try { m = (await navigator.userAgentData.getHighEntropyValues(['model'])).model || ''; } catch (e) {}
    m = m || (ua.match(/Android [\d.]+; ([^;)]+?)(?: Build\/[^;)]*)?[;)]/) || [])[1] || '';
    if (/^(SM-|GT-|SAMSUNG|Galaxy)/i.test(m)) return 'samsung';
    if (/^[A-Z]{3}-[A-Z]{1,3}\d/.test(m)) return 'huawei';
    if (/^(Mi |Redmi|POCO|M2\d{3}|2\d{3,}[A-Z0-9]*[A-Z])/i.test(m)) return 'xiaomi';
    if (/^(CPH|OPPO)/i.test(m)) return 'oppo';
    if (/^Pixel/.test(m)) return 'pixel';
    return /SamsungBrowser/.test(ua) ? 'samsung' : 'android';
  }
  return /Macintosh/.test(ua) ? 'mac' : /Windows/.test(ua) ? 'windows' : 'other';
}

const say = o => { if (ws?.readyState === 1) ws.send(JSON.stringify(o)); }, enter = () => role && say({role, first: !seen.includes(role)});
async function join() {
  device ||= await kind(); if (ws || document.hidden) return;
  const s = ws = new WebSocket(TO);
  s.onopen = () => { say({d: device, first: !seen.includes('open'), again: counted && Date.now() - left < HALF, test: navigator.webdriver === true}); enter(); beat = setInterval(() => s.readyState === 1 && s.send('ping'), 25000); };
  s.onmessage = e => { if (e.data === 'pong') return; tries = 0; if (e.data === 'open') counted = true; keep(e.data); };      // remembered only once it was counted
  s.onclose = () => { if (ws !== s) return; ws = null; clearInterval(beat); left = Date.now(); if (++tries < 7) setTimeout(join, 1000 * 2 ** tries); };
}
function leave() { const s = ws; if (!s) return; ws = null; clearInterval(beat); left = Date.now(); s.close(1000); }
document.addEventListener('visibilitychange', () => { if (document.hidden) return leave(); tries = 0; join(); });
addEventListener('pagehide', leave); addEventListener('pageshow', e => { if (e.persisted) join(); });
addEventListener('opened', e => { role = e.detail; enter(); });
join();
}
