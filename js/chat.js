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

document.addEventListener('pointerdown', (e) => {
  if (!isOpen()) return;
  const r = root();
  const inside = r && (r.querySelector('.chat-window')?.contains(e.target) || r.querySelector('.chat-window-toggle')?.contains(e.target));
  if (!inside && !e.target.closest('[data-open-chat]')) close();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

// Opening the chat puts the cursor in the input right away, so the phone keyboard comes up with the window.
// Phones only raise the keyboard for a focus made during the tap, so focus right after the library's own click
// handler has shown the window (its update runs as soon as that handler returns), not on a timer.
const focusInput = () => { const el = root()?.querySelector('.chat-input textarea'); if (el && isOpen()) el.focus(); };
let wasOpen = false;
document.addEventListener('click', (e) => {
  if (e.target.closest?.('#n8n-chat .chat-window-toggle')) wasOpen = isOpen();
}, true);
document.addEventListener('click', (e) => {
  if (!e.target.closest?.('#n8n-chat .chat-window-toggle') || wasOpen) return;
  focusInput();
  queueMicrotask(() => {
    if (root()?.contains(document.activeElement)) return;
    focusInput();
    if (!root()?.contains(document.activeElement)) requestAnimationFrame(focusInput);
  });
});

// While the phone keyboard is up, hide the round button (it sits right under the send button and closed the chat
// by mistake), so the window drops into its place. It comes back when the keyboard goes down.
// The keyboard counts as up when the chat input has focus and the screen is well below its tallest.
// (The viewport meta asks Chrome to shrink the page for the keyboard, as the installed app does, so the window
// stays on the keyboard.) Where the page itself shrinks (Android), its height (innerHeight) is the measure;
// where only the visible area shrinks (iPhone), the visual viewport is. While the button is hidden the height
// is also checked every 250ms, so it comes back even if a resize event is missed or comes early.
const vv = window.visualViewport;
let tallPage = 0, tallVisible = 0, pageShrinks = false, poll = 0;
function syncKeyboard() {
  if (!vv) return;
  const page = innerHeight, visible = vv.height * vv.scale;
  tallPage = Math.max(tallPage, page);
  tallVisible = Math.max(tallVisible, visible);
  const typing = isOpen() && !!document.activeElement?.closest?.('#n8n-chat .chat-input');
  if (typing && tallPage - page > 150) pageShrinks = true;
  const keyboard = pageShrinks ? tallPage - page > 150 : tallVisible - visible > 150;
  const hide = typing && keyboard;
  document.documentElement.classList.toggle('ud-chat-keyboard', hide);
  if (hide && !poll) poll = setInterval(syncKeyboard, 250);
  if (!hide && poll) { clearInterval(poll); poll = 0; }
  showDebug?.();
}
// ?kbdebug shows the numbers on screen, for checking on a phone.
const showDebug = new URLSearchParams(location.search).has('kbdebug') && vv ? (() => {
  const box = document.createElement('pre');
  box.style.cssText = 'position:fixed;top:4px;left:4px;z-index:9999;margin:0;padding:4px 6px;font:11px/1.4 monospace;color:#0f0;background:rgba(0,0,0,.8);pointer-events:none';
  document.body.appendChild(box);
  return () => { box.textContent = `page ${innerHeight}/${tallPage} visible ${Math.round(vv.height * vv.scale)}/${Math.round(tallVisible)}\npageShrinks ${pageShrinks} hidden ${document.documentElement.classList.contains('ud-chat-keyboard')}\nfocus ${document.activeElement?.tagName}`; };
})() : null;
if (showDebug) setInterval(showDebug, 250);
if (vv) {
  vv.addEventListener('resize', syncKeyboard);
  addEventListener('resize', syncKeyboard);
  document.addEventListener('focusin', () => requestAnimationFrame(syncKeyboard));
  document.addEventListener('focusout', () => requestAnimationFrame(syncKeyboard));
  // Turning the phone changes the tallest height, so measure again.
  addEventListener('orientationchange', () => setTimeout(() => { tallPage = tallVisible = 0; syncKeyboard(); }, 400));
  // Closing the chat (X, tapping outside) brings the button back.
  const watch = () => {
    const r = root();
    if (r) new MutationObserver(syncKeyboard).observe(r, { subtree: true, attributes: true, attributeFilter: ['class', 'style'] });
    return !!r;
  };
  if (!watch()) addEventListener('load', watch, { once: true });
  syncKeyboard();
}

// Page links/buttons marked data-open-chat open the chat (their href="#contact" is the fallback if this script never loads).
// Clicking the toggle here goes through the handlers above, which put the cursor in the input.
const open = () => {
  if (!isOpen()) root()?.querySelector('.chat-window-toggle')?.click();
  else focusInput();
};
document.addEventListener('click', (e) => {
  const trigger = e.target.closest('[data-open-chat]');
  if (!trigger || !root()) return;
  e.preventDefault();
  open();
});
