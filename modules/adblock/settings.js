// Ad Blocker section of the settings page: filter lists (rule meter vs Chrome's safe limit),
// updates, allowlisted sites, custom filters, badge/YouTube/context menu, filter credits.
import { h, tagRows, toggleRow, button, msgLine, showMsg, errorText, rowMsg, itemText, switchEl } from '../../core/settings-ui.js';
import { icon } from '../../ui/icons.js';
import { countUp, shake } from '../../ui/motion.js';
import { t, tn, LOCALE } from '../../core/i18n.js';

export const summary = { sub: t('ab_set_sub'), desc: t('ab_set_desc') };

// Chrome guarantees this many static rules per extension; more may not load.
const SAFE_RULES = 30000;
const number = new Intl.NumberFormat(LOCALE);
const dateTime = (iso) => (iso ? new Date(iso).toLocaleString(LOCALE, { dateStyle: 'medium', timeStyle: 'short' }) : '–');

// Feed titles come from the updater; known ids get a translated text, unknown ids keep the feed's.
const listText = (list, field) => {
  const key = `ab_list_${list.id}_${field === 'title' ? 'title' : 'desc'}`;
  const text = t(key);
  return text === key ? list[field] : text;
};

function describeStats(stats, failed = []) {
  const skipped = Object.entries(stats.skipped || {});
  let text = t('ab_stats', stats.network, stats.cosmetic);
  if (skipped.length) text += ` ${t('ab_stats_skipped', skipped.map(([reason, n]) => `${n} (${reason})`).join(', '))}`;
  if (failed.length) text += ` ${tn('ab_stats_failed', failed.length)}`;
  return text;
}

