globalThis.MCU_STYLES = {
  semesta: {
    name: 'Semesta', accents: ['solar', 'ion', 'nova'], welcome: true, sky: true,
    sheets: {
      tokens: '/ui/tokens.css',
      components: '/ui/components.css',
      popup: '/popup.css',
      options: '/options.css',
      newtab: '/modules/tabs/newtab.css',
      board: '/modules/notes/board.css',
      lock: '/modules/lock/screen.css',
      editor: '/modules/shot/editor.css',
      'panel/tabs': '/modules/tabs/panel.css',
      'panel/translate': '/modules/translate/panel.css',
      'panel/adblock': '/modules/adblock/panel.css',
      'panel/notes': '/modules/notes/panel.css',
      'panel/shot': '/modules/shot/panel.css',
      'panel/lock': '/modules/lock/panel.css',
      'panel/unlock': '/modules/unlock/panel.css',
      'settings/notes': '/modules/notes/settings.css',
      'page/notes': '/modules/notes/content.css',
      'page/picker': '/modules/adblock/picker.css',
      'page/shot': '/modules/shot/content.css',
      'page/yt': '/modules/translate/yt.css',
      'page/article': '/modules/translate/article.css',
    },
  },
  jalur: {
    name: 'Jalur', accents: ['sinyal', 'rel', 'rambu'], welcome: false, sky: false, gate: true, // gate: lock screen as two doors (modules/lock/gate.js)
    sectionOrder: ['umum', 'tabs', 'translate', 'adblock', 'notes', 'shot', 'lock', 'unlock', 'about'], // Settings sections and index (DOM order)
    rowOrder: { // optional per-section order of rows by data-row (rows not named stay first, in their own order)
      umum: ['theme', 'motion', 'accent', 'welcome', 'group', 'tabs', 'adblock', 'lock'],
      tabs: ['dashboard', 'close', 'backup', 'bookmarks'],
      translate: ['key', 'lang', 'subtitles', 'articles', 'cap', 'cache', 'sites'],
      adblock: ['lists', 'behaviour', 'autoupdate', 'youtube', 'badge', 'menu', 'exceptions', 'allow', 'custom', 'about'],
      notes: ['font', 'size', 'color', 'date', 'board', 'pages', 'backup', 'clear'],
      lock: ['enabled', 'locknow', 'idle', 'screen', 'change', 'recovery', 'incognito'],
    },
    themeAction: true, // the theme button shows the theme a click switches to
    // Palette rows, by label start (DOM order; others follow in their own order). Matched against the Indonesian sort label of each command id (dashboard/palette.js SORT_LABEL).
    paletteOrder: ['Buat koleksi baru', 'Buat ruang baru', 'Simpan sesi', 'Hapus tab duplikat', 'Lipat semua koleksi', 'Bentangkan semua koleksi', 'Tampilkan tab terbuka', 'Lihat semua catatan', 'Kunci browser', 'Ganti tema', 'Buka pengaturan', 'Tunjukkan kerangka', 'Ekspor data', 'Impor data', 'Impor bookmark', 'Pintasan keyboard'], // i18n-ok: label starts that match the Indonesian palette rows
    strip: true, // Tab Manager: spaces as a strip under the title, open tabs as a tray at the bottom (DOM order follows, see dashboard/layout.js)
    bar: true, // Settings: top bar with the search, section index under the title
    tools: true, // Screenshot editor: tools in the header, options in a bar under the image (DOM order follows, see modules/shot/layout.js)
    panelOrder: { tabs: ['.cur-tab', '#save-tab', '#save-session', '.lbl-sm', '.select-wrap', '.tm-new-name', '.check', '#status', '#open-dashboard'] }, // popup panel rows (DOM order, so focus order matches)
    moduleOrder: ['tabs', 'translate', 'adblock', 'notes', 'shot', 'lock', 'unlock'], // popup card order (DOM order, so focus order matches)
    sheets: Object.fromEntries(['tokens', 'components', 'popup', 'options', 'newtab', 'board', 'lock', 'editor',
      'panel/tabs', 'panel/translate', 'panel/adblock', 'panel/notes', 'panel/shot', 'panel/lock', 'panel/unlock',
      'settings/notes', 'page/notes', 'page/picker', 'page/shot', 'page/yt', 'page/article'].map((k) => [k, `/ui/styles/jalur/${k.replace('/', '-')}.css`])),
  },
};
globalThis.MCU_DEFAULT_STYLE = 'semesta';
