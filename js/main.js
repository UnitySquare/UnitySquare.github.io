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

const hero = initHeroCanvas();
initHeadline();               // listens for language changes
initDice(hero.setScene);      // listens for language changes
initI18n();                   // sets the language, which fills in headline and dice text
initEffects();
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
