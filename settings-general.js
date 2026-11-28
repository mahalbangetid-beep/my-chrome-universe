// Settings sections "General" (appearance, module switches) and "About" (version, principles).
import { h, row, tagRows, toggleRow, segment, itemText, rowMsg, showMsg, errorText, button } from './core/settings-ui.js';
import { MODULES, getModuleStates, onModuleStatesChanged } from './core/modules.js';
import { readAppearance, watchAppearance } from './ui/appearance.js';
import { icon, logo } from './ui/icons.js';
import { t } from './core/i18n.js';

const THEMES = [['auto', t('gen_theme_auto')], ['light', t('gen_theme_light')], ['dark', t('gen_theme_dark')]];
const MOTIONS = [['full', t('gen_motion_full')], ['balanced', t('gen_motion_balanced')], ['minimal', t('gen_motion_minimal')]];
const STYLES = Object.entries(MCU_STYLES).map(([id, st]) => [id, st.name]);
const ACCENT_NAMES = { solar: 'Surya', ion: 'Ion', nova: 'Nova', sinyal: 'Sinyal', rel: 'Rel', rambu: 'Rambu' };
const label = (list, v) => list.find(([id]) => id === v)?.[1] || v;

const MODULE_ROWS = [
  { id: 'adblock', title: t('gen_mod_adblock_title'), desc: t('gen_mod_adblock_desc') },
  { id: 'tabs', title: t('gen_mod_tabs_title'), desc: t('gen_mod_tabs_desc') },
];

const lockDesc = (on) => t(on ? 'gen_lock_on' : 'gen_lock_off');

export const general = {
  summary: { sub: t('gen_summary_sub'), desc: t('gen_summary_desc') },

  async render(root, ctx) {
    const [appearance, states] = await Promise.all([readAppearance(), getModuleStates()]);

    // Saves one appearance key; the page itself follows through storage.onChanged.
    const saveAppearance = async (item, patch) => {
      showMsg(rowMsg(item), '');
      const result = await ctx.send('core:setAppearance', { patch }).catch((err) => ({ ok: false, error: String(err?.message || err) }));
      if (!result?.ok) {
        showMsg(rowMsg(item), errorText(result));
        return false;
      }
      ctx.markSaved();
      return true;
    };

    const styleItem = row({ title: t('gen_style_title'), desc: t('gen_style_desc'), extra: `${t('gen_kw_style')} ${t('gen_kw_general')}` });
    const style = segment({
      id: 'style', label: t('gen_style_title'), options: STYLES, value: appearance.style,
      onPick: async (v) => {
        const ok = await saveAppearance(styleItem, { style: v });
        if (ok) ctx.toast(t('gen_style_toast', label(STYLES, v)), { icon: 'sparkle' });
        return ok;
      },
    });
    styleItem.classList.add('item-gaya');
    styleItem.append(style.el);

    const themeItem = row({ title: t('gen_theme_title'), desc: t('gen_theme_desc'), extra: `${t('gen_kw_theme')} ${t('gen_kw_general')}` });
    const theme = segment({
      id: 'theme', label: t('gen_theme_title'), options: THEMES, value: appearance.theme,
      onPick: async (v) => {
        const ok = await saveAppearance(themeItem, { theme: v });
        if (ok) {
          const light = v === 'light' || (v === 'auto' && matchMedia('(prefers-color-scheme: light)').matches);
          ctx.toast(t('gen_theme_toast', label(THEMES, v)), { icon: light ? 'sun' : 'moon' });
        }
        return ok;
      },
    });
    themeItem.append(theme.el);

    const motionItem = row({ title: t('gen_motion_title'), desc: t('gen_motion_desc'), extra: `${t('gen_kw_motion')} ${t('gen_kw_general')}` });
    const motion = segment({
      id: 'motion', label: t('gen_motion_title'), options: MOTIONS, value: appearance.motion,
      onPick: async (v) => {
        const ok = await saveAppearance(motionItem, { motion: v });
        if (ok) ctx.toast(t('gen_motion_toast', label(MOTIONS, v)), { icon: 'sparkle' });
        return ok;
      },
    });
    motionItem.append(motion.el);

    const accentItem = row({ title: t('gen_accent_title'), desc: t('gen_accent_desc'), extra: `${t('gen_kw_accent')} ${t('gen_kw_general')}` });
    const swatches = h('div', { class: 'swatches', role: 'radiogroup', 'aria-label': t('gen_accent_title') });
    const setAccent = (id) => {
      for (const b of swatches.children) {
        b.setAttribute('aria-checked', String(b.dataset.id === id));
        b.tabIndex = b.dataset.id === id ? 0 : -1;
      }
    };
    // The accent list belongs to the style; rebuild it whenever the style changes.
    let shownStyle;
    const showStyle = (a) => {
      const off = !MCU_STYLES[a.style].welcome;
      welcome.item.hidden = off;
      // options.js search treats a style-off row as no match; re-run it when the row comes back (not at first paint) so a live query still applies.
      if (!!welcome.item.dataset.styleOff !== off) {
        if (off) welcome.item.dataset.styleOff = '1'; else delete welcome.item.dataset.styleOff;
        if (!off) document.getElementById('st-q')?.dispatchEvent(new Event('input'));
      }
      const hadFocus = swatches.contains(document.activeElement);
      if (shownStyle !== a.style) {
        shownStyle = a.style;
        swatches.replaceChildren(...MCU_STYLES[a.style].accents.map((id) => h('button', {
          type: 'button', class: 'swatch', role: 'radio', 'aria-label': ACCENT_NAMES[id], title: ACCENT_NAMES[id], style: `--c: var(--${id})`, dataset: { id },
        })));
      }
      setAccent(a.accent);
      if (hadFocus) swatches.querySelector('[aria-checked="true"]')?.focus({ preventScroll: true }); // the old swatch went with the rebuild
    };
    let busy = false; // one save at a time, like the segments
    swatches.addEventListener('click', async (e) => {
      const b = e.target.closest('.swatch');
      if (busy || !b || b.getAttribute('aria-checked') === 'true') return;
      const prev = swatches.querySelector('[aria-checked="true"]')?.dataset.id;
      busy = true;
      setAccent(b.dataset.id);
      const ok = await saveAppearance(accentItem, { accent: b.dataset.id });
      busy = false;
      if (!ok) return setAccent(prev);
      ctx.burst(b, 20, [getComputedStyle(b).backgroundColor, getComputedStyle(document.documentElement).getPropertyValue('--star').trim()]);
    });
    swatches.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      if (busy) return;
      const all = [...swatches.children];
      const next = all[(all.findIndex((b) => b.getAttribute('aria-checked') === 'true') + step + all.length) % all.length];
      next.focus();
      next.click();
    });
    accentItem.append(swatches);

    const welcome = toggleRow(ctx, {
      id: 'opt-welcome', title: t('gen_welcome_title'), checked: appearance.welcome,
      desc: t('gen_welcome_desc'),
      save: (on) => ctx.send('core:setAppearance', { patch: { welcome: on } }),
    });

    showStyle(appearance);

    const modules = MODULE_ROWS.map((m) => toggleRow(ctx, {
      id: `mod-${m.id}`, title: m.title, desc: m.desc, checked: states[m.id], data: { mod: m.id },
      save: async (on) => {
        const result = await ctx.send('core:setModule', { id: m.id, enabled: on });
        if (result?.ok) ctx.toast(t(on ? 'core_mod_on' : 'core_mod_off', MODULES.find((x) => x.id === m.id).name), { icon: on ? 'check' : 'pause' });
        return result;
      },
    }));

    // Browser Lock is switched in its own section (turning it off needs the password).
    const lockStatus = h('span', { class: 'item-desc' }, lockDesc(states.lock));
    const lockItem = h('div', { class: 'item' }, itemText(t('gen_lock_title'), lockStatus),
      button(t('gen_lock_btn'), { ic: 'lock', onclick: () => ctx.goto('lock') }));

    // Jalur marks each module row with its line roundel and groups them under "Modul" (Semesta hides both hooks).
    const lineRow = (id, item) => {
      const m = MODULES.find((x) => x.id === id);
      item.dataset.line = id;
      item.querySelector('.item-title').prepend(h('span', { class: 'rd sm item-rd', 'aria-hidden': 'true' }, icon(m.icon)));
    };
    modules.forEach((m, i) => lineRow(MODULE_ROWS[i].id, m.item));
    lineRow('lock', lockItem);
    const group = h('p', { class: 'item-sub' }, t('gen_group_modules'));

    // Search matches the words on screen; these add the other language's terms.
    welcome.item.dataset.searchExtra = `${t('gen_kw_welcome')} ${t('gen_kw_general')}`;
    for (const item of [...modules.map((m) => m.item), lockItem]) item.dataset.searchExtra = `${t('gen_kw_module')} ${t('gen_kw_general')}`;

    tagRows({ style: styleItem, theme: themeItem, motion: motionItem, accent: accentItem, welcome: welcome.item, group, tabs: modules[1].item, adblock: modules[0].item, lock: lockItem });
    root.replaceChildren(styleItem, themeItem, motionItem, accentItem, welcome.item, group, ...modules.map((m) => m.item), lockItem);

    // Changes made elsewhere (dashboard theme button, popup switches) show up here too.
    watchAppearance((a) => {
      style.set(a.style);
      theme.set(a.theme);
      motion.set(a.motion);
      showStyle(a);
      welcome.input.checked = a.welcome;
    });
    onModuleStatesChanged((next) => {
      MODULE_ROWS.forEach((m, i) => { modules[i].input.checked = next[m.id]; });
      lockStatus.textContent = lockDesc(next.lock);
    });
  },
};

