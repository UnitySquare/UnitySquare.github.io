// Service worker: makes the site installable and keeps the main pages readable offline.
// Same-origin requests go to the network first (skipping the browser's 10-minute cache) so every deploy shows up
// right away, and fall back to the cached copy when offline or when the network is slow.
// The Unity game and videos are left alone.
const VERSION = 'v4';
const CACHE = `unitdice-${VERSION}`;
const FONT_CACHE = 'unitdice-fonts';
const WAIT = 3000;        // how long a page waits for the network when a cached copy is at hand
const SLOW_FOR = 30000;   // after one slow answer, use cached copies at once for this long
let slowUntil = 0;

const SHELL = [
  '/', '/ko/', '/privacy/',
  '/css/base.css', '/css/layout.css', '/css/hero-styles.css', '/css/components.css',
  '/css/responsive.css', '/css/motion.css', '/css/chat.css',
  '/js/main.js', '/js/chat.js', '/js/hero-canvas.js', '/js/headline.js', '/js/dice.js', '/js/i18n.js',
  '/js/effects.js', '/js/video-preview.js', '/js/lightbox.js', '/js/nav.js', '/js/mail.js', '/js/install.js', '/js/env.js',
  '/js/scenes/util.js', '/js/scenes/flow.js', '/js/scenes/horizon.js', '/js/scenes/neural.js',
  '/js/scenes/orbit.js', '/js/scenes/terminal.js', '/js/scenes/waves.js',
  '/images/favicon.svg', '/icons/icon-192.png', '/icons/icon-512.png', '/logo.png'
];

// Big or self-contained parts that should always come straight from the network
const SKIP = [/^\/game\//, /^\/videos\//, /^\/delivery\//];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      // 'reload' skips the browser's 10-minute cache, which could still hold files from before this deploy
      .then(cache => Promise.all(SHELL.map(url => cache.add(new Request(url, { cache: 'reload' })).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== FONT_CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Google Fonts rarely change: serve from cache, refresh in the background
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(staleWhileRevalidate(req, FONT_CACHE));
    return;
  }

  if (url.origin !== self.location.origin) return;
  if (SKIP.some(re => re.test(url.pathname))) return;
  if (req.headers.has('range')) return;

  event.respondWith(networkFirst(req, fetchAndSave(event)));
});

// GitHub Pages lets browsers reuse files for 10 minutes, so after a deploy a phone could keep the old CSS/JS.
// Always ask the server whether a file changed (an unchanged file costs only a short "not modified" reply).
function fetchFresh(req) {
  if (req.mode !== 'navigate') return fetch(new Request(req, { cache: 'no-cache' }));
  // A page request can't be copied with new options, so fetch its URL; hand any redirect (e.g. /ko → /ko/) back to the browser.
  return fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' })
    .then(res => (res.redirected ? Response.redirect(res.url, 302) : res));
}

// Every good answer updates the cache. waitUntil keeps the worker alive for one that comes after the page got its cached copy.
function fetchAndSave(event) {
  const fresh = fetchFresh(event.request);
  event.waitUntil(fresh.then(async res => {
    if (!res.ok || res.type !== 'basic') return;
    const copy = res.clone();                       // before the page starts reading the answer
    await (await caches.open(CACHE)).put(event.request, copy);
  }).catch(() => {}));
  return fresh;
}

// A page is saved under the address it was opened with (/?utm=... too): prefer the exact one, then the plain one, then any.
async function savedCopy(cache, req) {
  const hit = await cache.match(req);
  if (hit || req.mode !== 'navigate') return hit;
  return await cache.match(new URL(req.url).pathname) || cache.match(req, { ignoreSearch: true });
}

async function networkFirst(req, fresh) {
  const cache = await caches.open(CACHE);
  const hit = await savedCopy(cache, req);
  if (hit) {
    if (Date.now() < slowUntil) return hit;
    // Only the page itself is timed. Its CSS and JS then follow the same choice, so one visit never mixes old and new files.
    if (req.mode !== 'navigate') return fresh.catch(() => hit);
    const late = new Promise(done => setTimeout(done, WAIT));
    const res = await Promise.race([fresh.catch(() => hit), late]);
    if (res) return res;
    slowUntil = Date.now() + SLOW_FOR;
    return hit;
  }
  try {
    return await fresh;
  } catch (err) {
    if (req.mode === 'navigate') {
      const home = new URL(req.url).pathname.startsWith('/ko') ? '/ko/' : '/';
      const fallback = await cache.match(home);
      if (fallback) return fallback;
    }
    throw err;
  }
}

async function staleWhileRevalidate(req, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  const fresh = fetch(req).then(res => {
    if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
    return res;
  }).catch(() => hit);
  return hit || fresh;
}
