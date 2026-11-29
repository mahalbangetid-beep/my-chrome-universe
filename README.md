<div align="center">

**English** · [Bahasa Indonesia](README.id.md)

<img src="assets/screenshots/hero.png" alt="My Chrome Universe: Tab Manager dashboard and extension popup" width="100%">

# My Chrome Universe

**One Chrome extension for everyday browsing, and none of your data ever leaves your browser.**

Ad Blocker · Tab Manager · Sticky Notes · Translate & Summarize · Screenshot · Right-Click Unlock · Browser Lock

[![Manifest V3](https://img.shields.io/badge/Manifest-V3-4285F4?logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
[![Chrome 121+](https://img.shields.io/badge/Chrome-121%2B-34A853?logo=googlechrome&logoColor=white)](#-installation)
[![License GPLv3](https://img.shields.io/badge/License-GPLv3-blue)](LICENSE.txt)
[![100% local](https://img.shields.io/badge/Data-100%25%20local-5EEAD4)](#-privacy-is-the-foundation)
[![No telemetry](https://img.shields.io/badge/Telemetry-none-FF5C7A)](#-privacy-is-the-foundation)
[![No build step](https://img.shields.io/badge/Build-not%20needed-FFB547)](#-installation)

[Install](#-installation) · [Features](#-features) · [Privacy](#-privacy-is-the-foundation) · [Shortcuts](#%EF%B8%8F-keyboard-shortcuts) · [FAQ](#-faq)

</div>

---

## 🌌 Why My Chrome Universe exists

Most free extensions are paid for with your data. Ad blockers sell "acceptable ads", tab managers want an account and keep your tabs on their servers, note apps sync everything to the cloud, and nearly all of them quietly send telemetry.

**My Chrome Universe (MCU) is built on the opposite principle: privacy is not a feature, it is the foundation.**

- 🔒 **Your data stays in your browser.** Saved tabs, notes, screenshots and settings live in Chrome's local storage. There is no MCU server, because there doesn't need to be one.
- 👤 **No account.** Install it and use it. No sign-up, no login, no email.
- 📡 **No telemetry, analytics or trackers.** MCU does not count, log or report anything about how you browse.
- 🚫 **No "Acceptable Ads".** Ads are blocked because you want them blocked, not let through because someone paid.
- 🧾 **Fully open.** Every line of code is in this repo. No code is downloaded from elsewhere and run.
- 🧩 **One extension instead of seven.** Fewer extensions means fewer parties that can read your pages.
- 🌍 **Speaks your language.** The interface is in English or Indonesian and simply follows Chrome's own language. Nothing to set up.

> [!NOTE]
> Only two things ever reach the internet, and both are out in the open. See [Where MCU connects](#where-mcu-connects).

---

## ✨ At a glance

<div align="center">
<img src="assets/screenshots/popups.png" alt="MCU popup: home, Ad Blocker, Translate & Summarize, Browser Lock" width="100%">
<sub>The extension popup: module home, Ad Blocker, Translate & Summarize, and Browser Lock.</sub>
</div>

<br>

| Module | What it does | Needs the internet? |
|---|---|---|
| 🛡️ **Ad Blocker** | Blocks ads, trackers, dangerous sites and YouTube video ads | Only to update filter lists (can be turned off) |
| 🗂️ **Tab Manager** | Replaces the New Tab page with a dashboard of Spaces and Collections for saved tabs | No |
| 📝 **Sticky Notes** | Pins colourful notes right onto any web page | No |
| 🌐 **Translate & Summarize** | Translates YouTube subtitles, articles, X, Reddit and WhatsApp Web, and summarizes videos | Yes, only when you click, using your own Claude API key |
| 📸 **Screenshot** | Captures an area, the visible screen or a full page, then lets you edit it | No |
| 🖱️ **Right-Click Unlock** | Brings back right-click, text selection and copy on sites that block them | No |
| 🔐 **Browser Lock** | Locks the browser with a password, including when Chrome starts | No |

Each module can be switched on or off on its own from the popup. A switched-off module goes fully quiet: its menus, shortcuts and scripts stop too.

---

## 📑 Contents

- [Why My Chrome Universe exists](#-why-my-chrome-universe-exists)
- [Installation](#-installation)
- [Features](#-features)
  - [Ad Blocker](#%EF%B8%8F-ad-blocker)
  - [Tab Manager](#%EF%B8%8F-tab-manager)
  - [Sticky Notes](#-sticky-notes)
  - [Translate & Summarize](#-translate--summarize)
  - [Screenshot](#-screenshot)
  - [Right-Click Unlock](#%EF%B8%8F-right-click-unlock)
  - [Browser Lock](#-browser-lock)
  - [Look: styles, themes, motion](#-look-styles-themes-motion)
- [Keyboard shortcuts](#%EF%B8%8F-keyboard-shortcuts)
- [Privacy is the foundation](#-privacy-is-the-foundation)
- [Limits you should know](#%EF%B8%8F-limits-you-should-know)
- [FAQ](#-faq)
- [For developers](#%EF%B8%8F-for-developers)
- [License and credits](#-license-and-credits)

---

## 🚀 Installation

MCU is not on the Chrome Web Store yet. Installing it is still easy: no build step, no npm, no extra tools.

**Requirements:** Google Chrome (or a Chromium-based browser such as Edge or Brave), **version 121 or newer**.

### Option 1: Download the ZIP (easiest)

1. Go to [**Releases**](https://github.com/mahalbangetid-beep/my-chrome-universe/releases/latest) and download `my-chrome-universe-vX.Y.Z.zip`.
2. Unzip it into a folder you **won't delete**, for example `Documents/my-chrome-universe`. Chrome loads the extension straight from this folder.
3. Open `chrome://extensions` in the address bar.
4. Turn on **Developer mode** (top right).
5. Click **Load unpacked** and pick the unzipped folder (the one that contains `manifest.json`).
6. Done. A **"Set password"** tab opens on its own. See [First steps](#first-steps).

### Option 2: Clone with Git

```bash
git clone https://github.com/mahalbangetid-beep/my-chrome-universe.git
```

Then follow steps 3 to 6 above and pick the `my-chrome-universe` folder. To update, run `git pull` and press the ↻ (reload) button on the MCU card in `chrome://extensions`.

### First steps

1. **Create a browser password** (at least 4 characters). Other modules stay unavailable until a password exists.
2. **Write down the recovery code** you are shown (format `XXXX-XXXX-XXXX-XXXX-XXXX`). It is shown only once and is the only way back in if you forget your password.
3. **Pin the MCU icon** to the toolbar (puzzle icon 🧩 → pin) so the popup is one click away.
4. *(Optional)* To lock Incognito windows too, open `chrome://extensions` → MCU **Details** → turn on **Allow in Incognito**.
5. *(Optional)* To use translation, paste a Claude API key in **Settings → Translate & Summarize**.

> [!TIP]
> MCU speaks English or Indonesian and follows Chrome's language: set Chrome to Indonesian (`chrome://settings/languages`) and MCU switches to Indonesian, including the Indonesian ad filter list.

---

## 🧭 Features

### 🛡️ Ad Blocker

Blocks ads, trackers and dangerous sites with Chrome's built-in `declarativeNetRequest`. The filter lists ship inside the extension, so MCU works offline from the first minute.

<div align="center">
<img src="assets/screenshots/picker.png" alt="Element picker highlighting an element to block" width="80%">
<br><sub>Element picker: point at an ad, click, then Block.</sub>
</div>

<br>

- **Five filter lists** you can switch on one by one:

  | List | Default | Contents |
  |---|---|---|
  | **Ads** | ✅ On | EasyList, uBlock filters (+ Quick fixes, Unbreak), AdGuard Base, ABP Anti-Circumvention, Adblock Warning Removal |
  | **Security** | ✅ On | uBlock Badware risks, Resource abuse, NoCoin (crypto miners) |
  | **Indonesia** | On automatically when the browser language is Indonesian | ABPindo, AdBlockID |
  | **Privacy** | Off | EasyPrivacy, uBlock Privacy (trackers) |
  | **Annoyances** | Off | Fanboy Annoyance, uBlock Annoyances, Cookie Notices, AdGuard Annoyances (pop-ups, cookie banners) |

- **YouTube video ad blocking.** Ads are stripped from the player data before they can play, with an automatic skip as a fallback.
- **Element picker ("Block element…").** From the right-click menu or the popup: highlight an element, tune the scope with a slider, preview, then block. The result is saved as your own filter.
- **Allowed sites.** Turn blocking off for one site (subdomains included) with a single switch.
- **Pause everywhere.** Stop all blocking for a while with one click.
- **My filters.** Write your own filters in Adblock Plus syntax: `||domain^`, URL patterns, `$script,third-party` options, `domain##selector`, and `@@` exceptions.
- **Counters.** Blocked counts show on the toolbar icon, in the popup ("on this page", "Total blocked", "Active rules") and on the dashboard.
- **Daily filter updates.** Lists update themselves once a day. Every file is checked with SHA-256 and may only contain block or hide-element rules, never code. You can turn this off.
- **Rule-limit meter.** MCU warns you when active rules go past Chrome's safe limit (30,000).

### 🗂️ Tab Manager

Replaces the **New Tab** page with a dashboard for saving and organising tabs. The structure is **Spaces → Collections → Tabs**.

<div align="center">
<img src="assets/screenshots/dashboard-dark.png" alt="Tab Manager dashboard (dark theme)" width="100%">
<sub>The New Tab dashboard: Spaces on the left, Collections in the middle, Open tabs on the right.</sub>
</div>

<br>

- **Spaces** keep contexts apart (e.g. *Work* and *Personal*). Each Space has a **"Saved"** collection as its inbox.
- **Collections** can be starred, folded, renamed (double-click), moved to another Space and cleaned of duplicate tabs. There are also **Open all**, **Open in new window**, **Open as tab group** (a named Chrome tab group) and **Copy all URLs**.
- **Drag and drop.** Drag open tabs into a collection or Space, reorder cards and collections, or drop links from anywhere.
- **"Open tabs" panel.** See every tab in every window, **Save session** in one go, save tabs one at a time, and **Remove duplicates**.
- **Safe deletes.** Every delete can be taken back with **Undo**.

<div align="center">
<img src="assets/screenshots/palette.png" alt="Ctrl+K command palette" width="100%">
<sub>Command palette (<kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>K</kbd> or <kbd>/</kbd>): search tabs, collections and notes, or run a command.</sub>
</div>

<br>

- **Command palette.** Search saved tabs, notes and collections. Run commands such as *Save session*, *Lock browser*, *Remove duplicate tabs*, *Switch theme*, *Export/Import data*, *Import Chrome bookmarks* or *Go to space…*.
- **Address bar search.** Type `tm` and a space to search saved tabs straight from the omnibox.
- **Popup.** Save the active tab or every tab in the window to a collection of your choice (or a new one), with an option to **close tabs after saving**.
- **Backup and import.** Export/import **JSON** (choose *Add* or *Replace all*), import **Toby** export files, and **import Chrome bookmarks** (each folder becomes a collection). The bookmarks permission is only requested when you click that button.
- **"Show the Tab Manager layout"** guide explains the dashboard's four zones the first time you open it.

<details>
<summary><b>See the dashboard in the light theme</b></summary>
<br>
<img src="assets/screenshots/dashboard-light.png" alt="Tab Manager dashboard (light theme)" width="100%">
</details>

### 📝 Sticky Notes

Pin colourful notes right on top of a web page. Open that page again and your notes are back in the same place.

<div align="center">
<img src="assets/screenshots/notes-page.png" alt="Sticky notes on a web page" width="80%">
<br><sub>Notes can be dragged, resized, pinned and coloured.</sub>
</div>

<br>

- **Three ways to add a note:** **Add new note** in the popup, right-click **"Add a note here"** (selected text becomes the note), or a shortcut you set yourself.
- **Drag and resize**, in **7 colours**: Surya, Ion, Nova, Nebula, Langit, Bulan, Malam.
- **Pin to screen.** The note stays in view while the page scrolls.
- **Collapse to icon.** Shrink a note to a small orb so it doesn't cover the page.
- **Copy text**, **Delete** (with undo), and the **last-edited date** in the note bar.
- **Saved per page address**, and they come back on SPA sites (YouTube, Reddit, etc.) as you move between pages. One site can never read another site's notes.

<div align="center">
<img src="assets/screenshots/notes-board.png" alt="All notes board on the dashboard" width="100%">
<sub>"All notes" board: every note from every page in one place, with search.</sub>
</div>

<br>

- **All-notes board** with search across text, title and address, plus **Show on its page**.
- **Settings:** colour for new notes, font (Sans/Serif/Mono), text size, and whether the date shows.
- **Backup:** export as **JSON** or **CSV**, import JSON (merge or replace).

### 🌐 Translate & Summarize

High-quality translation by **Claude** (Anthropic), with **your own API key**. MCU has no middleman server: requests go straight from your browser to Anthropic.

> [!IMPORTANT]
> **Nothing is translated automatically.** Text is sent to Anthropic **only after you click** a translate button. Until you click, not a single word leaves your browser. Language detection runs on your device.

<div align="center">
<img src="assets/screenshots/youtube.png" alt="Translated subtitles in the YouTube player" width="80%">
<br><sub>"Translate subtitles" and "Summarize" buttons in the corner of a YouTube video.</sub>
</div>

<br>

| Where | What you can do |
|---|---|
| **YouTube** | **Translate subtitles**: the translation shows right in the player. **Summarize**: the video summary is saved as a Sticky Note on the video page. |
| **Articles and blogs** | **Translate this page**, then switch between **Show original** and **Show translation**. Links and formatting stay intact. |
| **X (Twitter)** | A **Translate** button under every foreign-language post. |
| **Reddit** | A **Translate** button on each post and comment (new Reddit and old.reddit.com). |
| **WhatsApp Web** | **Translate** any incoming message, plus a **Change to English** button for the message you are typing. Nothing is ever sent for you; you still press Enter. |

- **Target language:** follows your browser's language by default (English if Chrome's language isn't on the list), and you can change it any time: Indonesian, English, Malay, Japanese, Korean, Chinese, Arabic, Spanish, French, German.
- **Daily spending cap** (default **US$0.50**). Once it is reached, translation stops until the next day. Today's usage shows in the popup.
- **Translation cache.** Videos and pages you translated before open again **for free** from the local cache. You can clear the cache any time.
- **Sites not to translate** hides the buttons on chosen sites.

**Getting an API key:** sign up at [console.anthropic.com](https://console.anthropic.com/), create an API key (`sk-ant-…`), and paste it into **Settings → Translate & Summarize**. You pay Anthropic directly for what you use; MCU takes nothing.

### 📸 Screenshot

<div align="center">
<img src="assets/screenshots/shot-chooser.png" alt="Screenshot mode chooser" width="80%">
<br><sub>Three modes: Select area, Visible screen and Full page.</sub>
</div>

<br>

- **Select area** (<kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd>): drag a box, then draw on it, copy it or download it right there on the page.
- **Visible screen**: capture what is currently in view.
- **Full page**: MCU scrolls the page by itself and stitches it into one image (up to 16,000 px). Sticky headers are hidden so they don't repeat.
- Start it from the right-click **"Screenshot…"**, the keyboard shortcut or the popup.

<div align="center">
<img src="assets/screenshots/shot-editor.png" alt="Screenshot editor" width="100%">
<sub>Editor: pen, arrow, box, text, highlighter, blur and crop.</sub>
</div>

<br>

- **Full editor:** Select/move (<kbd>V</kbd>), Pen (<kbd>P</kbd>), Arrow (<kbd>A</kbd>), Box (<kbd>R</kbd>), Text (<kbd>T</kbd>), Highlighter (<kbd>H</kbd>), **Blur** that really pixelates (<kbd>B</kbd>), and Crop (<kbd>C</kbd>).
- **Undo and Redo** (<kbd>Ctrl</kbd>+<kbd>Z</kbd> / <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd>), 6 colours and a thickness slider.
- **Copy to clipboard** or **Download** as **PNG** or **JPG**.
- Only the **last 5 screenshots** are kept, all on your device (IndexedDB). Nothing is uploaded anywhere.

### 🖱️ Right-Click Unlock

Many sites block right-click, text selection or copying. This module **turns them back on**, everywhere, right away.

- Restores **right-click**, **text selection** and **copy** (Ctrl+C).
- Ships with an **exclusion list** for web apps that need their own right-click: Google Docs/Drive/Gmail, Figma, Canva, Notion, Miro, Office, VS Code for the web, Discord, WhatsApp Web, Telegram Web, Slack, YouTube and more.
- From the popup: **Turn off for this site** or **Turn on for this site**. The exclusion list can be edited or reset to the default.

### 🔐 Browser Lock

Lock your browser with a password so nobody can look at your tabs and data while you are away from the computer.

<table>
<tr>
<td width="50%"><img src="assets/screenshots/lock.png" alt="Lock screen"></td>
<td width="50%"><img src="assets/screenshots/lock-recovery.png" alt="Recovery code"></td>
</tr>
<tr>
<td align="center"><sub>Lock screen</sub></td>
<td align="center"><sub>Recovery code, shown only once</sub></td>
</tr>
</table>

- **Always locked when Chrome starts.**
- **Lock any time:** <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>L</kbd>, **Lock now** in the popup, the **Lock** chip on the dashboard, or the command palette.
- **Auto-lock** after a period of inactivity (0 to 240 minutes) and **when the computer's screen locks**.
- **Your tabs are safe.** While locked, every tab is closed and its address remembered. After unlocking, they all come back. Tabs opened while locked are held too.
- **Recovery code** in case you forget your password; you can make a new one any time.
- **Guessing protection:** after 5 wrong attempts, a wait kicks in that keeps doubling (30 seconds up to 15 minutes).
- **Your password is never stored.** Only a **PBKDF2-SHA256 (310,000 iterations)** hash with a random salt is kept. The recovery code is stored as a hash too.
- Turning Browser Lock off **requires the current password**.

### 🎨 Look: styles, themes, motion

MCU has **two complete design styles** you can switch between at any time. The change applies to every extension page at once.

<div align="center">
<img src="assets/screenshots/styles.png" alt="Semesta and Jalur styles side by side" width="100%">
</div>

<br>

- **Semesta style** (default): a space theme with a starry sky, nebulae, orbits and a *"Welcome to My Chrome Universe"* intro animation. Accent colours: Surya, Ion, Nova.
- **Jalur style**: inspired by road signs, flat and bold, with its own layouts (sliding doors on the lock screen, the tool palette in the editor header). Accent colours: Sinyal, Rel, Rambu.
- **Theme:** Auto (follows the system), Light ("dawn sky") or Dark ("night space").
- **Motion level:** Full, Balanced or Minimal. Minimal is picked automatically when your system asks for *reduced motion*.
- **Fonts ship inside the extension** (Plus Jakarta Sans, Unbounded, JetBrains Mono), so there are no requests to Google Fonts or any CDN.

<details>
<summary><b>See the Settings page and more of the Jalur style</b></summary>
<br>
<img src="assets/screenshots/settings.png" alt="Settings page" width="100%">
<br><br>
<img src="assets/screenshots/jalur-lock.png" alt="Lock screen in the Jalur style" width="100%">
<br><br>
<img src="assets/screenshots/jalur-editor.png" alt="Screenshot editor in the Jalur style" width="100%">
</details>

All settings live on one page (**Settings**, the ⚙️ icon in the popup), with search and a **Saved** indicator.

---

## ⌨️ Keyboard shortcuts

| Shortcut | Action |
|---|---|
| <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>L</kbd> | Lock the browser now |
| <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>S</kbd> | Save every tab in this window as a collection |
| <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>D</kbd> | Save the active tab to the "Saved" collection |
| <kbd>Alt</kbd>+<kbd>Shift</kbd>+<kbd>P</kbd> | Area screenshot |
| *(set your own)* | New sticky note on this page |
| <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>K</kbd> or <kbd>/</kbd> | Command palette (on the dashboard) |
| `tm` + <kbd>Space</kbd> | Search saved tabs from the address bar |

Every shortcut can be changed at `chrome://extensions/shortcuts`.

**Right-click menu:** *Block element…* · *Tab Manager* (Save this tab, Save all tabs, Open Tab Manager) · *Add a note here* · *Screenshot…*

---

## 🔏 Privacy is the foundation

### Where your data is kept

Everything stays **inside your own Chrome profile**:

| Data | Where |
|---|---|
| Saved tabs, notes, settings, your filters, translation cache | `chrome.storage.local` |
| Lock state, tabs being held while locked | `chrome.storage.session` (cleared when Chrome closes) |
| The last 5 screenshots | The extension's own IndexedDB |
| Browser Lock password | **Not stored**, only a PBKDF2 hash |
| Claude API key | **Encrypted** (AES-GCM) with a key unlocked by your Browser Lock password; readable only while the browser is unlocked |

MCU **does not use** `chrome.storage.sync`, so your data isn't synced to your Google account either. To move data to another computer, use **Export** in Tab Manager and Sticky Notes.

### Where MCU connects

Exactly two destinations, nothing else:

| Destination | When | What is sent |
|---|---|---|
| **Ad filter feed** (`mahalbangetid-beep.github.io/ad-blocker-filters`) | Once a day, or when you click **Update now**. Can be turned off. | **No personal data.** Just GET requests that download the latest filter lists. |
| **Anthropic API** (`api.anthropic.com`) | **Only when you click** a translate or summarize button, and only if you have entered an API key. | The text you want translated or summarized, together with your own API key. |

No analytics, telemetry, error reporting, ads or remote code. Site icons come from Chrome's local favicon cache.

### Permissions requested, and why

| Permission | What for |
|---|---|
| `declarativeNetRequest` | Blocking ads and trackers with Chrome's built-in engine |
| `storage`, `unlimitedStorage` | Keeping data locally (filter lists and notes can be large) |
| `tabs`, `tabGroups` | Saving, opening and grouping tabs; closing tabs when the browser locks |
| `scripting` | Showing notes, the element picker, screenshot tools and translate buttons on pages |
| `webNavigation` | Bringing notes back when you move between pages on SPA sites |
| `webRequest` | Declared in the manifest. The current code doesn't use it; blocking is done by `declarativeNetRequest` |
| `contextMenus` | The right-click menu |
| `alarms` | The daily filter update schedule |
| `idle` | Auto-lock on inactivity or when the computer's screen locks |
| `favicon` | Showing site icons from Chrome's local cache |
| `<all_urls>` | Blocking ads, placing notes and showing translate buttons on any site |
| `bookmarks` *(optional)* | Requested only when you click **Import Chrome bookmarks** |

---

## ⚠️ Limits you should know

We would rather be honest than overpromise:

- **Browser Lock locks the browser, not the computer.** It stops other people from using your browser directly, but someone with technical know-how can still disable the extension, use another Chrome profile or read Chrome's own files on disk (history, cookies, saved passwords). For real protection, also [lock the computer itself](#%EF%B8%8F-lock-the-computer-not-just-the-browser). Incognito windows are only locked if MCU is allowed in Incognito.
- **The Claude API key is encrypted with your Browser Lock password** and can only be read while the browser is unlocked. If you turn Browser Lock off, the key is stored unencrypted again and Settings shows a warning. If you reset your password with the recovery code, the key stays readable.
- **The Ad Blocker is not uBlock Origin.** Because of Manifest V3 limits, some advanced filter syntax isn't supported; such filters are skipped and counted. YouTube ad blocking depends on YouTube's current player format and can stop working if YouTube changes it.
- **Translate buttons on X, Reddit and WhatsApp Web** depend on those sites' page structure. If a site changes, its button may disappear until MCU is updated. YouTube translation works on `www.youtube.com` only (not Shorts, embeds or m.youtube.com).
- **No sync between devices** (on purpose). Use export/import to move your data.
- **Removing the extension deletes all of its data.** Export your tabs and notes before uninstalling.

### 🛡️ Lock the computer, not just the browser

Browser Lock keeps people out of your browser. To protect **everything** Chrome stores (history, saved passwords, cookies and MCU's own data) against someone who can reach your files, protect the computer itself:

1. **Give your computer account a password**, and don't share the account. Create a separate account (or a guest account) for anyone else who uses the machine.
2. **Turn on automatic screen lock** after a few minutes of inactivity, and lock the screen when you walk away (<kbd>Super</kbd>+<kbd>L</kbd> on Linux and Windows, <kbd>Ctrl</kbd>+<kbd>⌘</kbd>+<kbd>Q</kbd> on macOS). MCU's "Lock when screen locks" setting then locks the browser at the same moment.
3. **Encrypt the disk**, so a stolen laptop or a removed drive gives away nothing:
   - **Windows:** BitLocker or Device Encryption (Settings → Privacy & security → Device encryption).
   - **macOS:** FileVault (System Settings → Privacy & Security → FileVault).
   - **Linux:** choose *Encrypt the new installation* (LUKS) when installing. On an existing system it takes a backup and a reinstall, or an encrypted home folder.
4. **Keep the recovery code off the computer**, for example on paper or in a password manager on your phone.

---

## ❓ FAQ

<details>
<summary><b>Is MCU really free?</b></summary>
<br>
Yes. MCU is free, open source (GPLv3), ad-free, and has no paid tier. The only possible cost is Claude API usage if you use translation, and you pay that to Anthropic directly from your own account.
</details>

<details>
<summary><b>Do I have to use every module?</b></summary>
<br>
No. Switch off the modules you don't need from the popup. One exception: Browser Lock asks you to create a password on first install. After that you can switch it off (by entering that password).
</details>

<details>
<summary><b>I forgot my password and my recovery code. What now?</b></summary>
<br>
Without either, MCU can't be unlocked. The only way out is to remove and reinstall the extension, and <b>all MCU data will be lost</b>. Keep your recovery code somewhere safe and export important data regularly.
</details>

<details>
<summary><b>Why did my New Tab page change?</b></summary>
<br>
Tab Manager replaces the New Tab page with its dashboard. That is how the Tab Manager module works.
</details>

<details>
<summary><b>Why do I need my own API key for translation?</b></summary>
<br>
So that no middleman server ever sees your text. With your own key, text goes straight from your browser to Anthropic, and only when you click.
</details>

<details>
<summary><b>Does it work in Edge, Brave or Opera?</b></summary>
<br>
MCU is built and tested in Google Chrome. Chromium-based browsers version 121+ can usually load it the same way (Load unpacked), but they haven't been officially tested.
</details>

<details>
<summary><b>How do I update MCU?</b></summary>
<br>
If you installed from the ZIP: download the latest release, replace the contents of your old folder with the new files (same folder, same location), then click ↻ in <code>chrome://extensions</code>. Your data stays safe as long as the extension isn't removed. If you use Git: <code>git pull</code>, then ↻.
</details>

---

## 🛠️ For developers

MCU is written in **plain JavaScript (ES modules), HTML and CSS**, with no framework, bundler or build step. The repo root is the extension folder.

```
my-chrome-universe/
├── manifest.json          # Manifest V3
├── background.js          # Service worker: loads each module's background
├── popup.* · options.*    # Popup and Settings page
├── core/                  # Module registry, lock gate, context menus, shared helpers
├── ui/                    # Design tokens, Semesta/Jalur styles, icons, motion, fonts
├── modules/
│   ├── adblock/           # Ad Blocker: DNR rules, cosmetic filters, element picker, YouTube
│   ├── tabs/              # Tab Manager and the New Tab dashboard
│   ├── notes/             # Sticky Notes
│   ├── translate/         # Translate & Summarize
│   ├── shot/              # Screenshot and editor
│   ├── unlock/            # Right-Click Unlock
│   └── lock/              # Browser Lock
└── tools/shots/           # Screenshot tests (Playwright)
```

**Self-checks** (Node.js 20+, no dependencies):

```bash
for f in $(git ls-files '*.check.mjs'); do node "$f" || echo "FAILED: $f"; done
```

**Visual tests** with Playwright (pixel comparison against the Semesta baselines):

```bash
npm --prefix tools/shots install
npx --prefix tools/shots playwright install chromium
npm --prefix tools/shots test
```

**Building the release ZIP** (`tools/`, `docs/` and `assets/` are left out automatically via `.gitattributes`):

```bash
git archive --format=zip --prefix=my-chrome-universe/ -o my-chrome-universe.zip HEAD
```

### Translations

UI text lives in `tools/i18n/*.json` (one file per area, each key with `en` and `id` text; `{1}` marks a substitution). After editing:

```bash
node tools/i18n/build.mjs        # writes _locales/en and _locales/id
node tools/i18n/i18n.check.mjs   # every key exists, no untranslated text left in the code
```

Adding a language means adding its text to every key and to `LANGS` in `tools/i18n/lib.mjs`.

### Contributing

Bug reports and pull requests are very welcome. Before you send a PR:

1. Keep the privacy promise: **no** telemetry, accounts, remote code, or new network requests without a clear reason documented in this README.
2. Run the self-checks above.
3. For visual changes, include before and after screenshots.

---

## 📜 License and credits

My Chrome Universe is released under the **[GNU General Public License v3.0](LICENSE.txt)**.

Thanks to the maintainers of the filter lists the Ad Blocker is built on:
[EasyList & EasyPrivacy](https://easylist.to/) (GPLv3 / CC BY-SA 3.0) ·
[uBlock Origin uAssets](https://github.com/uBlockOrigin/uAssets) (GPLv3) ·
[AdGuard Filters](https://github.com/AdguardTeam/AdguardFilters) (GPLv3) ·
[ABP Anti-Circumvention](https://github.com/abp-filters/abp-filters-anti-cv) (CC BY-SA 3.0) ·
ABPindo and AdBlockID ·
Fanboy Annoyance & Cookie Notices ·
NoCoin.
The full list of sources and their licenses is in **Settings → Ad Blocker → How it works and filter sources**.

Fonts: [Plus Jakarta Sans](https://github.com/tokotype/PlusJakartaSans), [Unbounded](https://github.com/googlefonts/unbounded) and [JetBrains Mono](https://github.com/JetBrains/JetBrainsMono), all under the [SIL Open Font License](ui/fonts/OFL.txt).

<div align="center">
<br>
<sub>Made with 🪐 for calm, tidy, private browsing.</sub>
</div>
