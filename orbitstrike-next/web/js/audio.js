(function (global) {
  "use strict";

  const NS = (global.OrbitStrike = global.OrbitStrike || {});

  const BASE_MASTER_GAIN = 0.28;

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.noiseBuffer = null;
      this.enabled = true;
      this.volume = 1.0;
      this.suspended = false;
      this.lastLaserAt = 0;
      this.lastDroneLaserAt = 0;
      this.lastEnemyLaserAt = 0;
    }

    effectiveGain() {
      return this.enabled ? BASE_MASTER_GAIN * this.volume : 0.0;
    }

    ensureContext() {
      if (!this.enabled || this.volume <= 0 || this.suspended) return null;
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        try {
          this.ctx = new AudioCtx();
          this.master = this.ctx.createGain();
          this.master.gain.value = this.effectiveGain();
          this.master.connect(this.ctx.destination);
          this.buildNoiseBuffer();
        } catch (_err) {
          return null;
        }
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    unlock() {
      this.suspended = false;
      this.ensureContext();
    }

    setEnabled(flag) {
      this.enabled = !!flag;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.effectiveGain(), this.ctx.currentTime, 0.02);
      }
    }

    setVolume(percent) {
      const n = Number(percent);
      const clamped = Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 100;
      this.volume = clamped / 100;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.effectiveGain(), this.ctx.currentTime, 0.02);
      }
      return Math.round(clamped);
    }

    getVolume() {
      return Math.round(this.volume * 100);
    }

    pause() {
      this.suspended = true;
      if (this.ctx && this.ctx.state === "running") {
        this.ctx.suspend().catch(() => {});
      }
    }

    resume() {
      this.suspended = false;
      if (this.enabled && this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }

    buildNoiseBuffer() {
      if (!this.ctx) return;
      const len = Math.floor(this.ctx.sampleRate * 0.65);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }

    tone(type, f0, f1, dur, vol, delay) {
      const ctx = this.ensureContext();
      if (!ctx || !this.master) return;
      const t0 = ctx.currentTime + (delay || 0);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f0, t0);
      if (f1 !== f0) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(25, f1), t0 + dur);
      }
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    }

    noiseBurst(dur, cutoff, vol, type) {
      const ctx = this.ensureContext();
      if (!ctx || !this.master || !this.noiseBuffer) return;
      const t0 = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = type || "lowpass";
      filter.frequency.setValueAtTime(cutoff, t0);
      filter.frequency.exponentialRampToValueAtTime(Math.max(90, cutoff * 0.2), t0 + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.master);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    }

    playerLaser(ammoId) {
      const now = performance.now();
      if (now - this.lastLaserAt < 110) return;
      this.lastLaserAt = now;
      const jitter = (Math.random() - 0.5) * 90;
      if (ammoId === "x2") {
        this.tone("sawtooth", 720 + jitter, 180, 0.13, 0.19);
        this.tone("triangle", 1180 + jitter, 340, 0.09, 0.12);
      } else if (ammoId === "x3") {
        this.tone("sawtooth", 560 + jitter, 120, 0.16, 0.23);
        this.tone("square", 980 + jitter, 240, 0.11, 0.12);
      } else if (ammoId === "x4") {
        this.tone("triangle", 1280 + jitter, 420, 0.1, 0.16);
        this.tone("sine", 1860 + jitter, 620, 0.08, 0.11);
      } else if (ammoId === "x6") {
        this.noiseBurst(0.16, 2100, 0.2, "bandpass");
        this.tone("sawtooth", 380 + jitter, 90, 0.22, 0.28);
        this.tone("sine", 1320 + jitter, 320, 0.14, 0.14);
      } else if (ammoId === "sab") {
        this.tone("sine", 980 + jitter, 420, 0.14, 0.15);
        this.tone("triangle", 460, 860, 0.12, 0.1);
      } else {
        this.tone("sawtooth", 860 + jitter, 220, 0.11, 0.16);
        this.tone("triangle", 1320 + jitter, 420, 0.07, 0.08);
      }
    }

    ammoSwitch() {
      this.tone("triangle", 760, 980, 0.045, 0.08, 0);
    }

    droneLaser() {
      const now = performance.now();
      if (now - this.lastDroneLaserAt < 120) return;
      this.lastDroneLaserAt = now;
      const jitter = (Math.random() - 0.5) * 60;
      this.tone("triangle", 1040 + jitter, 520, 0.09, 0.075);
    }

    enemyLaser() {
      const now = performance.now();
      if (now - this.lastEnemyLaserAt < 140) return;
      this.lastEnemyLaserAt = now;
      this.tone("square", 460 + (Math.random() - 0.5) * 50, 170, 0.09, 0.065);
    }

    rocketLaunch() {
      this.noiseBurst(0.28, 1800, 0.22, "bandpass");
      this.tone("sawtooth", 210, 560, 0.22, 0.11);
    }

    rocketHit() {
      this.noiseBurst(0.32, 950, 0.32, "lowpass");
      this.tone("sine", 160, 42, 0.28, 0.32);
    }

    explosion(large) {
      if (large) {
        this.noiseBurst(0.55, 780, 0.42, "lowpass");
        this.tone("sine", 120, 28, 0.5, 0.4);
      } else {
        this.noiseBurst(0.32, 1100, 0.28, "lowpass");
        this.tone("sine", 150, 38, 0.28, 0.26);
      }
    }

    pickupOre() {
      this.tone("triangle", 660, 990, 0.09, 0.16, 0);
      this.tone("triangle", 990, 1320, 0.12, 0.14, 0.055);
    }

    pickupCargo() {
      this.tone("sine", 523, 523, 0.07, 0.16, 0);
      this.tone("sine", 659, 659, 0.07, 0.16, 0.06);
      this.tone("sine", 784, 1046, 0.15, 0.18, 0.12);
    }

    pickupEnergy() {
      this.tone("sine", 420, 880, 0.18, 0.15, 0);
      this.tone("triangle", 640, 1280, 0.16, 0.1, 0.05);
    }

    lockTarget() {
      this.tone("square", 740, 1120, 0.055, 0.09, 0);
    }

    boost() {
      this.noiseBurst(0.34, 2200, 0.18, "bandpass");
      this.tone("sawtooth", 140, 360, 0.28, 0.12);
    }

    levelUp() {
      this.tone("triangle", 523, 523, 0.12, 0.2, 0);
      this.tone("triangle", 659, 659, 0.12, 0.2, 0.09);
      this.tone("triangle", 784, 784, 0.12, 0.2, 0.18);
      this.tone("triangle", 1046, 1046, 0.34, 0.24, 0.27);
    }

    purchase() {
      this.tone("triangle", 587, 880, 0.1, 0.18, 0);
      this.tone("triangle", 880, 1175, 0.16, 0.18, 0.07);
    }

    missionReady() {
      this.tone("sine", 659, 659, 0.11, 0.15, 0);
      this.tone("triangle", 880, 880, 0.11, 0.14, 0.08);
      this.tone("sine", 1318, 1318, 0.24, 0.13, 0.16);
    }

    missionClaim() {
      this.tone("triangle", 523, 659, 0.12, 0.18, 0);
      this.tone("triangle", 659, 880, 0.12, 0.18, 0.09);
      this.tone("triangle", 880, 1175, 0.14, 0.19, 0.18);
      this.tone("sine", 1175, 1568, 0.34, 0.2, 0.28);
      this.noiseBurst(0.25, 2800, 0.07, "highpass");
    }

    achievementReady() {
      this.tone("sine", 740, 740, 0.1, 0.15, 0);
      this.tone("sine", 932, 932, 0.1, 0.14, 0.07);
      this.tone("triangle", 1175, 1480, 0.22, 0.17, 0.14);
    }

    achievementClaim() {
      this.tone("triangle", 587, 587, 0.1, 0.18, 0);
      this.tone("triangle", 740, 740, 0.1, 0.18, 0.07);
      this.tone("triangle", 932, 932, 0.12, 0.19, 0.14);
      this.tone("sine", 1175, 1568, 0.24, 0.2, 0.22);
      this.tone("sine", 1568, 1976, 0.34, 0.16, 0.32);
      this.noiseBurst(0.22, 3200, 0.06, "highpass");
    }

    uiClick() {
      this.tone("sine", 620, 480, 0.045, 0.09, 0);
    }

    error() {
      this.tone("sawtooth", 210, 150, 0.14, 0.12, 0);
    }

    respawn() {
      this.tone("sine", 260, 720, 0.26, 0.18, 0);
      this.tone("triangle", 520, 1040, 0.22, 0.12, 0.12);
    }

    gateReady() {
      this.tone("sine", 440, 660, 0.14, 0.08, 0);
      this.tone("triangle", 660, 880, 0.18, 0.06, 0.08);
    }

    jumpWarp() {
      this.noiseBurst(0.45, 2400, 0.22, "bandpass");
      this.tone("sawtooth", 140, 780, 0.34, 0.16, 0);
      this.tone("triangle", 520, 1480, 0.32, 0.15, 0.09);
      this.tone("sine", 1040, 420, 0.28, 0.14, 0.28);
    }

    lowHullWarning(severe) {
      const base = severe ? 880 : 660;
      this.tone("square", base, base * 0.82, 0.1, severe ? 0.11 : 0.075, 0);
      this.tone("square", base, base * 0.82, 0.1, severe ? 0.1 : 0.065, 0.16);
      if (severe) this.tone("sawtooth", base * 0.5, base * 0.42, 0.2, 0.06, 0.3);
    }

    lowShieldWarning() {
      this.tone("sine", 520, 380, 0.14, 0.06, 0);
      this.tone("triangle", 390, 300, 0.16, 0.045, 0.12);
    }

    hazardAlert(type) {
      if (type === "ion") {
        this.tone("square", 520, 300, 0.12, 0.08, 0);
        this.tone("square", 460, 620, 0.12, 0.08, 0.1);
        this.tone("sine", 760, 380, 0.2, 0.07, 0.22);
      } else if (type === "shard") {
        this.tone("triangle", 880, 1320, 0.1, 0.12, 0);
        this.noiseBurst(0.2, 3200, 0.08, "highpass");
        this.tone("triangle", 1175, 660, 0.18, 0.11, 0.14);
      } else if (type === "flare") {
        this.noiseBurst(0.26, 2400, 0.1, "bandpass");
        this.tone("sawtooth", 340, 180, 0.28, 0.1, 0.02);
        this.tone("triangle", 1180, 520, 0.22, 0.1, 0.18);
      } else {
        this.noiseBurst(0.4, 520, 0.16, "lowpass");
        this.tone("sawtooth", 180, 110, 0.4, 0.14, 0.04);
        this.tone("square", 140, 90, 0.28, 0.08, 0.24);
      }
    }
  }

  NS.Audio = new SoundEngine();
})(window);
