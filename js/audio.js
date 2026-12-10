(function (global) {
  "use strict";

  const PREFERENCE_KEY = "magnet_boots_sound_enabled";
  const PRESETS = {
    button: { notes: [520], duration: 0.07, type: "triangle", gain: 0.045 },
    start: { notes: [440, 660], duration: 0.12, type: "sine", gain: 0.055 },
    pause: { notes: [360], duration: 0.12, type: "triangle", gain: 0.05 },
    back: { notes: [340], duration: 0.08, type: "sine", gain: 0.045 },
    magnetOn: { notes: [620, 820], duration: 0.1, type: "sine", gain: 0.05 },
    magnetOff: { notes: [320], duration: 0.09, type: "triangle", gain: 0.045 },
    collect: { notes: [880], duration: 0.1, type: "sine", gain: 0.055 },
    objective: { notes: [560, 740, 920], duration: 0.12, type: "triangle", gain: 0.05 },
    hazard: { notes: [180, 120], duration: 0.16, type: "sawtooth", gain: 0.06 },
    win: { notes: [523, 659, 784], duration: 0.2, type: "triangle", gain: 0.06 },
    lose: { notes: [330, 247, 165], duration: 0.22, type: "sawtooth", gain: 0.055 },
    toggleOn: { notes: [700], duration: 0.1, type: "sine", gain: 0.05 },
  };

  function readPreference() {
    try {
      const saved = global.localStorage.getItem(PREFERENCE_KEY);
      return saved === null ? true : saved === "true";
    } catch (error) {
      global.console.error("Unable to read sound preference.", error);
      return true;
    }
  }

  class AudioManager {
    constructor() {
      this.enabled = readPreference();
      this.context = null;
      this.masterGain = null;
      this.musicGain = null;
      this.sfxGain = null;
      this.musicSource = null;
      this.musicPaused = false;
    }

    ensureContext() {
      if (!this.context) {
        const AudioContext = global.AudioContext || global.webkitAudioContext;
        if (!AudioContext) {
          return null;
        }
        this.context = new AudioContext();
        this.masterGain = this.context.createGain();
        this.musicGain = this.context.createGain();
        this.sfxGain = this.context.createGain();
        this.masterGain.gain.value = this.enabled ? 0.8 : 0;
        this.musicGain.gain.value = 0.13;
        this.sfxGain.gain.value = 0.65;
        this.musicGain.connect(this.masterGain);
        this.sfxGain.connect(this.masterGain);
        this.masterGain.connect(this.context.destination);
        this.startMusicLoop();
      }
      if (this.context.state === "suspended") {
        this.context.resume().catch((error) => {
          global.console.error("Unable to resume Web Audio.", error);
        });
      }
      return this.context;
    }

    startMusicLoop() {
      const sampleRate = this.context.sampleRate;
      const duration = 8;
      const buffer = this.context.createBuffer(1, sampleRate * duration, sampleRate);
      const channel = buffer.getChannelData(0);
      const notes = [110, 164.81, 146.83, 196, 130.81, 174.61, 146.83, 164.81];
      for (let i = 0; i < channel.length; i += 1) {
        const time = i / sampleRate;
        const note = notes[Math.floor(time) % notes.length];
        const pulse = 0.72 + Math.sin(time * Math.PI * 2 * 0.25) * 0.18;
        channel[i] = (Math.sin(time * Math.PI * 2 * note) * 0.55 +
          Math.sin(time * Math.PI * 2 * note * 1.5) * 0.16) * pulse * 0.18;
      }
      this.musicSource = this.context.createBufferSource();
      this.musicSource.buffer = buffer;
      this.musicSource.loop = true;
      this.musicSource.connect(this.musicGain);
      this.musicSource.start();
    }

    playTone(frequency, duration, type, volume, delay) {
      const context = this.context;
      const now = context.currentTime + (delay || 0);
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, now);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(40, frequency * 1.08), now + duration);
      envelope.gain.setValueAtTime(volume, now);
      envelope.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      oscillator.connect(envelope);
      envelope.connect(this.sfxGain);
      oscillator.start(now);
      oscillator.stop(now + duration);
    }

    play(name) {
      const preset = PRESETS[name];
      if (!this.enabled || !preset || !this.ensureContext()) {
        return;
      }
      preset.notes.forEach((frequency, index) => {
        this.playTone(
          frequency,
          preset.duration,
          preset.type,
          preset.gain,
          index * preset.duration * 0.72
        );
      });
    }

    toggle() {
      this.enabled = !this.enabled;
      try {
        global.localStorage.setItem(PREFERENCE_KEY, String(this.enabled));
      } catch (error) {
        global.console.error("Unable to save sound preference.", error);
      }
      if (this.enabled) {
        this.ensureContext();
        this.play("toggleOn");
      } else if (this.masterGain && this.context) {
        this.masterGain.gain.setTargetAtTime(0, this.context.currentTime, 0.04);
      }
      if (this.enabled && this.masterGain && this.context) {
        this.masterGain.gain.setTargetAtTime(0.8, this.context.currentTime, 0.04);
      }
      return this.enabled;
    }

    setMusicPaused(paused) {
      this.musicPaused = Boolean(paused);
      if (this.musicGain && this.context) {
        this.musicGain.gain.setTargetAtTime(
          this.musicPaused ? 0 : 0.13,
          this.context.currentTime,
          0.12
        );
      }
    }
  }

  global.MagnetBoots = global.MagnetBoots || {};
  global.MagnetBoots.AudioManager = AudioManager;
})(window);
