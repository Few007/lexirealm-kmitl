// Unified Real-time Sync Client
// Supports:
// 1. Optional Firebase Realtime Database (when window.GAME_CONFIG.firebaseConfig is set)
// 2. Built-in Node.js SSE real-time sync server (/api/room/:id/...)
// 3. BroadcastChannel + localStorage fallback (for instant multi-tab sync even without server)

(function () {
  function normalizeRoomId(raw) {
    return String(raw || 'EXAM-402').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 16) || 'EXAM-402';
  }

  class SyncClient {
    constructor(roomId) {
      this.roomId = normalizeRoomId(roomId);
      this.listeners = new Map();
      this.eventSource = null;
      this.channel = null;
      this.mode = 'local'; // 'sse' | 'firebase' | 'local'
      this.connected = false;
      this.listenerCount = 0;
      this.serverInfo = null;
      this._storageKey = `exam_quest_room_${this.roomId}`;
      this._initBroadcast();
      this._connectStorageListener();
    }

    on(event, handler) {
      if (!this.listeners.has(event)) this.listeners.set(event, new Set());
      this.listeners.get(event).add(handler);
      return () => this.listeners.get(event)?.delete(handler);
    }

    emit(event, payload) {
      const set = this.listeners.get(event);
      if (!set) return;
      for (const fn of set) {
        try {
          fn(payload);
        } catch (err) {
          console.error('[SyncClient listener error]', err);
        }
      }
    }

    _initBroadcast() {
      if (typeof BroadcastChannel !== 'undefined') {
        try {
          this.channel = new BroadcastChannel(`exam-quest-${this.roomId}`);
          this.channel.onmessage = (ev) => {
            const msg = ev.data;
            if (!msg || !msg.event) return;
            if (this.mode !== 'sse' && this.mode !== 'firebase') {
              this.emit(msg.event, msg.payload);
            }
          };
        } catch {
          this.channel = null;
        }
      }
    }

    _connectStorageListener() {
      window.addEventListener('storage', (ev) => {
        if (ev.key !== this._storageKey || !ev.newValue) return;
        if (this.mode === 'sse' || this.mode === 'firebase') return;
        try {
          const data = JSON.parse(ev.newValue);
          if (data.lastEvent) {
            this.emit(data.lastEvent.event, data.lastEvent.payload);
          }
        } catch {
          // ignore
        }
      });
    }

    _readLocalState() {
      try {
        const raw = localStorage.getItem(this._storageKey);
        if (raw) return JSON.parse(raw);
      } catch {
        // ignore
      }
      return {
        mistakes: [],
        progress: {
          score: 0,
          maxScore: 80,
          answeredCount: 0,
          totalQuestions: 20,
          elapsedSeconds: 0,
          totalTimeSeconds: 300,
          zone: 'function',
          zoneLabel: 'หมู่บ้านแคมป์ไฟ'
        }
      };
    }

    _writeLocalState(state, lastEvent) {
      try {
        const payload = { ...state, lastEvent };
        localStorage.setItem(this._storageKey, JSON.stringify(payload));
      } catch {
        // ignore
      }
      if (this.channel && lastEvent) {
        try {
          this.channel.postMessage(lastEvent);
        } catch {
          // ignore
        }
      }
    }

    async connect() {
      // Check if Firebase is configured and loaded
      const fbCfg = window.GAME_CONFIG && window.GAME_CONFIG.firebaseConfig;
      if (fbCfg && window.firebase && typeof window.firebase.database === 'function') {
        try {
          if (!window.firebase.apps.length) {
            window.firebase.initializeApp(fbCfg);
          }
          const db = window.firebase.database();
          this.fbRef = db.ref(`rooms/${this.roomId}`);
          this.mode = 'firebase';
          this.connected = true;
          this.emit('status', { connected: true, mode: 'firebase', listeners: 1 });

          this.fbRef.on('value', (snap) => {
            const val = snap.val() || {};
            const mistakes = val.mistakes ? Object.values(val.mistakes).sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)) : [];
            const progress = val.progress || this._readLocalState().progress;
            this.emit('snapshot', { roomId: this.roomId, mistakes, progress, listeners: 1 });
          });
          this.fbRef.child('mistakes').on('child_added', (snap) => {
            const entry = snap.val();
            if (entry) this.emit('mistake', { entry });
          });
          return;
        } catch (err) {
          console.warn('[SyncClient] Firebase failed, falling back to SSE:', err);
        }
      }

      // Try built-in Node.js SSE server
      if (location.protocol === 'http:' || location.protocol === 'https:') {
        try {
          const infoRes = await fetch('/api/info', { cache: 'no-store' });
          if (infoRes.ok) {
            this.serverInfo = await infoRes.json();
            this._connectSSE();
            return;
          }
        } catch {
          // Fall back to local mode
        }
      }

      // Local BroadcastChannel / localStorage fallback
      this.mode = 'local';
      this.connected = true;
      const state = this._readLocalState();
      this.emit('status', { connected: true, mode: 'local', listeners: 0 });
      this.emit('snapshot', {
        roomId: this.roomId,
        mistakes: state.mistakes || [],
        progress: state.progress || {},
        listeners: 0
      });
    }

    _connectSSE() {
      if (this.eventSource) {
        this.eventSource.close();
        this.eventSource = null;
      }
      this.mode = 'sse';
      const es = new EventSource(`/api/room/${encodeURIComponent(this.roomId)}/events`);
      this.eventSource = es;

      es.onopen = () => {
        this.connected = true;
        this.emit('status', { connected: true, mode: 'sse', listeners: this.listenerCount });
      };

      es.addEventListener('snapshot', (ev) => {
        try {
          const data = JSON.parse(ev.data);
          this.listenerCount = data.listeners || 0;
          this.emit('snapshot', data);
          this.emit('status', { connected: true, mode: 'sse', listeners: this.listenerCount });
        } catch {
          // ignore
        }
      });

      es.addEventListener('mistake', (ev) => {
        try {
          const data = JSON.parse(ev.data);
          this.emit('mistake', data);
        } catch {
          // ignore
        }
      });

      es.addEventListener('progress', (ev) => {
        try {
          const data = JSON.parse(ev.data);
          this.emit('progress', data);
        } catch {
          // ignore
        }
      });

      es.addEventListener('listeners', (ev) => {
        try {
          const data = JSON.parse(ev.data);
          this.listenerCount = data.listeners || 0;
          this.emit('status', { connected: true, mode: 'sse', listeners: this.listenerCount });
        } catch {
          // ignore
        }
      });

      es.addEventListener('reset', (ev) => {
        try {
          const data = JSON.parse(ev.data);
          this.emit('reset', data);
        } catch {
          // ignore
        }
      });

      es.onerror = () => {
        this.connected = false;
        this.emit('status', { connected: false, mode: 'sse', listeners: 0 });
      };
    }

    async sendMistake(entry) {
      // Always update local copy so reopening offline preserves notes
      const state = this._readLocalState();
      const existing = (state.mistakes || []).find((m) => m.mistake_id === entry.mistake_id);
      let storedEntry;
      if (existing) {
        existing.count = (existing.count || 1) + 1;
        existing.timestamp = Date.now();
        existing.userAnswer = entry.userAnswer;
        storedEntry = existing;
      } else {
        storedEntry = { ...entry, count: 1, timestamp: Date.now() };
        state.mistakes = [storedEntry, ...(state.mistakes || [])];
      }
      this._writeLocalState(state, { event: 'mistake', payload: { entry: storedEntry, mistakes: state.mistakes } });

      if (this.mode === 'firebase' && this.fbRef) {
        await this.fbRef.child(`mistakes/${entry.mistake_id}`).set(storedEntry);
        return true;
      }
      if (this.mode === 'sse') {
        try {
          const res = await fetch(`/api/room/${encodeURIComponent(this.roomId)}/mistake`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(entry)
          });
          return res.ok;
        } catch {
          return false;
        }
      }
      return true;
    }

    async sendProgress(progress) {
      const state = this._readLocalState();
      state.progress = { ...(state.progress || {}), ...progress };
      this._writeLocalState(state, { event: 'progress', payload: state.progress });

      if (this.mode === 'firebase' && this.fbRef) {
        await this.fbRef.child('progress').set(state.progress);
        return true;
      }
      if (this.mode === 'sse') {
        try {
          const res = await fetch(`/api/room/${encodeURIComponent(this.roomId)}/progress`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(progress)
          });
          return res.ok;
        } catch {
          return false;
        }
      }
      return true;
    }

    async resetRoom() {
      const empty = {
        mistakes: [],
        progress: {
          score: 0,
          maxScore: 80,
          answeredCount: 0,
          totalQuestions: 20,
          elapsedSeconds: 0,
          totalTimeSeconds: 300,
          zone: 'function',
          zoneLabel: 'หมู่บ้านแคมป์ไฟ'
        }
      };
      this._writeLocalState(empty, { event: 'reset', payload: empty });

      if (this.mode === 'firebase' && this.fbRef) {
        await this.fbRef.set(empty);
        return true;
      }
      if (this.mode === 'sse') {
        try {
          const res = await fetch(`/api/room/${encodeURIComponent(this.roomId)}/reset`, {
            method: 'POST'
          });
          return res.ok;
        } catch {
          return false;
        }
      }
      return true;
    }

    getMobileUrl() {
      if (this.serverInfo && this.serverInfo.lanUrl) {
        return `${this.serverInfo.lanUrl}/grimoire.html?room=${encodeURIComponent(this.roomId)}`;
      }
      if (location.protocol === 'http:' || location.protocol === 'https:') {
        return `${location.origin}/grimoire.html?room=${encodeURIComponent(this.roomId)}`;
      }
      return `grimoire.html?room=${encodeURIComponent(this.roomId)}`;
    }

    getLocalMobileUrl() {
      if (location.protocol === 'http:' || location.protocol === 'https:') {
        return `${location.origin}/grimoire.html?room=${encodeURIComponent(this.roomId)}`;
      }
      return `grimoire.html?room=${encodeURIComponent(this.roomId)}`;
    }

    close() {
      if (this.eventSource) {
        this.eventSource.close();
        this.eventSource = null;
      }
      if (this.channel) {
        this.channel.close();
        this.channel = null;
      }
    }
  }

  window.SyncClient = SyncClient;
  window.normalizeRoomId = normalizeRoomId;
})();
