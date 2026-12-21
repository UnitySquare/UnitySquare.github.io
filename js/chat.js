// Floating n8n chat (bottom-right). Loaded as its own module so a CDN failure never breaks the rest of the page.
import { createChat } from 'https://cdn.jsdelivr.net/npm/@n8n/chat@1.46.5/dist/chat.bundle.es.js';

const CHAT_URL = 'https://n8n.unitdice.com/webhook/de03c3be-08f9-4410-8feb-b155688a3580/chat';
const MAIL = 'contact@unitdice.com';

const TEXT = {
  ko: {
    welcome: [
      '안녕하세요! Unitdice입니다.',
      '작업 소개나 개발·디자인 의뢰를 도와드릴게요.',
      'AI가 답변 초안을 쓰고 제가 확인한 뒤 이메일로 답장드려요. 보내 주신 내용은 문의 응대에만 쓰이며, 주민등록번호나 카드번호 같은 민감한 정보는 적지 말아 주세요. [개인정보처리방침](/privacy/)',
    ],
    title: 'Unitdice 문의',
    subtitle: '궁금한 점을 남겨 주세요.',
    getStarted: '대화 시작',
    inputPlaceholder: '메시지를 입력하세요',
    closeButtonTooltip: '닫기',
    limited: '요청이 너무 많아 잠시 제한되었어요. 1분 뒤에 다시 시도해 주세요.',
    error: `지금은 답변이 어려워요. 잠시 후 다시 시도하시거나 ${MAIL}으로 문의해 주세요.`,
    offline: `연결이 원활하지 않아요. 잠시 후 다시 시도하시거나 ${MAIL}으로 문의해 주세요.`,
  },
  en: {
    welcome: [
      'Hi! This is Unitdice.',
      'Ask me about my work, or about development and design projects.',
      'AI drafts a reply and I check it before emailing you. I only use what you send to answer your inquiry, so please do not share sensitive details like ID or card numbers. [Privacy Policy](/privacy/#en)',
    ],
    title: 'Chat with Unitdice',
    subtitle: 'Leave me a question.',
    getStarted: 'Start chat',
    inputPlaceholder: 'Type a message',
    closeButtonTooltip: 'Close',
    limited: 'Too many requests. Please try again in a minute.',
    error: `We can't answer right now. Please try again later or email ${MAIL}.`,
    offline: `Connection problem. Please try again later or email ${MAIL}.`,
  },
};
const t = TEXT[document.documentElement.lang === 'ko' ? 'ko' : 'en'];

// Show a friendly bot message instead of a broken chat when the webhook is rate-limited (429) or fails.
const realFetch = window.fetch.bind(window);
const botSay = (text) => new Response(JSON.stringify({ output: text }), { status: 200, headers: { 'Content-Type': 'application/json' } });
window.fetch = async (input, init) => {
  const url = typeof input === 'string' ? input : (input && input.url) || String(input);
  const method = ((init && init.method) || (input && input.method) || 'GET').toUpperCase();
  if (!url.startsWith(CHAT_URL) || method !== 'POST') return realFetch(input, init);
  try {
    const res = await realFetch(input, init);
    if (res.status === 429) return botSay(t.limited);
    if (!res.ok) return botSay(t.error);
    return res;
  } catch {
    return botSay(t.offline);
  }
};

createChat({
  webhookUrl: CHAT_URL,
  mode: 'window',
  showWelcomeScreen: false,
  loadPreviousSession: false,
  initialMessages: t.welcome,
  defaultLanguage: 'en',
  i18n: {
    en: {
      title: t.title,
      subtitle: t.subtitle,
      footer: '',
      getStarted: t.getStarted,
      inputPlaceholder: t.inputPlaceholder,
      closeButtonTooltip: t.closeButtonTooltip,
    },
  },
});

// Close controls: an X in the header, tapping outside the window, and Esc.
// The library only opens/closes through its toggle button, so every close path clicks it.
const root = () => document.getElementById('n8n-chat');
const isOpen = () => {
  const win = root()?.querySelector('.chat-window');
  // While the close animation runs the window is still displayed; treat it as closed so a second tap doesn't reopen it.
  return !!win && getComputedStyle(win).display !== 'none' && !win.classList.contains('chat-window-transition-leave-active');
};
const close = () => { if (isOpen()) root()?.querySelector('.chat-window-toggle')?.click(); };

function addCloseButton() {
  const heading = root()?.querySelector('.chat-heading');
  if (!heading || heading.querySelector('.ud-chat-close')) return;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'ud-chat-close';
  btn.setAttribute('aria-label', t.closeButtonTooltip);
  btn.title = t.closeButtonTooltip;
  btn.innerHTML = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>';
  btn.addEventListener('click', close);
  heading.appendChild(btn);
}
// The header is rendered by the library (and may re-render), so keep the X in place.
new MutationObserver(addCloseButton).observe(document.body, { childList: true, subtree: true });
addCloseButton();

