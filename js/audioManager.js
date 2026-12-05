(function (root) {
  'use strict';

  const TRACK_SCALES = {
    intro:   [220, 261.63, 329.63, 392.0, 440.0, 523.25],
    menu:    [196.0, 246.94, 293.66, 392.0, 440.0],
    level_1: [261.63, 293.66, 329.63, 392.0, 523.25],
    level_2: [220.0, 261.63, 293.66, 329.63, 440.0],
    level_3: [246.94, 293.66, 369.99, 440.0, 493.88],
    level_4: [164.81, 196.0, 220.0, 246.94, 329.63],
    level_5: [196.0, 261.63, 329.63, 392.0, 523.25, 659.25],
    victory: [261.63, 329.63, 392.0, 523.25, 659.25, 783.99]
  };

  class AudioManager {
    constructor(saveManager = null) {
      this.saveManager = saveManager;
      const settings = saveManager ? saveManager.data.settings : { muted: false, musicVolume: 0.65, sfxVolume: 0.8 };
      this.muted = Boolean(settings.muted);
      this.musicVolume = typeof settings.musicVolume === 'number' ? settings.musicVolume : 0.65;
      this.sfxVolume = typeof settings.sfxVolume === 'number' ? settings.sfxVolume : 0.8;

      this.ctx = null;
      this.musicGain = null;
      this.sfxGain = null;
      this.ambientGain = null;
      this.ambientRunning = false;
      this.currentTrack = null;
      this.musicTimer = null;
      this.stepIndex = 0;
    }

    ensureContext() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return true;
      }
      const AudioCtx = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
      if (!AudioCtx) return false;
      try {
        this.ctx = new AudioCtx();
        this.musicGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();
        this.ambientGain = this.ctx.createGain();
        this.musicGain.connect(this.ctx.destination);
        this.sfxGain.connect(this.ctx.destination);
        this.ambientGain.connect(this.ctx.destination);
        this.applyVolumes();
        this.startAmbientBed();
        return true;
      } catch (_err) {
        return false;
      }
    }

    applyVolumes() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const mVol = this.muted ? 0 : this.musicVolume * 0.22;
      const sVol = this.muted ? 0 : this.sfxVolume * 0.45;
      const aVol = this.muted ? 0 : this.musicVolume * 0.08;
      this.musicGain.gain.setTargetAtTime(mVol, now, 0.05);
      this.sfxGain.gain.setTargetAtTime(sVol, now, 0.02);
      this.ambientGain.gain.setTargetAtTime(aVol, now, 0.08);
    }

    startAmbientBed() {
      if (!this.ctx || this.ambientRunning) return;
      this.ambientRunning = true;
      // Gentle underwater current shimmer using filtered low drone
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.value = 65.41; // C2
      osc2.frequency.value = 98.0;  // G2
      filter.type = 'lowpass';
      filter.frequency.value = 220;
      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(this.ambientGain);
      osc1.start();
      osc2.start();
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      this.applyVolumes();
      if (this.saveManager) {
        this.saveManager.updateSettings({ muted: this.muted });
      }
    }

    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    setMusicVolume(val) {
      this.musicVolume = Math.max(0, Math.min(1, val));
      this.applyVolumes();
      if (this.saveManager) {
        this.saveManager.updateSettings({ musicVolume: this.musicVolume });
      }
    }

    setSfxVolume(val) {
      this.sfxVolume = Math.max(0, Math.min(1, val));
      this.applyVolumes();
      if (this.saveManager) {
        this.saveManager.updateSettings({ sfxVolume: this.sfxVolume });
      }
    }

    playMusic(trackName) {
      if (this.currentTrack === trackName) return;
      this.currentTrack = trackName;
      if (this.musicTimer) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
      if (!trackName || !TRACK_SCALES[trackName]) return;

      const tempoMs = trackName === 'level_4' ? 680 : trackName === 'level_5' ? 520 : trackName === 'victory' ? 440 : 620;
      this.stepIndex = 0;

      this.musicTimer = setInterval(() => {
        if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
        const scale = TRACK_SCALES[this.currentTrack] || TRACK_SCALES.menu;
        const note = scale[(this.stepIndex * 2 + (this.stepIndex % 3)) % scale.length];
        this.stepIndex += 1;
        this.playMusicTone(note, tempoMs / 1000 * 1.15);
      }, tempoMs);
    }

    playMusicTone(freq, duration) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = this.currentTrack === 'level_4' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.32, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + duration + 0.04);
    }

    playTone(freq, duration = 0.14, type = 'sine', slideTo = null, gainLevel = 0.35) {
      if (this.muted || !this.ensureContext()) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
      }
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(gainLevel, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playSfx(name, intensity = 0.5) {
      if (this.muted) return;
      this.ensureContext();
      switch (name) {
        case 'bead_slide': {
          const base = 420 + Math.min(1, intensity) * 280;
          this.playTone(base, 0.09, 'triangle', base * 1.18, 0.28 + intensity * 0.22);
          break;
        }
        case 'abacus_open':
          this.playTone(392, 0.14, 'sine', 523.25, 0.3);
          break;
        case 'abacus_close':
          this.playTone(440, 0.12, 'sine', 330, 0.22);
          break;
        case 'correct':
          this.playTone(523.25, 0.14, 'sine', null, 0.38);
          setTimeout(() => this.playTone(659.25, 0.16, 'sine', null, 0.38), 90);
          setTimeout(() => this.playTone(783.99, 0.26, 'triangle', null, 0.4), 180);
          break;
        case 'incorrect':
          this.playTone(210, 0.18, 'sawtooth', 165, 0.22);
          break;
        case 'sentry_warn':
          this.playTone(330, 0.16, 'triangle', 440, 0.32);
          break;
        case 'sentry_alert':
          this.playTone(587.33, 0.14, 'sawtooth', 783.99, 0.36);
          setTimeout(() => this.playTone(783.99, 0.22, 'sawtooth', 520, 0.36), 110);
          break;
        case 'barrier':
          this.playTone(130, 0.28, 'triangle', 95, 0.32);
          break;
        case 'step':
          this.playTone(185, 0.055, 'sine', 150, 0.1);
          break;
        case 'hide':
          this.playTone(260, 0.08, 'sine', 210, 0.14);
          break;
        case 'level_complete':
          [523.25, 659.25, 783.99, 1046.5].forEach((n, idx) => {
            setTimeout(() => this.playTone(n, 0.28, 'sine', null, 0.36), idx * 95);
          });
          break;
        case 'game_over':
          [329.63, 277.18, 220.0, 164.81].forEach((n, idx) => {
            setTimeout(() => this.playTone(n, 0.26, 'triangle', null, 0.34), idx * 120);
          });
          break;
        case 'victory':
          [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5].forEach((n, idx) => {
            setTimeout(() => this.playTone(n, 0.35, 'triangle', null, 0.38), idx * 110);
          });
          break;
        default:
          this.playTone(440, 0.08, 'sine', null, 0.2);
          break;
      }
    }

    destroy() {
      if (this.musicTimer) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
      if (this.ctx && typeof this.ctx.close === 'function') {
        this.ctx.close().catch(() => {});
      }
    }
  }

  const exportsObj = { AudioManager };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportsObj;
  } else {
    root.CoralAbacus = root.CoralAbacus || {};
    root.CoralAbacus.AudioManager = AudioManager;
  }
})(typeof window !== 'undefined' ? window : globalThis);
