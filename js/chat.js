// Floating n8n chat (bottom-right). Loaded as its own module so a CDN failure never breaks the rest of the page.
import { createChat } from 'https://cdn.jsdelivr.net/npm/@n8n/chat@1.46.5/dist/chat.bundle.es.js';

const CHAT_URL = 'https://n8n.unitdice.com/webhook/de03c3be-08f9-4410-8feb-b155688a3580/chat';
const MAIL = 'contact@unitdice.com';

const TEXT = {
  ko: {
    welcome: [
      '안녕하세요! Unitdice입니다.',
      '작업 소개나 개발·디자인 의뢰를 도와드릴게요.',
      'AI가 답변 초안을 쓰고 제가 확인한 뒤 이메일로 답장드려요. 답장받을 이메일 주소도 함께 적어 주세요. 보내 주신 내용은 문의 응대에만 쓰이며, 주민등록번호나 카드번호 같은 민감한 정보는 적지 말아 주세요. [개인정보처리방침](/privacy/)',
    ],
    title: 'Unitdice 문의',
    subtitle: '궁금한 점을 남겨 주세요.',
    getStarted: '대화 시작',
    inputPlaceholder: '메시지를 입력하세요',
    closeButtonTooltip: '닫기',
    send: '보내기',
    limited: '요청이 너무 많아 잠시 제한되었어요. 1분 뒤에 다시 시도해 주세요.',
    error: `지금은 답변이 어려워요. 잠시 후 다시 시도하시거나 ${MAIL}으로 문의해 주세요.`,
    offline: `연결이 원활하지 않아요. 잠시 후 다시 시도하시거나 ${MAIL}으로 문의해 주세요.`,
  },
  en: {
    welcome: [
      'Hi! This is Unitdice.',
      'Ask me about my work, or about development and design projects.',
      'AI drafts a reply and I check it before emailing you. Please include the email address where you want the reply. I only use what you send to answer your inquiry, so please do not share sensitive details like ID or card numbers. [Privacy Policy](/privacy/#en)',
    ],
    title: 'Chat with Unitdice',
    subtitle: 'Leave me a question.',
    getStarted: 'Start chat',
    inputPlaceholder: 'Type a message',
    closeButtonTooltip: 'Close',
    send: 'Send',
    limited: 'Too many requests. Please try again in a minute.',
    error: `I can't answer right now. Please try again later or email ${MAIL}.`,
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
// The library draws its round button as a plain <div> and its send button without a name.
// Make both work with the Tab key, Enter/Space and screen readers.
function labelControls() {
  root()?.querySelector('.chat-input-send-button')?.setAttribute('aria-label', t.send);
  const el = root()?.querySelector('.chat-window-toggle');
  if (!el) return;
  if (!el.hasAttribute('role')) {
    el.setAttribute('role', 'button');
    el.setAttribute('aria-label', t.title);
    el.tabIndex = 0;
    // Open on key release: opening moves the cursor to the input, and a key still held down would repeat there
    // (a repeating Enter would send an unfinished message).
    const isPress = (e) => e.key === 'Enter' || e.key === ' ';
    let armed = false;
    el.addEventListener('keydown', (e) => { if (isPress(e)) { e.preventDefault(); if (!e.repeat) armed = true; } });
    el.addEventListener('keyup', (e) => { if (isPress(e) && armed) { armed = false; el.click(); } });
    el.addEventListener('blur', () => { armed = false; });
    // Every open/close path clicks this button; the library updates the window right after the click.
    const sayState = () => el.setAttribute('aria-expanded', String(isOpen()));
    el.addEventListener('click', () => setTimeout(sayState));
    sayState();
  }
}
// The header is rendered by the library (and may re-render), so keep the X and the labels in place.
const patchChat = () => { addCloseButton(); labelControls(); };
new MutationObserver(patchChat).observe(document.body, { childList: true, subtree: true });
patchChat();

document.addEventListener('pointerdown', (e) => {
  if (!isOpen()) return;
  const r = root();
  const inside = r && (r.querySelector('.chat-window')?.contains(e.target) || r.querySelector('.chat-window-toggle')?.contains(e.target));
  if (!inside && !e.target.closest('[data-open-chat]')) close();
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !isOpen()) return;
  const at = document.activeElement;
  const inChat = !at || at === document.body || root()?.contains(at);
  close();
  // Keep keyboard users at the chat instead of the page top, but leave them where they are if they had moved on.
  document.documentElement.classList.remove('ud-chat-keyboard'); // a hidden button cannot take the focus
  if (inChat) root()?.querySelector('.chat-window-toggle')?.focus();
});

// Opening the chat puts the cursor in the input right away, so the phone keyboard comes up with the window.
// Phones only raise the keyboard for a focus made during the tap, so focus right after the library's own click
// handler has shown the window (its update runs as soon as that handler returns), not on a timer.
const focusInput = () => { const el = root()?.querySelector('.chat-input textarea'); if (el && isOpen()) el.focus(); };
// The round button takes focus itself when pressed, so check for the input, not just anything inside the chat.
const inputFocused = () => !!document.activeElement?.closest?.('#n8n-chat .chat-input');
let wasOpen = false;
document.addEventListener('click', (e) => {
  if (e.target.closest?.('#n8n-chat .chat-window-toggle')) wasOpen = isOpen();
}, true);
document.addEventListener('click', (e) => {
  if (!e.target.closest?.('#n8n-chat .chat-window-toggle') || wasOpen) return;
  focusInput();
  queueMicrotask(() => {
    if (inputFocused()) return;
    focusInput();
    if (!inputFocused()) requestAnimationFrame(focusInput);
  });
});

// While the phone keyboard is up, hide the round button (it sits right under the send button and closed the chat
// by mistake), so the window drops into its place. It comes back when the keyboard goes down.
// The keyboard counts as up when the chat input has focus and the screen is well below its tallest.
// (The viewport meta asks Chrome to shrink the page for the keyboard, as the installed app does, so the window
// stays on the keyboard.) Where the page itself shrinks (Android), its height (innerHeight) is the measure;
// where only the visible area shrinks (iPhone), the visual viewport is. Both resize events are listened to.
// A very low page (260px or less: a phone on its side, a small split screen) counts too while the chat is open. With the
// button there the window had no room left for the input; the X in the title bar still closes it.
const vv = window.visualViewport;
const touch = matchMedia('(pointer: coarse)'); // a shorter window on a desktop is not a keyboard
let tallPage = 0, tallVisible = 0, tallWidth = 0, pageShrinks = false, fullScreen = true, turned = null;
// The screen's size the way it is held now (iPhones always report the upright size)
function screenNow() {
  const short = Math.min(screen.width, screen.height), long = Math.max(screen.width, screen.height);
  const sideways = screen.orientation ? screen.orientation.type.startsWith('landscape') : Math.abs(window.orientation) === 90;
  return sideways ? { width: long, height: short } : { width: short, height: long };
}
// Start measuring again after the phone was turned. The keyboard may already cover part of the turned screen, so while
// typing take the tallest height from the screen's own size, less a little for the browser's bars (not in split screen).
function startOver() {
  tallPage = tallVisible = 0;
  turned = screenNow();
  if (!fullScreen || !isOpen() || !inputFocused()) return;
  const tall = turned.height - (turned.height > turned.width ? 100 : 60);
  if (pageShrinks) tallPage = tall; else tallVisible = tall;
}
function syncKeyboard() {
  if (!vv) return;
  // A new width means the phone was turned: heights from before don't compare with the ones now.
  const width = document.documentElement.clientWidth;
  if (width !== tallWidth) {
    // Did the page fill the screen until now? The allowances are for browser bars and the camera notch.
    if (turned) fullScreen = turned.height - (pageShrinks ? tallPage : tallVisible) < 300 && turned.width - tallWidth < 130;
    tallWidth = width;
    startOver();
  }
  const page = innerHeight, visible = vv.height * vv.scale, open = isOpen();
  // With the chat closed there is no keyboard to look for, so the heights to compare with are simply the ones now.
  tallPage = open ? Math.max(tallPage, page) : page;
  tallVisible = open ? Math.max(tallVisible, visible) : visible;
  if (!open) pageShrinks = false;
  const typing = touch.matches && open && inputFocused();
  if (typing && tallPage - page > 150) pageShrinks = true;
  const keyboard = page - visible > 150 || (pageShrinks ? tallPage - page > 150 : tallVisible - visible > 150);
  document.documentElement.classList.toggle('ud-chat-keyboard', open && page <= 260 || typing && keyboard);
}
if (vv) {
  vv.addEventListener('resize', syncKeyboard);
  addEventListener('resize', syncKeyboard);
  document.addEventListener('focusin', () => requestAnimationFrame(syncKeyboard));
  document.addEventListener('focusout', () => requestAnimationFrame(syncKeyboard));
  // Sizes reported while the phone is still turning can be off, so measure once more when it has settled.
  addEventListener('orientationchange', () => setTimeout(() => { syncKeyboard(); startOver(); syncKeyboard(); }, 400));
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