export async function render(root, ctx) {
  let data = await ctx.send('ab:getOptions');
  if (!data?.ok) throw new Error(errorText(data, t('ab_err_read')));
  const refresh = async () => {
    const next = await ctx.send('ab:getOptions');
    if (next?.ok) data = next;
  };

  // ---------- filter lists ----------
  const updateStatus = h('span', { class: 'item-desc', id: 'update-status' });
  const updateBtn = h('button', { class: 'btn ghost sm rp refresh-btn', type: 'button', id: 'update-now' }, icon('refresh'), h('span', {}, t('ab_update_now')));
  const ruleTotal = h('b', { id: 'rule-total' }, '0');
  const fill = h('i', { id: 'meter-fill' });
  const meter = h('div', { class: 'meter' },
    h('div', { class: 'meter-top' }, h('span', {}, ruleTotal, ` ${t('ab_rules_active')}`), h('span', { class: 'faint', id: 'meter-limit' }, t('ab_limit', number.format(SAFE_RULES)))),
    h('div', { class: 'meter-bar' }, fill));
  const listBox = h('div', { class: 'lists', id: 'lists' });
  const listsItem = h('div', { class: 'item block' },
    h('div', { class: 'item-row' }, itemText(t('ab_lists_title'), updateStatus, { msgId: 'lists-msg' }), updateBtn),
    meter, listBox);
  listsItem.dataset.searchExtra = data.lists.map((l) => `${listText(l, 'title')} ${listText(l, 'description')}`).join(' ').toLowerCase();
  const listsMsg = rowMsg(listsItem);

  let lastTotal = null;
  function updateMeter() {
    const enabled = new Set(data.settings.enabledLists);
    const total = data.lists.filter((l) => enabled.has(l.id)).reduce((n, l) => n + (l.ruleCount || 0), 0);
    countUp(ruleTotal, total, lastTotal === null ? 900 : 700);
    fill.style.setProperty('--f', String(Math.min(1, total / SAFE_RULES)));
    const over = total > SAFE_RULES;
    meter.classList.toggle('over', over);
    meter.querySelector('#meter-limit').textContent = over
      ? t('ab_limit_over', number.format(SAFE_RULES))
      : t('ab_limit', number.format(SAFE_RULES));
    if (over && lastTotal !== null && lastTotal <= SAFE_RULES) {
      ctx.toast(t('ab_over_toast', number.format(SAFE_RULES)), { icon: 'info' });
    }
    lastTotal = total;
  }

  // The wanted lists are read from the switches themselves (a reply for an earlier switch may still
  // be on its way), and saves go one at a time so an older list never lands last.
  let listQueue = Promise.resolve();
  const switchedOn = () => [...listBox.querySelectorAll('input[data-list]')].filter((i) => i.checked).map((i) => i.dataset.list);

  function renderLists() {
    const enabled = new Set(data.settings.enabledLists);
    listBox.replaceChildren(...data.lists.map((list) => {
      const id = `ab-list-${list.id}`;
      const { input, el } = switchEl({ id, checked: enabled.has(list.id), dataset: { list: list.id }, 'aria-label': listText(list, 'title') });
      input.addEventListener('change', async () => {
        showMsg(listsMsg, '');
        const run = listQueue.then(() => ctx.send('ab:saveSettings', { patch: { enabledLists: switchedOn() } }));
        listQueue = run.catch(() => {});
        const result = await run.catch((err) => ({ ok: false, error: String(err?.message || err) }));
        if (!result?.ok) {
          input.checked = !input.checked;
          return showMsg(listsMsg, errorText(result));
        }
        data.settings = result.settings;
        updateMeter();
        ctx.markSaved();
      });
      const meta = [
        t('ab_list_meta_network', number.format(list.networkFilters)),
        t('ab_list_meta_cosmetic', number.format(list.cosmeticFilters)),
        list.version && t('ab_list_meta_version', list.version),
        (list.sources || []).length && t('ab_list_meta_sources', list.sources.map((s) => s.title).join(', ')),
      ].filter(Boolean).join(' · ');
      return h('label', { for: id },
        h('span', { class: 'lt' }, h('b', {}, listText(list, 'title')), h('span', {}, listText(list, 'description')), h('span', { class: 'meta' }, meta)),
        h('span', { class: 'n', title: t('ab_list_rules_title') }, number.format(list.ruleCount || 0)),
        el);
    }));
  }

  function renderUpdate() {
    const feed = data.feed || {};
    const version = feed.feedVersion && feed.status !== 'current' ? feed.feedVersion : data.bundleVersion;
    let text = t('ab_upd_status', version || '–', dateTime(feed.checkedAt));
    if (feed.status === 'current') text += ` · ${t('ab_upd_current')}`;
    if (feed.status === 'updated') text += ` · ${t('ab_upd_updated', dateTime(feed.updatedAt))}`;
    if (feed.error) text += ` · ${t(feed.status === 'error' ? 'ab_upd_failed' : 'ab_upd_note', feed.error)}`;
    updateStatus.textContent = text;
    updateStatus.classList.toggle('err', feed.status === 'error');
    updateSource.textContent = t('ab_upd_source', data.feedUrl || t('ab_upd_none'));
    autoUpdate.input.checked = data.settings.autoUpdate;
  }

  updateBtn.addEventListener('click', async () => {
    if (updateBtn.classList.contains('busy')) return;
    showMsg(listsMsg, '');
    updateBtn.classList.add('busy');
    updateBtn.disabled = true;
    updateBtn.lastChild.textContent = t('ab_updating');
    const result = await ctx.send('ab:updateFilters');
    await refresh();
    renderUpdate();
    renderLists();
    updateMeter();
    updateBtn.classList.remove('busy');
    updateBtn.disabled = false;
    updateBtn.lastChild.textContent = t('ab_update_now');
    if (!result?.ok) return showMsg(listsMsg, t('ab_upd_fail', errorText(result, t('ab_upd_fail_feed'))));
    ctx.markSaved();
    ctx.toast(t('ab_upd_done'), { icon: 'refresh' });
  });

  const updateSource = h('span', { class: 'item-desc', id: 'update-source' });
  const autoUpdate = toggleRow(ctx, {
    id: 'opt-autoupdate', title: t('ab_auto_update'), checked: data.settings.autoUpdate, desc: updateSource,
    save: (on) => ctx.send('ab:saveSettings', { patch: { autoUpdate: on } }),
  });
  autoUpdate.item.dataset.searchExtra = 'feed update github';

  // ---------- allowlist ----------
  const allowInput = h('input', { class: 'input', id: 'allow-input', placeholder: t('ab_allow_placeholder'), 'aria-label': t('ab_allow_aria'), autocomplete: 'off' });
  const allowForm = h('form', { class: 'inline-form', id: 'allow-form' }, allowInput,
    h('button', { class: 'btn primary sm rp', type: 'submit' }, icon('plus'), t('ab_add')));
  const chips = h('div', { class: 'chips', id: 'allowlist' });
  const allowMsg = msgLine('allow-msg');
  const allowItem = h('div', { class: 'item block' },
    itemText(t('ab_allow_title'), t('ab_allow_desc')),
    allowForm, allowMsg, chips);
  allowItem.dataset.searchExtra = 'allowlist pengecualian domain exceptions allowed sites';

  function renderAllowlist(fresh = null) {
    const list = data.settings.allowlist;
    if (!list.length) return chips.replaceChildren(h('span', { class: 'chips-empty' }, t('ab_allow_empty')));
    chips.replaceChildren(...list.map((domain) => {
      const remove = h('button', { class: 'icon-btn xs', type: 'button', 'aria-label': t('ab_remove_aria', domain), title: t('ab_remove') }, icon('x'));
      const chip = h('span', { class: `domain-chip${domain === fresh ? ' fresh' : ''}` }, h('span', {}, domain), remove);
      remove.addEventListener('click', async () => {
        showMsg(allowMsg, '');
        chip.classList.add('out');
        const [result] = await Promise.all([
          ctx.send('ab:allowlistRemove', { domain }),
          new Promise((r) => { setTimeout(r, 260); }),
        ]);
        if (!result?.ok) {
          chip.classList.remove('out');
          return showMsg(allowMsg, errorText(result));
        }
        await refresh();
        renderAllowlist();
        ctx.markSaved();
      });
      return chip;
    }));
  }

  allowForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    showMsg(allowMsg, '');
    const result = await ctx.send('ab:allowlistAdd', { domain: allowInput.value });
    if (!result?.ok) {
      allowInput.classList.add('err');
      shake(allowInput);
      return showMsg(allowMsg, errorText(result));
    }
    allowInput.classList.remove('err');
    allowInput.value = '';
    const before = new Set(data.settings.allowlist);
    await refresh();
    renderAllowlist(data.settings.allowlist.find((d) => !before.has(d)));
    ctx.markSaved();
  });
  allowInput.addEventListener('input', () => allowInput.classList.remove('err'));

  // ---------- custom filters ----------
  const custom = h('textarea', {
    class: 'input', id: 'custom', spellcheck: 'false', 'aria-label': t('ab_custom_title'),
    placeholder: t('ab_custom_placeholder'),
  });
  custom.value = data.settings.customFilters;
  const customMsg = h('span', { class: 'st-msg', id: 'custom-msg', role: 'status' });
  const saveCustom = button(t('ab_save_filters'), { id: 'save-custom', ic: 'check', cls: 'btn primary sm rp' });
  const code = (text) => h('code', {}, text);
  const customItem = h('div', { class: 'item block' },
    itemText(t('ab_custom_title'), t('ab_custom_desc')),
    custom,
    h('div', { class: 'form-foot' }, customMsg, saveCustom),
    h('p', { class: 'help' },
      code('||domain.com^'), ` ${t('ab_help_domain')} · `,
      code(t('ab_help_ex_ads')), ` ${t('ab_help_url')} · `,
      code('||cdn.com^$script,third-party'), ` ${t('ab_help_third')} · `,
      code(t('ab_help_ex_site')), ` ${t('ab_help_hide_site')} · `,
      code(t('ab_help_ex_all')), ` ${t('ab_help_hide_all')} · `,
      code(t('ab_help_ex_allow')), ` ${t('ab_help_allow')}`));
  customItem.dataset.searchExtra = 'custom adblock plus sintaks syntax filters';
  if (data.settings.customFilters.trim()) customMsg.textContent = describeStats(data.custom);
  saveCustom.addEventListener('click', async () => {
    const result = await ctx.send('ab:saveCustomFilters', { text: custom.value });
    customMsg.classList.remove('err');
    if (!result?.ok) {
      customMsg.classList.add('err');
      customMsg.textContent = errorText(result);
      return;
    }
    const problem = Object.keys(result.stats.skipped || {}).length || result.failed.length;
    customMsg.classList.toggle('err', !!problem);
    customMsg.textContent = t('ab_saved', describeStats(result.stats, result.failed));
    ctx.burst(saveCustom, 18);
    ctx.markSaved();
  });

  // ---------- behaviour switches ----------
  const setting = (key) => (on) => ctx.send('ab:saveSettings', { patch: { [key]: on } });
  const badge = toggleRow(ctx, { id: 'opt-badge', title: t('ab_badge_title'), desc: t('ab_badge_desc'), checked: data.settings.showBadge, save: setting('showBadge') });
  const youtube = toggleRow(ctx, { id: 'opt-youtube', title: t('ab_yt_title'), desc: t('ab_yt_desc'), checked: data.settings.youtube, save: setting('youtube') });
  const menu = toggleRow(ctx, { id: 'opt-menu', title: t('ab_menu_title'), desc: t('ab_menu_desc'), checked: data.settings.contextMenu, save: setting('contextMenu') });

  // ---------- about / credits ----------
  const sources = new Map();
  for (const list of data.lists) for (const s of list.sources || []) sources.set(s.title, s);
  const credits = h('div', { class: 'credits', id: 'credits' }, [...sources.values()].map((s) => h('div', { class: 'credit' },
    h('b', {}, s.title),
    h('a', { href: s.homepage, target: '_blank', rel: 'noopener' }, s.homepage),
    h('span', {}, t('ab_license', s.license)))));
  const built = h('p', { class: 'note', id: 'built' });
  const total = h('b', { id: 'total' }, t('ab_total_blocked', number.format(data.totalBlocked)));
  const aboutItem = h('div', { class: 'item block' },
    itemText(t('ab_about_title'), h('span', { class: 'item-desc' },
      `${t('ab_about_desc')} `,
      total, '.')),
    credits, built);
  aboutItem.dataset.searchExtra = 'kredit lisensi tentang statistik credits license about stats'; // i18n-ok: search keywords in both languages
  fetch(chrome.runtime.getURL('modules/adblock/lists.json')).then((r) => r.json()).then((lists) => {
    built.textContent = t('ab_built', new Date(lists.builtAt).toLocaleString(LOCALE), lists.feedVersion);
  }).catch(() => {});

  // Jalur groups the rows under these labels (Semesta hides them).
  const behaviour = h('p', { class: 'item-sub' }, t('ab_behaviour'));
  const exceptions = h('p', { class: 'item-sub' }, t('ab_exceptions'));
  tagRows({ lists: listsItem, behaviour, autoupdate: autoUpdate, youtube, badge, menu, exceptions, allow: allowItem, custom: customItem, about: aboutItem });
  root.replaceChildren(listsItem, behaviour, autoUpdate.item, exceptions, allowItem, customItem, badge.item, youtube.item, menu.item, aboutItem);
  renderLists();
  renderUpdate();
  renderAllowlist();
  // The meter counts up once the section is on screen (the page reveals after every section rendered).
  requestAnimationFrame(updateMeter);
}
