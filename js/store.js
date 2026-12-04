/**
 * PectStore — Lớp đồng bộ dữ liệu thời gian thực (Firebase Realtime DB + Local Demo fallback)
 * Hoạt động mượt mà cả khi deploy online (HTTPS) lẫn chạy thử cục bộ (localhost / file://).
 */
(function (global) {
  'use strict';

  const STORAGE_KEY_WISHES = 'pect11_wishes_v1';
  const STORAGE_KEY_SETTINGS = 'pect11_settings_v1';
  const STORAGE_KEY_FB_OVERRIDE = 'pect11_fb_config_override_v1';
  const CHANNEL_NAME = 'pect11_realtime_channel_v1';

  const DEFAULT_SETTINGS = {
    requireApproval: false,
    fontScale: 1.0,
    logoScale: 1.0,
    titleText: 'SINH NHẬT PECT 11 TUỔI',
    showTitle: true,
    highlightId: ''
  };

  function safeParse(json, fallback) {
    try {
      const parsed = JSON.parse(json);
      return parsed !== null && parsed !== undefined ? parsed : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function generateId() {
    const rand = Math.random().toString(36).slice(2, 8);
    return 'w_' + Date.now() + '_' + rand;
  }

  function normalizeConfig(cfg) {
    if (!cfg || typeof cfg !== 'object') return null;
    const dbUrl = (cfg.databaseURL || '').trim();
    if (!dbUrl) return null;
    return {
      apiKey: (cfg.apiKey || '').trim(),
      authDomain: (cfg.authDomain || '').trim(),
      databaseURL: dbUrl,
      projectId: (cfg.projectId || '').trim(),
      storageBucket: (cfg.storageBucket || '').trim(),
      messagingSenderId: (cfg.messagingSenderId || '').trim(),
      appId: (cfg.appId || '').trim()
    };
  }

  function getActiveFirebaseConfig() {
    // 1. File config (dùng khi deploy lên mạng cho toàn bộ khách mời)
    const fileCfg = normalizeConfig(global.PECT_FIREBASE_CONFIG);
    if (fileCfg) return { config: fileCfg, source: 'file' };

    // 2. Override lưu từ trang Admin trên trình duyệt hiện tại
    try {
      const raw = localStorage.getItem(STORAGE_KEY_FB_OVERRIDE);
      const localCfg = normalizeConfig(safeParse(raw, null));
      if (localCfg) return { config: localCfg, source: 'localStorage' };
    } catch (_) {
      // Ignore storage access errors
    }

    return { config: null, source: 'none' };
  }

  class PectStore {
    constructor() {
      this.mode = 'local'; // 'firebase' | 'local'
      this.configSource = 'none';
      this.connectionState = 'connected'; // 'connected' | 'connecting' | 'error'
      this.db = null;
      this.channel = null;
      this.wishes = [];
      this.settings = Object.assign({}, DEFAULT_SETTINGS);
      this.listeners = {
        wishes: new Set(),
        settings: new Set(),
        status: new Set()
      };
      this._lastLocalSnapshot = '';
      this._pollTimer = null;
      this._initialized = false;
      this.hasLoadedOnce = false;
    }

    init() {
      if (this._initialized) return this;
      this._initialized = true;

      const { config, source } = getActiveFirebaseConfig();
      this.configSource = source;

      if (config && global.firebase && typeof global.firebase.initializeApp === 'function') {
        this._initFirebase(config);
      } else {
        this._initLocal();
      }
      return this;
    }

    _initFirebase(config) {
      try {
        this.mode = 'firebase';
        this.connectionState = 'connecting';
        this._emitStatus();

        const app = global.firebase.apps && global.firebase.apps.length
          ? global.firebase.app()
          : global.firebase.initializeApp(config);

        this.db = global.firebase.database(app);

        // Theo dõi trạng thái kết nối Firebase
        this.db.ref('.info/connected').on('value', (snap) => {
          this.connectionState = snap.val() === true ? 'connected' : 'connecting';
          this._emitStatus();
        });

        // Lắng nghe danh sách lời chúc thời gian thực
        this.db.ref('pect11/wishes').on(
          'value',
          (snap) => {
            const val = snap.val() || {};
            const list = Object.keys(val).map((key) => {
              const item = val[key] || {};
              return Object.assign({ id: key }, item);
            });
            list.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
            this.wishes = list;
            this.hasLoadedOnce = true;
            this._emitWishes();
          },
          (err) => {
            console.error('[PectStore] Firebase wishes error:', err);
            this.connectionState = 'error';
            this._emitStatus();
          }
        );

        // Lắng nghe cấu hình màn LED
        this.db.ref('pect11/settings').on('value', (snap) => {
          const val = snap.val() || {};
          this.settings = Object.assign({}, DEFAULT_SETTINGS, val);
          this._emitSettings();
        });
      } catch (err) {
        console.error('[PectStore] Firebase init failed, falling back to Local Mode:', err);
        this._initLocal();
      }
    }

    _initLocal() {
      this.mode = 'local';
      this.connectionState = 'connected';

      this._loadLocalState();
      this.hasLoadedOnce = true;
      this._emitStatus();
      this._emitWishes();
      this._emitSettings();

      // BroadcastChannel (hoạt động tức thì giữa các tab trên localhost/https)
      if (typeof BroadcastChannel !== 'undefined') {
        try {
          this.channel = new BroadcastChannel(CHANNEL_NAME);
          this.channel.onmessage = () => {
            this._syncFromLocalStorage();
          };
        } catch (_) {
          this.channel = null;
        }
      }

      // Storage event (đồng bộ giữa các tab khác nhau)
      global.addEventListener('storage', (e) => {
        if (e.key === STORAGE_KEY_WISHES || e.key === STORAGE_KEY_SETTINGS) {
          this._syncFromLocalStorage();
        }
      });

      // Fallback polling nhẹ 700ms cho trường hợp mở trực tiếp bằng file://
      this._pollTimer = global.setInterval(() => {
        this._syncFromLocalStorage();
      }, 700);
    }

    _loadLocalState() {
      try {
        const rawWishes = localStorage.getItem(STORAGE_KEY_WISHES) || '[]';
        const rawSettings = localStorage.getItem(STORAGE_KEY_SETTINGS) || '{}';
        this._lastLocalSnapshot = rawWishes + '|' + rawSettings;

        const parsedWishes = safeParse(rawWishes, []);
        this.wishes = Array.isArray(parsedWishes)
          ? parsedWishes.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
          : [];

        const parsedSettings = safeParse(rawSettings, {});
        this.settings = Object.assign({}, DEFAULT_SETTINGS, parsedSettings);
      } catch (_) {
        this.wishes = [];
        this.settings = Object.assign({}, DEFAULT_SETTINGS);
      }
    }

    _syncFromLocalStorage() {
      try {
        const rawWishes = localStorage.getItem(STORAGE_KEY_WISHES) || '[]';
        const rawSettings = localStorage.getItem(STORAGE_KEY_SETTINGS) || '{}';
        const snapshot = rawWishes + '|' + rawSettings;
        if (snapshot === this._lastLocalSnapshot) return;

        const prevWishesStr = this._lastLocalSnapshot.split('|')[0];
        this._lastLocalSnapshot = snapshot;

        if (rawWishes !== prevWishesStr) {
          const parsedWishes = safeParse(rawWishes, []);
          this.wishes = Array.isArray(parsedWishes)
            ? parsedWishes.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0))
            : [];
          this._emitWishes();
        }

        const parsedSettings = safeParse(rawSettings, {});
        this.settings = Object.assign({}, DEFAULT_SETTINGS, parsedSettings);
        this._emitSettings();
      } catch (_) {
        // ignore
      }
    }

    _saveLocalWishes(list) {
      const sorted = list.slice().sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
      const rawWishes = JSON.stringify(sorted);
      localStorage.setItem(STORAGE_KEY_WISHES, rawWishes);
      const rawSettings = localStorage.getItem(STORAGE_KEY_SETTINGS) || '{}';
      this._lastLocalSnapshot = rawWishes + '|' + rawSettings;
      this.wishes = sorted;
      this._broadcastLocal();
      this._emitWishes();
    }

    _saveLocalSettings(nextSettings) {
      const merged = Object.assign({}, DEFAULT_SETTINGS, nextSettings);
      const rawSettings = JSON.stringify(merged);
      localStorage.setItem(STORAGE_KEY_SETTINGS, rawSettings);
      const rawWishes = localStorage.getItem(STORAGE_KEY_WISHES) || '[]';
      this._lastLocalSnapshot = rawWishes + '|' + rawSettings;
      this.settings = merged;
      this._broadcastLocal();
      this._emitSettings();
    }

    _broadcastLocal() {
      if (this.channel) {
        try {
          this.channel.postMessage({ ts: Date.now() });
        } catch (_) {
          // ignore
        }
      }
    }

    onWishes(cb) {
      this.listeners.wishes.add(cb);
      cb(this.wishes.slice());
      return () => this.listeners.wishes.delete(cb);
    }

    onSettings(cb) {
      this.listeners.settings.add(cb);
      cb(Object.assign({}, this.settings));
      return () => this.listeners.settings.delete(cb);
    }

    onStatus(cb) {
      this.listeners.status.add(cb);
      cb({
        mode: this.mode,
        connectionState: this.connectionState,
        configSource: this.configSource
      });
      return () => this.listeners.status.delete(cb);
    }

    _emitWishes() {
      const snapshot = this.wishes.slice();
      this.listeners.wishes.forEach((cb) => {
        try { cb(snapshot); } catch (e) { console.error(e); }
      });
    }

    _emitSettings() {
      const snapshot = Object.assign({}, this.settings);
      this.listeners.settings.forEach((cb) => {
        try { cb(snapshot); } catch (e) { console.error(e); }
      });
    }

    _emitStatus() {
      const payload = {
        mode: this.mode,
        connectionState: this.connectionState,
        configSource: this.configSource
      };
      this.listeners.status.forEach((cb) => {
        try { cb(payload); } catch (e) { console.error(e); }
      });
    }

    async addWish({ name, gen, message, forceApproved }) {
      const cleanName = String(name || '').trim().slice(0, 60);
      const cleanGen = String(gen || '').trim().slice(0, 30);
      const cleanMessage = String(message || '').trim().slice(0, 220);

      if (!cleanName || !cleanMessage) {
        throw new Error('Vui lòng nhập đầy đủ họ tên và lời chúc.');
      }

      const id = generateId();
      const status = forceApproved || !this.settings.requireApproval ? 'approved' : 'pending';
      const wish = {
        id: id,
        name: cleanName,
        gen: cleanGen,
        message: cleanMessage,
        status: status,
        createdAt: Date.now(),
        seed: Math.round(Math.random() * 10000) / 10000
      };

      if (this.mode === 'firebase' && this.db) {
        await this.db.ref('pect11/wishes/' + id).set(wish);
        return wish;
      }

      const next = this.wishes.concat([wish]);
      this._saveLocalWishes(next);
      return wish;
    }

    async updateWish(id, patch) {
      if (!id) return;
      if (this.mode === 'firebase' && this.db) {
        await this.db.ref('pect11/wishes/' + id).update(patch);
        return;
      }
      const next = this.wishes.map((w) => (w.id === id ? Object.assign({}, w, patch) : w));
      this._saveLocalWishes(next);
    }

    async deleteWish(id) {
      if (!id) return;
      if (this.mode === 'firebase' && this.db) {
        await this.db.ref('pect11/wishes/' + id).remove();
        return;
      }
      const next = this.wishes.filter((w) => w.id !== id);
      this._saveLocalWishes(next);
    }

    async clearAllWishes() {
      if (this.mode === 'firebase' && this.db) {
        await this.db.ref('pect11/wishes').remove();
        return;
      }
      this._saveLocalWishes([]);
    }

    async updateSettings(patch) {
      const merged = Object.assign({}, this.settings, patch);
      if (this.mode === 'firebase' && this.db) {
        await this.db.ref('pect11/settings').update(patch);
        return merged;
      }
      this._saveLocalSettings(merged);
      return merged;
    }

    async triggerHighlight(id) {
      // Tạo tín hiệu làm nổi bật 1 lời chúc trên màn LED
      const token = id ? id + ':' + Date.now() : '';
      return this.updateSettings({ highlightId: token });
    }

    saveFirebaseOverride(cfgObj) {
      if (!cfgObj || !cfgObj.databaseURL) {
        localStorage.removeItem(STORAGE_KEY_FB_OVERRIDE);
      } else {
        localStorage.setItem(STORAGE_KEY_FB_OVERRIDE, JSON.stringify(cfgObj));
      }
    }

    getFirebaseOverride() {
      return safeParse(localStorage.getItem(STORAGE_KEY_FB_OVERRIDE), null);
    }
  }

  global.PectStore = new PectStore();
})(window);