// Feed version actually in use: a downloaded update when there is one, else the bundled rules.
async function feedVersion(send) {
  const data = await send('ab:getOptions').catch(() => null);
  if (data?.ok) {
    const feed = data.feed || {};
    return feed.feedVersion && feed.status !== 'current' ? feed.feedVersion : data.bundleVersion;
  }
  const lists = await fetch(chrome.runtime.getURL('modules/adblock/lists.json')).then((r) => r.json()).catch(() => null);
  return lists?.feedVersion || '–';
}

export const about = {
  summary: {
    sub: t('gen_about_version', chrome.runtime.getManifest().version),
    desc: t('gen_about_desc'),
  },

  async render(root, ctx) {
    const manifest = chrome.runtime.getManifest();
    const feed = await feedVersion(ctx.send);
    const principles = [t('gen_p_local'), t('gen_p_telemetry'), t('gen_p_ads'), t('gen_p_lists')];
    const item = h('div', { class: 'item block', style: 'padding:0' },
      h('div', { class: 'about' }, logo(),
        h('div', {}, h('h3', {}, manifest.name),
          h('p', {}, t('gen_about_line', manifest.version, feed, manifest.manifest_version)))),
      h('div', { class: 'principles' }, principles.map((p) => h('span', {}, icon('check'), p))));
    item.dataset.searchExtra = `${principles.join(' ')} ${t('gen_kw_about')}`.toLowerCase();
    const keys = row({
      title: t('gen_shortcuts_title'),
      desc: t('gen_shortcuts_desc'),
      control: button(t('gen_shortcuts_btn'), { ic: 'key', onclick: () => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }) }),
      extra: t('gen_kw_shortcut'),
    });
    root.replaceChildren(item, keys);
  },
};
