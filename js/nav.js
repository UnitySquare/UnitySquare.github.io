// Highlights the menu item for the section on screen
export function initNav() {
  const navLinks = [...document.querySelectorAll('.links a')];
  // Every section in page order, also those without a menu item (#faq): while one of those is on screen nothing is highlighted
  const sections = [...document.querySelectorAll('main > section[id]')];
  function setActive(id) { navLinks.forEach(a => id && a.hash === '#' + id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); }
  let locked = false, unlockTimer;
  const unlockIn = ms => { clearTimeout(unlockTimer); unlockTimer = setTimeout(() => { locked = false; }, ms); };
  navLinks.forEach(a => a.addEventListener('click', () => { locked = true; setActive(a.hash.slice(1)); unlockIn(1000); }));
  function markActive() {
    if (locked) { unlockIn(150); return; }
    const line = innerHeight * 0.35; let at = null;
    sections.forEach(s => { if (s.getBoundingClientRect().top <= line) at = s; });
    if (innerHeight + scrollY >= document.body.scrollHeight - 4) at = sections[sections.length - 1];
    setActive(at && at.id);
  }
  addEventListener('scroll', markActive, { passive: true }); addEventListener('resize', markActive); markActive();
}