// In the phone browser (not the installed app), the round button sits right above the keyboard, under the send
// button, and gets tapped by mistake. Hide only the button while typing, so the window drops into its place.
// Order matters: the browser lifts the chat above the keyboard as the keyboard opens, using the layout of that
// moment, and does not lower it again later. So the button is hidden the moment the input is touched, before the
// keyboard opens; it comes back when the keyboard goes down, the input loses focus, or the chat closes.
const vv = window.visualViewport;
const html = document.documentElement;
const phoneBrowser = !!vv && matchMedia('(display-mode: browser)').matches && matchMedia('(hover: none) and (pointer: coarse)').matches;
if (phoneBrowser) {
  const inInput = (el) => !!el?.closest?.('#n8n-chat .chat-input');
  const hidden = () => html.classList.contains('ud-chat-keyboard');
  const height = () => vv.height * vv.scale;
  let tallest = height();
  let keyboardSeen = false;
  let giveUp;
  const show = () => { html.classList.remove('ud-chat-keyboard'); clearTimeout(giveUp); };
  const hide = () => {
    if (hidden() || !isOpen()) return;
    html.classList.add('ud-chat-keyboard');
    keyboardSeen = false;
    // If no keyboard shows up (e.g. a hardware keyboard), bring the button back.
    clearTimeout(giveUp);
    giveUp = setTimeout(() => { if (tallest - height() < 150) show(); }, 1500);
  };
  document.addEventListener('pointerdown', (e) => { if (inInput(e.target)) hide(); }, true);
  document.addEventListener('focusin', (e) => { if (inInput(e.target)) hide(); });
  document.addEventListener('focusout', () => requestAnimationFrame(() => { if (!inInput(document.activeElement)) show(); }));
  vv.addEventListener('resize', () => {
    const h = height();
    if (!hidden()) { tallest = Math.max(tallest, h); return; }
    if (tallest - h > 150) keyboardSeen = true;
    else if (keyboardSeen) show();               // the keyboard went down while the input kept focus
  });
  addEventListener('orientationchange', () => { setTimeout(() => { tallest = height(); }, 400); });
  // Closing the chat (X, tapping outside) brings the button back.
  const watch = () => {
    const r = root();
    if (r) new MutationObserver(() => { if (!isOpen()) show(); }).observe(r, { subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
    return !!r;
  };
  if (!watch()) addEventListener('load', watch, { once: true });
}

// Open the site with ?kbdebug to see the keyboard numbers on screen (for checking on a real phone).
if (/[?&]kbdebug\b/.test(location.search)) {
  const box = document.createElement('pre');
  box.style.cssText = 'position:fixed;left:4px;top:4px;z-index:9999;margin:0;padding:6px 8px;font:11px/1.4 monospace;color:#0f0;background:rgba(0,0,0,.8);border-radius:6px;pointer-events:none;';
  document.body.appendChild(box);
  setInterval(() => {
    const w = root()?.querySelector('.chat-window')?.getBoundingClientRect();
    const tg = root()?.querySelector('.chat-window-toggle');
    const tr = tg?.getBoundingClientRect();
    box.textContent = [
      `inner ${innerWidth}x${innerHeight}  scrollY ${Math.round(scrollY)}`,
      vv ? `vv h ${Math.round(vv.height)} top ${Math.round(vv.offsetTop)}` : 'vv none',
      `phoneBrowser ${phoneBrowser}  hidden ${html.classList.contains('ud-chat-keyboard')}`,
      w ? `win ${Math.round(w.top)}-${Math.round(w.bottom)}` : 'win -',
      tg ? `button ${getComputedStyle(tg).display} ${Math.round(tr.top)}-${Math.round(tr.bottom)}` : 'button -',
      `focus ${document.activeElement?.tagName}`
    ].join('\n');
  }, 250);
}

document.addEventListener('pointerdown', (e) => {
  if (!isOpen()) return;
  const r = root();
  const inside = r && (r.querySelector('.chat-window')?.contains(e.target) || r.querySelector('.chat-window-toggle')?.contains(e.target));
  if (!inside && !e.target.closest('[data-open-chat]')) close();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

// Page links/buttons marked data-open-chat open the chat (their href="#contact" is the fallback if this script never loads).
const open = () => {
  if (!isOpen()) root()?.querySelector('.chat-window-toggle')?.click();
  setTimeout(() => root()?.querySelector('.chat-input textarea')?.focus(), 350);
};
document.addEventListener('click', (e) => {
  const trigger = e.target.closest('[data-open-chat]');
  if (!trigger || !root()) return;
  e.preventDefault();
  open();
});
