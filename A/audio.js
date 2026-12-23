// Retro 8-bit Web Audio Synthesizer (zero external audio files)
(function () {
  class RetroAudio {
    constructor() {
      this.ctx = null;
      this.enabled = true;
    }

    _ensure() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    tone(freq, dur, type = 'square', gainPeak = 0.08, delay = 0, slideTo = null) {
      const ctx = this._ensure();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }

    step() {
      this.tone(150 + Math.random() * 40, 0.04, 'triangle', 0.035);
    }

    openDialog() {
      this.tone(420, 0.06, 'square', 0.06, 0);
      this.tone(620, 0.09, 'square', 0.06, 0.05);
    }

    correct() {
      this.tone(523.25, 0.09, 'square', 0.08, 0);
      this.tone(659.25, 0.09, 'square', 0.08, 0.07);
      this.tone(783.99, 0.14, 'square', 0.09, 0.14);
      this.tone(1046.5, 0.22, 'triangle', 0.09, 0.21);
    }

    wrong() {
      this.tone(240, 0.14, 'sawtooth', 0.07, 0, 175);
      this.tone(180, 0.24, 'sawtooth', 0.08, 0.12, 110);
    }

    bridgeRepair() {
      this.tone(330, 0.08, 'triangle', 0.09, 0);
      this.tone(440, 0.08, 'triangle', 0.09, 0.07);
      this.tone(554.37, 0.12, 'triangle', 0.09, 0.14);
      this.tone(659.25, 0.22, 'square', 0.06, 0.22);
    }

    grimoireChime() {
      this.tone(880, 0.1, 'sine', 0.08, 0);
      this.tone(1174.66, 0.16, 'sine', 0.08, 0.08);
    }

    victory() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
      const times = [0, 0.1, 0.2, 0.32, 0.48, 0.58];
      const durs = [0.09, 0.09, 0.11, 0.14, 0.09, 0.38];
      notes.forEach((n, i) => this.tone(n, durs[i], 'square', 0.08, times[i]));
    }
  }

  window.RetroAudio = RetroAudio;
})();
