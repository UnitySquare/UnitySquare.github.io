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
const close = () => {
  if (!isOpen()) return;
  // Drop focus from the chat input so the phone keyboard goes down with the window.
  if (root()?.contains(document.activeElement)) document.activeElement.blur();
  root()?.querySelector('.chat-window-toggle')?.click();
};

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
// While the on-screen keyboard is up for the chat input, mark the page so the floating toggle hides (it sat right
// under the send button) and the window sits right on top of the keyboard, sized to what is still visible.
// The keyboard shows as the visible viewport getting much shorter than the tallest it has been at this width
// (pinch zoom is factored out by the scale). Browsers differ: some shrink the page with the keyboard, others lay
// the keyboard over it, so the window is placed from the visible viewport itself.
const vv = window.visualViewport;
const tallest = {};
const html = document.documentElement;
function syncKeyboard() {
  const typing = isOpen() && !!document.activeElement?.closest?.('#n8n-chat .chat-input');
  let up = typing;
  if (vv) {
    const h = vv.height * vv.scale;
    tallest[innerWidth] = Math.max(tallest[innerWidth] || 0, h);
    up = typing && tallest[innerWidth] - h > 150;
  }
  html.classList.toggle('ud-chat-keyboard', up);
  // Place the window from the top of the visible area: browsers disagree on window.innerHeight while the keyboard
  // is up (Android Chrome reports the visible height), but the visible area's own top and height are reliable.
  const place = up && vv && Math.abs(vv.scale - 1) < 0.01;
  html.classList.toggle('ud-chat-kb-placed', !!place);
  if (place) {
    const h = Math.round(Math.min(560, vv.height - 16));
    html.style.setProperty('--ud-kb-height', h + 'px');
    html.style.setProperty('--ud-kb-top', Math.round(vv.offsetTop + vv.height - 8 - h) + 'px');
  } else {
    html.style.removeProperty('--ud-kb-height');
    html.style.removeProperty('--ud-kb-top');
  }
  showDebug();
}
// Open the site with ?kbdebug to see the keyboard numbers on screen (for checking on a real phone).
let debugBox;
function showDebug() {
  if (!/[?&]kbdebug\b/.test(location.search)) return;
  if (!debugBox) {
    debugBox = document.createElement('pre');
    debugBox.style.cssText = 'position:fixed;left:4px;top:4px;z-index:9999;margin:0;padding:6px 8px;font:11px/1.4 monospace;color:#0f0;background:rgba(0,0,0,.8);border-radius:6px;pointer-events:none;';
    document.body.appendChild(debugBox);
  }
  const w = root()?.querySelector('.chat-window')?.getBoundingClientRect();
  const tg = root()?.querySelector('.chat-window-toggle');
  debugBox.textContent = [
    `inner ${innerWidth}x${innerHeight}  doc ${html.clientHeight}`,
    vv ? `vv h ${Math.round(vv.height)} top ${Math.round(vv.offsetTop)} scale ${vv.scale.toFixed(2)}` : 'vv none',
    `tallest ${Math.round(tallest[innerWidth] || 0)}  focus ${document.activeElement?.tagName}`,
    `kb ${html.classList.contains('ud-chat-keyboard')}  placed ${html.classList.contains('ud-chat-kb-placed')}`,
    w ? `win ${Math.round(w.top)}-${Math.round(w.bottom)}` : 'win -',
    `toggle ${tg ? getComputedStyle(tg).display : '-'}`
  ].join('\n');
}
const syncSoon = () => requestAnimationFrame(syncKeyboard);
document.addEventListener('focusin', syncSoon);
document.addEventListener('focusout', syncSoon);
vv?.addEventListener('resize', syncKeyboard);
vv?.addEventListener('scroll', syncKeyboard);
window.addEventListener('resize', syncKeyboard);
syncKeyboard();
// Re-check when the window opens or closes (closing doesn't always move focus out of the input).
let watching = false;
function watchWindow() {
  const r = root();
  if (!r || watching) return;
  watching = true;
  new MutationObserver(syncKeyboard).observe(r, { subtree: true, attributes: true, attributeFilter: ['style', 'class'] });
}

// The header is rendered by the library (and may re-render), so keep the X in place.
new MutationObserver(() => { addCloseButton(); watchWindow(); }).observe(document.body, { childList: true, subtree: true });
addCloseButton();
watchWindow();

document.addEventListener('pointerdown', (e) => {
  if (!isOpen()) return;
  const r = root();
  const inside = r && (r.querySelector('.chat-window')?.contains(e.target) || r.querySelector('.chat-window-toggle')?.contains(e.target));
  if (!inside && !e.target.closest('[data-open-chat]')) close();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

// Opening the chat puts the cursor in the input so the phone keyboard comes up right away.
// Phones only raise the keyboard for a focus made during the tap itself, and the input is still hidden then,
// so a tiny stand-in field takes focus during the tap and hands it to the real input once the window shows.
let standIn;
function focusInputSoon() {
  if (!standIn) {
    standIn = document.createElement('input');
    standIn.setAttribute('aria-hidden', 'true');
    standIn.tabIndex = -1;
    standIn.style.cssText = 'position:fixed;left:0;bottom:0;width:1px;height:1px;opacity:0;border:0;padding:0;font-size:16px;pointer-events:none;';
    document.body.appendChild(standIn);
  }
  standIn.focus({ preventScroll: true });
  const started = performance.now();
  (function tryFocus() {
    const input = root()?.querySelector('.chat-input textarea');
    if (input && isOpen() && input.offsetParent) { input.focus({ preventScroll: true }); return; }
    if (performance.now() - started < 1500) requestAnimationFrame(tryFocus);
    else standIn.blur();
  })();
}
// The round toggle: when it is about to open the window, bring the keyboard up with it.
document.addEventListener('click', (e) => {
  if (e.isTrusted && e.target.closest?.('#n8n-chat .chat-window-toggle') && !isOpen()) focusInputSoon();
}, true);

// Page links/buttons marked data-open-chat open the chat (their href="#contact" is the fallback if this script never loads).
const open = () => {
  if (!isOpen()) root()?.querySelector('.chat-window-toggle')?.click();
  focusInputSoon();
};
document.addEventListener('click', (e) => {
  const trigger = e.target.closest('[data-open-chat]');
  if (!trigger || !root()) return;
  e.preventDefault();
  open();
});
