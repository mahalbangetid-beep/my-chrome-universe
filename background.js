// Service worker entry point: core first, then every module's background.
import './core/background.js';
import './modules/lock/background.js';
import './modules/tabs/background.js';
import './modules/adblock/background.js';
import './modules/notes/background.js';
import './modules/translate/background.js';
import './modules/shot/background.js';
import './modules/unlock/background.js';
