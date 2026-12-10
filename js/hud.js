(function (global) {
  "use strict";

  const MagnetBoots = (global.MagnetBoots = global.MagnetBoots || {});

  function formatTime(seconds) {
    const clamped = Math.max(0, Math.ceil(seconds || 0));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  class HUDManager {
    constructor(doc) {
      this.doc = doc || (typeof document !== "undefined" ? document : null);
      this.els = {};
      if (this.doc) {
        this.els = {
          sector: this.doc.getElementById("hud-sector-label"),
          score: this.doc.getElementById("hud-score-value"),
          timer: this.doc.getElementById("hud-timer-value"),
          objectives: this.doc.getElementById("hud-objectives-value"),
          lives: this.doc.getElementById("hud-lives-value"),
          healthFill: this.doc.getElementById("hud-health-fill"),
          magnetPill: this.doc.getElementById("hud-magnet-pill"),
          magnetText: this.doc.getElementById("hud-magnet-text"),
          hintBanner: this.doc.getElementById("hud-hint-banner"),
          soundBtn: this.doc.getElementById("hud-sound-btn"),
        };
      }
    }

    update(snapshot) {
      if (!this.doc || !snapshot) {
        return;
      }
      const info = snapshot.levelInfo;
      if (this.els.sector && info) {
        this.els.sector.textContent = `${info.code} // ${info.name.toUpperCase()}`;
      }
      if (this.els.score) {
        this.els.score.textContent = String(snapshot.score || 0).padStart(4, "0");
      }
      if (this.els.timer) {
        const secs =
          typeof snapshot.timeRemaining === "number"
            ? snapshot.timeRemaining
            : 120;
        this.els.timer.textContent = formatTime(secs);
        this.els.timer.dataset.low = String(secs <= 20);
      }
      if (this.els.objectives) {
        this.els.objectives.textContent = snapshot.objectivesSummary || "0 / 1";
      }
      if (this.els.lives) {
        const lives = typeof snapshot.lives === "number" ? snapshot.lives : 3;
        this.els.lives.textContent = `x${lives}`;
      }
      if (this.els.healthFill) {
        const pct = Math.max(
          0,
          Math.min(100, typeof snapshot.health === "number" ? snapshot.health : 100)
        );
        this.els.healthFill.style.width = `${pct}%`;
      }
      if (this.els.magnetPill && this.els.magnetText) {
        const isActive = Boolean(snapshot.magnetActive);
        this.els.magnetPill.dataset.active = String(isActive);
        this.els.magnetText.textContent = isActive
          ? snapshot.magnetConnected
            ? "BOOTS: LOCKED [E]"
            : "BOOTS: ON [E]"
          : "BOOTS: OFF [E]";
      }
      if (this.els.hintBanner) {
        if (snapshot.hintText) {
          this.els.hintBanner.textContent = snapshot.hintText;
          this.els.hintBanner.hidden = false;
        } else {
          this.els.hintBanner.hidden = true;
        }
      }
      if (this.els.soundBtn) {
        this.els.soundBtn.textContent = snapshot.soundEnabled
          ? "Sound: On"
          : "Sound: Off";
      }
    }
  }

  MagnetBoots.HUDManager = HUDManager;
  MagnetBoots.formatTime = formatTime;
})(window);
