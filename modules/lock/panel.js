// Browser Lock panel in the toolbar popup: padlock, facts (auto-lock, screen lock, shortcut),
// lock now, settings link, and the password form that turning the lock off requires.
// The popup only opens while the lock is open, so the locked/setup states never show here.
import { send, lockShortcut } from './common.js';
import { loadStyles, offNotice, messageLine } from '../../core/panel.js';
import { errorText } from '../../core/dom.js';
import { hydrateIcons } from '../../ui/icons.js';
import { shake, wait } from '../../ui/motion.js';
import { t, tn } from '../../core/i18n.js';

// Inline form; prompt() is unreliable in popups.
const MARKUP = `
  <div class="lock-hero" id="lock-hero" style="--i:0">
    <svg class="big ic" viewBox="0 0 24 24" aria-hidden="true"><rect class="ic-body" x="3" y="11" width="18" height="11" rx="2"/><path class="shackle ic-body" d="M7 11V7a5 5 0 0 1 10 0v4"/><circle cx="12" cy="16.5" r="1.2"/></svg>
    <b>${t('lk_panel_open_h')}</b><span>${t('lk_panel_open_sub')}</span>
  </div>
  <ul class="facts" style="--i:1">
    <li><i data-ic="clock"></i>${t('lk_fact_idle')} <b id="fact-idle"></b></li>
    <li><i data-ic="monitor"></i>${t('lk_fact_screen')} <b id="fact-screen"></b></li>
    <li><i data-ic="key"></i>${t('lk_fact_key')} <span class="k" id="fact-key"></span></li>
  </ul>
  <button class="btn primary block rp" type="button" id="lock" style="--i:2"><i data-ic="lock"></i>${t('lk_lock_now')}</button>
  <form class="off-form" id="disable-form" style="--i:3" hidden>
    <label class="lbl-sm" for="disable-current">${t('lk_pw_current_req')}</label>
    <div class="off-row">
      <input class="input" type="password" id="disable-current" autocomplete="current-password" required>
      <button class="btn danger sm rp" type="submit">${t('lk_turn_off')}</button>
      <button class="btn ghost sm rp" type="button" id="disable-cancel">${t('lk_cancel')}</button>
    </div>
  </form>
  <button class="btn ghost block sm rp" type="button" id="lock-settings" style="--i:4"><i data-ic="sliders"></i>${t('lk_open_settings')}</button>
`;

export async function status() {
  const state = await send('lock:getState');
  return state.enabled ? t('lk_status_on') : t('lk_status_off');
}

function settingsButton() {
  const template = document.createElement('template');
  template.innerHTML = `<button class="btn ghost block sm rp" type="button" style="--i:1"><i data-ic="sliders"></i>${t('lk_open_settings')}</button>`;
  hydrateIcons(template.content);
  const button = template.content.firstElementChild;
  button.addEventListener('click', openSettings);
  return button;
}

async function openSettings() {
  await chrome.tabs.create({ url: chrome.runtime.getURL('options.html#lock') });
  window.close();
}

// `disable`: opened from the card switch being turned off, so show the password form at once.
export async function render(root, { disable = false } = {}) {
  await loadStyles('panel/lock');
  const [state, keys] = await Promise.all([send('lock:getState'), lockShortcut()]);
  if (!root.isConnected) return;
  if (!state.enabled) return void root.replaceChildren(offNotice(), settingsButton());

  const template = document.createElement('template');
  template.innerHTML = MARKUP;
  hydrateIcons(template.content);
  root.replaceChildren(template.content);
  const $ = (id) => root.querySelector(`#${id}`);
  const form = $('disable-form');
  const msg = messageLine();
  form.append(msg);

  if (!(await chrome.extension.isAllowedIncognitoAccess().catch(() => true))) {
    $('lock').before(Object.assign(document.createElement('p'), { className: 'lbl-sm', textContent: t('lk_incognito_off') }));
  }
  if (!root.isConnected) return;

  const idle = state.settings?.idleMinutes || 0;
  $('fact-idle').textContent = idle ? tn('lk_minutes', idle) : t('lk_off');
  $('fact-screen').textContent = state.settings?.lockOnScreenLock ? t('lk_on') : t('lk_off');
  if (keys) {
    $('fact-key').classList.add('keys');
    keys.split('+').forEach((k, i) => {
      if (i) $('fact-key').append('+');
      $('fact-key').append(Object.assign(document.createElement('kbd'), { textContent: k }));
    });
  } else {
    $('fact-key').textContent = t('lk_not_set');
  }

  const showForm = () => {
    form.hidden = false;
    $('disable-current').focus({ preventScroll: true });
    form.scrollIntoView({ block: 'nearest' });
  };
  if (disable) showForm();

  $('lock').addEventListener('click', async () => {
    $('lock-hero').classList.add('locking');
    await wait(450);
    await send('lock:lock').catch(() => {});
    window.close();
  });

  $('disable-cancel').addEventListener('click', () => {
    form.reset();
    msg.textContent = '';
    form.hidden = true;
  });

  $('lock-settings').addEventListener('click', openSettings);

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const result = await send('lock:setEnabled', { enabled: false, current: $('disable-current').value });
    form.reset();
    if (!root.isConnected) return; // panel closed meanwhile
    if (result?.ok) return void (await render(root));
    msg.textContent = errorText(result); // shown at once, before the shake
    form.scrollIntoView({ block: 'nearest' });
    shake(form);
    $('disable-current').focus();
  });
}
