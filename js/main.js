// Entry point: wires every module together
import { initHeroCanvas } from './hero-canvas.js';
import { initHeadline } from './headline.js';
import { initDice } from './dice.js';
import { initI18n } from './i18n.js';
import { initEffects } from './effects.js';
import { initVideoPreview } from './video-preview.js';
import { initLightbox } from './lightbox.js';
import { initNav } from './nav.js';
import { initMail } from './mail.js';
import { initInstall } from './install.js';

// Text first: from here on the scroll reveal is in charge (see the 4-second fallback in the page head)
initEffects();
document.documentElement.setAttribute('data-ready', '');
initChatLoader();             // before the rest, so an error below does not take the chat with it

// The canvas is decoration, so a drawing error must not stop the rest of the page
let hero = { setScene() {} };
try { hero = initHeroCanvas(); } catch (err) { console.error(err); }
initHeadline();               // listens for language changes
initDice(hero.setScene);      // listens for language changes
initI18n();                   // sets the language, which fills in headline and dice text
initVideoPreview();
initLightbox();
initNav();
initMail();
initInstall();
document.getElementById('year').textContent = new Date().getFullYear();

// Installable app + offline copy of the main pages
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}

// Chat (js/chat.js): the biggest download on the page, so it starts only once the page has loaded and the browser is idle.
// A link that opens the chat ([data-open-chat]) brings it in at once. The round button comes with the chat itself.
function initChatLoader() {
  let ready = false, loading = null, opening = false, passing = false;

  // The chat draws itself as soon as its script runs, so its stylesheet has to be there first.
  // The page head asks for it with media="print" and switches that to "all" once it has arrived.
  const styled = () => new Promise((ok, fail) => {
    let css = document.querySelector('link[href*="@n8n/chat"]');
    if (css.media === 'all') return ok();
    if (document.readyState === 'complete') { const again = css.cloneNode(); css.replaceWith(again); css = again; }   // it failed: ask again
    css.addEventListener('load', ok); css.addEventListener('error', fail);
    window.addEventListener('load', () => css.media === 'all' ? ok() : fail());   // it may have failed before we listened
  });
  const load = () => loading = loading || styled().then(() => import('./chat.js'))
    .then(() => { ready = true; }).catch(err => { loading = null; console.error(err); });

  const whenIdle = () => window.requestIdleCallback ? requestIdleCallback(load, { timeout: 4000 }) : setTimeout(load, 2000);
  if (document.readyState === 'complete') whenIdle(); else window.addEventListener('load', whenIdle);

  document.addEventListener('click', e => {
    const link = e.target.closest('[data-open-chat]');
    if (!link || ready || passing) return;      // once loaded, js/chat.js answers these links itself
    e.preventDefault();
    if (opening) return;
    opening = true; link.setAttribute('aria-busy', 'true');
    // Someone who has moved on while waiting must not have the chat pop up over what they are doing now
    let movedOn = false;
    const note = ev => { if (!ev.target.closest?.('[data-open-chat]')) movedOn = true; };
    const signs = ['pointerdown', 'keydown', 'wheel'];
    signs.forEach(type => document.addEventListener(type, note, { capture: true, passive: true }));
    Promise.race([load(), new Promise(done => setTimeout(done, 8000))]).then(() => {
      opening = false; link.removeAttribute('aria-busy');
      signs.forEach(type => document.removeEventListener(type, note, { capture: true }));
      if (movedOn) return;
      // Repeat the click: js/chat.js opens the chat, or, if it could not load, the link goes to its own href, #contact
      passing = true; link.click(); passing = false;
    });
  });
}
