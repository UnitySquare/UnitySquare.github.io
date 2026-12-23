// "Install app" buttons: shown only where the site can actually be installed.
// Chrome, Edge and Android hand us an install prompt; iPhone Safari cannot, so it gets short instructions.
const COPY = {
  en: { title: 'Add to Home Screen', steps: ['Tap the Share button at the bottom of Safari.', 'Choose <b>Add to Home Screen</b>, then tap Add.'], close: 'Close' },
  ko: { title: '홈 화면에 추가하기', steps: ['사파리 아래쪽의 공유 버튼을 누르세요.', '<b>홈 화면에 추가</b>를 고르고 추가를 누르세요.'], close: '닫기' }
};

export function initInstall() {
  const spots = document.querySelectorAll('[data-install]');
  if (!spots.length) return;

  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (installed) return;

  const ua = navigator.userAgent;
  const ios = /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  // Safari itself ends with "Version/17.5 Mobile/15E148 Safari/604.1" (no Mobile/ on iPad). Browsers inside apps (KakaoTalk,
  // Naver, Instagram, Facebook, LINE, Daum) and Chrome, Edge or Firefox leave Version/ out or put their own name in there.
  const iosSafari = ios && /version\/[\d.]+ (mobile\/\w+ )?safari\/[\d.]+$/i.test(ua);
  let deferred = null;

  const show = on => spots.forEach(el => { el.hidden = !on; });

  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferred = e;
    show(true);
  });
  window.addEventListener('appinstalled', () => { deferred = null; show(false); });
  if (iosSafari) show(true);

  document.addEventListener('click', async e => {
    if (!e.target.closest('[data-install] button, button[data-install]')) return;
    if (deferred) {
      deferred.prompt();
      const { outcome } = await deferred.userChoice;
      if (outcome === 'accepted') show(false);
      deferred = null;
    } else if (iosSafari) {
      openGuide();
    }
  });
}

function openGuide() {
  const c = COPY[document.documentElement.lang === 'ko' ? 'ko' : 'en'];
  let dlg = document.getElementById('installGuide');
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'installGuide';
    dlg.className = 'install-guide';
    dlg.innerHTML = `<h2>${c.title}</h2><ol>${c.steps.map(s => `<li>${s}</li>`).join('')}</ol>` +
      `<form method="dialog"><button>${c.close}</button></form>`;
    dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });
    document.body.appendChild(dlg);
  }
  dlg.showModal();
}
