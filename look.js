/* Dark or light, and whether this device already has a key, set before the first paint. The buttons are in app.js. */
(() => { let v = null, k = null; const d = document.documentElement.dataset; try { v = localStorage.getItem('alsalem.look'); k = localStorage.getItem('alsalem.key'); } catch (e) {}
  d.theme = v || (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light'); if (k) d.known = ''; })();
