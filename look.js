/* Dark or light, set before the first paint. The buttons are in app.js. */
(() => { let v = null; try { v = localStorage.getItem('alsalem.look'); } catch (e) {} document.documentElement.dataset.theme = v || (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light'); })();
