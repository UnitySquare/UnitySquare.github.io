// Clicking a game title plays the full clip in an on-page player
export function initLightbox() {
  const box = document.getElementById('lightbox'), vid = document.getElementById('lbVideo');
  const title = document.getElementById('lbTitle'), fail = document.getElementById('lbFail'), drive = document.getElementById('lbDrive');
  const closeBtn = document.getElementById('lbClose');
  // The page is the only list of clips: the reel link names the full video, its list item holds the poster
  const reelLink = n => document.querySelector(`.reel-list a[data-video="${n}"]`);
  const shape = r => vid.style.setProperty('--r', r); // width / height, sizes the player in css/components.css
  let lastFocus = null, shown = false, timer = 0, resume = [];
  function open(reel, link) {
    clearTimeout(timer); // reopened while the last clip was still fading out
    shown = true; lastFocus = link;
    const clip = reel.closest('li').querySelector('.inline-vid');
    const t = link.querySelector('.t'); title.textContent = (t ? t.firstChild.textContent : link.textContent).trim();
    drive.href = link.href; fail.hidden = true; vid.hidden = false;
    document.getElementById('cursorCard').classList.remove('show');
    resume = [...document.querySelectorAll('.inline-vid')].filter(v => !v.paused); resume.forEach(v => v.pause());
    box.hidden = false; requestAnimationFrame(() => box.classList.toggle('open', shown));
    document.documentElement.style.overflow = 'hidden';
    shape(clip.dataset.ratio || (clip.classList.contains('tall') ? '420 / 718' : '16 / 9')); // a good guess until the video tells its real size
    vid.poster = clip.poster; vid.src = reel.dataset.full; vid.currentTime = 0;
    vid.play().catch(() => {});
    closeBtn.focus();
  }
  function close() {
    if (!shown) return;
    shown = false; box.classList.remove('open'); vid.pause();
    timer = setTimeout(() => { box.hidden = true; vid.removeAttribute('src'); vid.load(); }, 250);
    document.documentElement.style.overflow = '';
    // Turning the phone can move a clip off screen meanwhile; js/video-preview.js plays that one when it is seen again
    resume.forEach(v => { const r = v.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) v.play().catch(() => {}); }); resume = [];
    if (lastFocus) lastFocus.focus({ preventScroll: true });
  }
  vid.addEventListener('loadedmetadata', () => { if (vid.videoWidth) shape(`${vid.videoWidth} / ${vid.videoHeight}`); });
  vid.addEventListener('error', () => { if (!box.hidden) { vid.hidden = true; fail.hidden = false; } });
  document.querySelectorAll('.reel-list a[data-video]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); open(a, a); }));
  document.querySelectorAll('[data-play-video]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); open(reelLink(a.dataset.playVideo), a); }));
  document.querySelectorAll('.inline-vid').forEach(v => v.addEventListener('click', () => { const a = v.closest('li').querySelector('a[data-video]'); open(a, a); }));
  closeBtn.addEventListener('click', close);
  // The dark space beside the clip belongs to .lb-inner. Close on it too, but not when a drag on the seek bar ends there.
  let pressed = null;
  box.addEventListener('pointerdown', e => { pressed = e.target; });
  box.addEventListener('click', e => { if (e.target === box || (e.target === pressed && e.target.matches('.lb-inner'))) close(); });
  addEventListener('keydown', e => {
    if (box.hidden) return;
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') { // keep focus inside the dialog
      const f = [closeBtn, vid, drive].filter(el => !el.hidden && !el.closest('[hidden]'));
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  });
}
