(function (global) {
  "use strict";

  const GAME_STATES = Object.freeze({
    MENU: "menu",
    LEVEL_SELECT: "levelSelect",
    INSTRUCTIONS: "instructions",
    CREDITS: "credits",
    PLAYING: "playing",
    PAUSED: "paused",
  });

  const LEVELS = Object.freeze([
    {
      id: 1,
      code: "SEC-01",
      name: "Docking Bay Alpha",
      difficulty: "Standard",
      summary: "Calibrate polarity boots across low-gravity cargo decks.",
    },
    {
      id: 2,
      code: "SEC-02",
      name: "Polarity Shaft",
      difficulty: "Standard",
      summary: "Chain ceiling and floor reversals through vertical vents.",
    },
    {
      id: 3,
      code: "SEC-03",
      name: "Mag-Rail Conduit",
      difficulty: "Elevated",
      summary: "Ride energized tracks while avoiding charged barriers.",
    },
    {
      id: 4,
      code: "SEC-04",
      name: "Flux Reactor",
      difficulty: "Hard",
      summary: "Navigate alternating magnetic coils under timed surges.",
    },
    {
      id: 5,
      code: "SEC-05",
      name: "Zero-G Core",
      difficulty: "Extreme",
      summary: "Master continuous polarity switching in the central core.",
    },
  ]);

  const SOUND_STORAGE_KEY = "magnet_boots_sound_enabled";

  function readSavedSoundPreference() {
    try {
      const raw = global.localStorage.getItem(SOUND_STORAGE_KEY);
      if (raw === null) {
        return true;
      }
      return raw === "true";
    } catch (_err) {
      return true;
    }
  }

  function saveSoundPreference(enabled) {
    try {
      global.localStorage.setItem(SOUND_STORAGE_KEY, String(enabled));
    } catch (_err) {
      // Ignore storage failures under restricted file:// contexts.
    }
  }

  class SoundEngine {
    constructor() {
      this.ctx = null;
    }

    ensureContext() {
      if (this.ctx) {
        if (this.ctx.state === "suspended") {
          this.ctx.resume().catch(function () {});
        }
        return this.ctx;
      }
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) {
        return null;
      }
      this.ctx = new AudioCtx();
      return this.ctx;
    }

    playTone(frequency, duration, type, gainValue) {
      const ctx = this.ensureContext();
      if (!ctx) {
        return;
      }
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type || "sine";
      osc.frequency.setValueAtTime(frequency, now);
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, frequency * 1.18),
        now + duration
      );

      gain.gain.setValueAtTime(gainValue || 0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    }

    playClick() {
      this.playTone(520, 0.08, "triangle", 0.06);
    }

    playConfirm() {
      if (!this.ensureContext()) {
        return;
      }
      this.playTone(440, 0.09, "sine", 0.06);
      global.setTimeout(() => this.playTone(660, 0.12, "triangle", 0.05), 55);
    }

    playBack() {
      this.playTone(340, 0.08, "sine", 0.05);
    }
  }

  class GameStateManager {
    constructor() {
      this.state = GAME_STATES.MENU;
      this.previousState = null;
      this.soundEnabled = readSavedSoundPreference();
      this.selectedLevel = 1;
      this.listeners = new Set();
      this.sound = new SoundEngine();

      this.particles = Array.from({ length: 42 }, (_, idx) => ({
        x: (idx * 73) % 1000 / 1000,
        y: (idx * 137) % 1000 / 1000,
        speed: 0.015 + (idx % 7) * 0.004,
        radius: 1.2 + (idx % 3) * 0.9,
        polarity: idx % 2 === 0 ? 1 : -1,
      }));
      this.time = 0;
      this.playPulse = 0;
      this.fixedDt = 1 / 60;
      this.accumulator = 0;
      this.input = {
        left: false,
        right: false,
        up: false,
        down: false,
        upJustPressed: false,
        jump: false,
        jumpJustPressed: false,
        magnetJustPressed: false,
      };
      this.environment = global.MagnetBoots.EnvironmentRenderer
        ? new global.MagnetBoots.EnvironmentRenderer()
        : null;
      this.testRoom = global.MagnetBoots.createTestRoom
        ? global.MagnetBoots.createTestRoom()
        : null;
      if (this.testRoom) {
        this.testRoom.showLegend = true;
      }
      this.player = global.MagnetBoots.Player
        ? new global.MagnetBoots.Player(120, 628)
        : null;
      if (this.player) {
        this.player.grounded = true;
      }
      this.magnet = global.MagnetBoots.MagnetSystem
        ? new global.MagnetBoots.MagnetSystem()
        : null;

      this.score = 0;
      this.timeRemaining = 120;
      this.lives = 3;
      this.health = 100;
      this.maxHealth = 100;
      this.objectivesSummary = "0 / 1";
      this.hintText = "";
    }

    getState() {
      return this.state;
    }

    getLevels() {
      return LEVELS;
    }

    getSelectedLevelInfo() {
      return (
        LEVELS.find((lvl) => lvl.id === this.selectedLevel) || LEVELS[0]
      );
    }

    subscribe(listener) {
      if (typeof listener === "function") {
        this.listeners.add(listener);
      }
      return () => {
        this.listeners.delete(listener);
      };
    }

    notify() {
      const snapshot = {
        state: this.state,
        previousState: this.previousState,
        soundEnabled: this.soundEnabled,
        selectedLevel: this.selectedLevel,
        levelInfo: this.getSelectedLevelInfo(),
        magnetActive: this.magnet ? this.magnet.active : false,
        magnetConnected: this.player ? this.player.magnetConnected : false,
        score: this.score,
        timeRemaining: this.timeRemaining,
        lives: this.lives,
        health: this.health,
        objectivesSummary: this.objectivesSummary,
        hintText: this.hintText,
      };
      this.listeners.forEach((listener) => listener(snapshot));
    }

    setState(nextState) {
      const validStates = Object.values(GAME_STATES);
      if (!validStates.includes(nextState)) {
        throw new Error(`Invalid game state: ${nextState}`);
      }
      if (this.state === nextState) {
        return;
      }
      this.previousState = this.state;
      this.state = nextState;

      if (this.soundEnabled) {
        if (nextState === GAME_STATES.PLAYING) {
          this.sound.playConfirm();
        } else if (nextState === GAME_STATES.MENU) {
          this.sound.playBack();
        } else {
          this.sound.playClick();
        }
      }

      this.notify();
    }

    selectLevel(levelId) {
      const target = LEVELS.find((lvl) => lvl.id === levelId);
      if (!target) {
        return;
      }
      this.selectedLevel = target.id;
      if (this.soundEnabled) {
        this.sound.playClick();
      }
      this.notify();
    }

    startGame(levelId) {
      if (typeof levelId === "number") {
        this.selectLevel(levelId);
      }
      this.resetLevelState();
      this.setState(GAME_STATES.PLAYING);
      this.notify();
    }

    resetLevelState() {
      this.score = 0;
      this.timeRemaining = 120;
      this.lives = 3;
      this.health = this.maxHealth;
      this.objectivesSummary = "0 / 1";
      this.hintText = "";
      this.accumulator = 0;
      if (this.player) {
        this.player.reset(120, 628);
      }
      if (this.magnet) {
        this.magnet.reset(this.player);
      }
    }

    restartLevel() {
      this.resetLevelState();
      if (this.state !== GAME_STATES.PLAYING) {
        this.setState(GAME_STATES.PLAYING);
      } else {
        this.notify();
      }
    }

    toggleSound() {
      this.soundEnabled = !this.soundEnabled;
      saveSoundPreference(this.soundEnabled);
      if (this.soundEnabled) {
        this.sound.playConfirm();
      }
      this.notify();
      return this.soundEnabled;
    }

    goBack() {
      if (this.state === GAME_STATES.PAUSED) {
        this.setState(GAME_STATES.PLAYING);
        return;
      }
      if (this.state !== GAME_STATES.MENU) {
        this.setState(GAME_STATES.MENU);
      }
    }

    toggleMagnet() {
      if (!this.magnet || !this.player || !this.player.alive) {
        return false;
      }
      const next = this.magnet.toggle(this.player);
      if (this.soundEnabled) {
        if (next) {
          this.sound.playTone(620, 0.08, "sine", 0.05);
        } else {
          this.sound.playTone(300, 0.07, "triangle", 0.04);
        }
      }
      this.notify();
      return next;
    }

    setInputKey(action, pressed) {
      if (action === "jump" && pressed && !this.input.jump) {
        this.input.jumpJustPressed = true;
      }
      if (action === "up" && pressed && !this.input.up) {
        this.input.upJustPressed = true;
      }
      if (action === "magnet" && pressed) {
        this.toggleMagnet();
        return;
      }
      if (action in this.input) {
        this.input[action] = pressed;
      }
    }

    resolveBasicPlatforms(player, platforms) {
      const dirs = global.MagnetBoots.GRAVITY_DIRS || {
        DOWN: "down",
        UP: "up",
        LEFT: "left",
        RIGHT: "right",
      };
      const metalType = global.MagnetBoots.SURFACE_TYPES
        ? global.MagnetBoots.SURFACE_TYPES.METAL
        : "metal";
      const magnetOn = this.magnet && this.magnet.active && player.jumpLockTimer <= 0;

      player.grounded = false;

      // Horizontal movement & resolution
      const preVx = player.vx;
      player.x += player.vx * this.fixedDt;
      for (let i = 0; i < platforms.length; i += 1) {
        const p = platforms[i];
        if (
          player.x < p.x + p.w &&
          player.x + player.w > p.x &&
          player.y < p.y + p.h &&
          player.y + player.h > p.y
        ) {
          if (player.vx > 0) {
            player.x = p.x - player.w;
            if (player.gravityDir === dirs.RIGHT) {
              player.grounded = true;
            } else if (
              magnetOn &&
              p.type === metalType &&
              (player.gravityDir === dirs.DOWN || player.gravityDir === dirs.UP)
            ) {
              // Inner corner transition: floor/ceiling -> right wall
              const prevDir = player.gravityDir;
              player.gravityDir = dirs.RIGHT;
              player.grounded = true;
              player.magnetConnected = true;
              player.attachedSurface = p;
              player.vy =
                prevDir === dirs.UP
                  ? Math.max(110, Math.abs(preVx) * 0.7)
                  : -Math.max(110, Math.abs(preVx) * 0.7);
            }
          } else if (player.vx < 0) {
            player.x = p.x + p.w;
            if (player.gravityDir === dirs.LEFT) {
              player.grounded = true;
            } else if (
              magnetOn &&
              p.type === metalType &&
              (player.gravityDir === dirs.DOWN || player.gravityDir === dirs.UP)
            ) {
              // Inner corner transition: floor/ceiling -> left wall
              const prevDir = player.gravityDir;
              player.gravityDir = dirs.LEFT;
              player.grounded = true;
              player.magnetConnected = true;
              player.attachedSurface = p;
              player.vy =
                prevDir === dirs.UP
                  ? Math.max(110, Math.abs(preVx) * 0.7)
                  : -Math.max(110, Math.abs(preVx) * 0.7);
            }
          }
          player.vx = 0;
        }
      }

      // Vertical movement & resolution
      const preVy = player.vy;
      player.y += player.vy * this.fixedDt;
      for (let i = 0; i < platforms.length; i += 1) {
        const p = platforms[i];
        if (
          player.x < p.x + p.w &&
          player.x + player.w > p.x &&
          player.y < p.y + p.h &&
          player.y + player.h > p.y
        ) {
          if (player.vy >= 0) {
            player.y = p.y - player.h;
            if (player.gravityDir === dirs.DOWN) {
              player.grounded = true;
            } else if (
              magnetOn &&
              p.type === metalType &&
              (player.gravityDir === dirs.LEFT || player.gravityDir === dirs.RIGHT)
            ) {
              // Inner corner transition: wall -> floor
              const prevDir = player.gravityDir;
              player.gravityDir = dirs.DOWN;
              player.grounded = true;
              player.magnetConnected = true;
              player.attachedSurface = p;
              player.vx =
                prevDir === dirs.LEFT
                  ? Math.max(110, Math.abs(preVy) * 0.7)
                  : -Math.max(110, Math.abs(preVy) * 0.7);
            }
          } else if (player.vy < 0) {
            player.y = p.y + p.h;
            if (player.gravityDir === dirs.UP) {
              player.grounded = true;
            } else if (
              magnetOn &&
              p.type === metalType &&
              (player.gravityDir === dirs.LEFT || player.gravityDir === dirs.RIGHT)
            ) {
              // Inner corner transition: wall -> ceiling
              const prevDir = player.gravityDir;
              player.gravityDir = dirs.UP;
              player.grounded = true;
              player.magnetConnected = true;
              player.attachedSurface = p;
              player.vx =
                prevDir === dirs.LEFT
                  ? Math.max(110, Math.abs(preVy) * 0.7)
                  : -Math.max(110, Math.abs(preVy) * 0.7);
            }
          }
          player.vy = 0;
        }
      }
    }

    fixedUpdate(dt) {
      if (this.state !== GAME_STATES.PLAYING || !this.player || !this.testRoom) {
        this.input.jumpJustPressed = false;
        this.input.magnetJustPressed = false;
        return;
      }

      const prevSurface = this.player.attachedSurface;
      const prevDir = this.player.gravityDir;
      const wasGrounded = this.player.grounded;

      this.player.applyBasicMovement(dt, this.input);
      this.resolveBasicPlatforms(this.player, this.testRoom.platforms);

      if (this.magnet) {
        const wasConnected = this.player.magnetConnected;
        if (wasGrounded && !this.player.grounded && prevSurface) {
          this.magnet.tryOuterCornerWrap(
            this.player,
            prevSurface,
            prevDir,
            this.testRoom.platforms
          );
        }
        this.magnet.update(dt, this.player, this.testRoom.platforms);
        if (wasConnected !== this.player.magnetConnected) {
          this.notify();
        }
      }

      this.player.updateAnimation(dt);

      this.input.jumpJustPressed = false;
      this.input.upJustPressed = false;
      this.input.magnetJustPressed = false;
    }

    update(dt) {
      const clampedDt = Math.min(dt, 0.1);
      this.time += clampedDt;
      if (this.environment) {
        this.environment.update(clampedDt);
      }
      if (this.state === GAME_STATES.PLAYING) {
        this.playPulse += clampedDt * 2.2;
        this.accumulator = Math.min(this.accumulator + clampedDt, this.fixedDt * 6);
        while (this.accumulator >= this.fixedDt) {
          this.fixedUpdate(this.fixedDt);
          this.accumulator -= this.fixedDt;
        }
      }
      for (let i = 0; i < this.particles.length; i += 1) {
        const p = this.particles[i];
        p.y -= p.speed * clampedDt * (p.polarity > 0 ? 1 : -0.7);
        if (p.y < -0.02) {
          p.y = 1.02;
        } else if (p.y > 1.02) {
          p.y = -0.02;
        }
      }
    }

    renderBackground(ctx, width, height) {
      const bgGrad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.42,
        Math.min(width, height) * 0.08,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.78
      );
      bgGrad.addColorStop(0, "#10213a");
      bgGrad.addColorStop(0.55, "#09111f");
      bgGrad.addColorStop(1, "#04070e");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Perspective cyber grid
      const spacing = 52;
      ctx.strokeStyle = "rgba(56, 189, 248, 0.08)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      const offsetX = (width * 0.5) % spacing;
      const offsetY = (height * 0.5) % spacing;
      for (let x = offsetX; x < width; x += spacing) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = offsetY; y < height; y += spacing) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();

      // Magnetic field arcs behind menu
      const cx = width * 0.5;
      const cy = height * 0.5;
      const baseR = Math.min(width, height) * 0.24;
      for (let ring = 0; ring < 3; ring += 1) {
        const radius = baseR * (0.9 + ring * 0.34);
        const start = this.time * (0.35 - ring * 0.1) + ring * 1.4;
        ctx.strokeStyle =
          ring % 2 === 0
            ? "rgba(34, 211, 238, 0.16)"
            : "rgba(244, 63, 94, 0.14)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, start, start + Math.PI * 1.15);
        ctx.stroke();
      }

      // Polarity particles (cyan = north, crimson = south)
      for (let i = 0; i < this.particles.length; i += 1) {
        const p = this.particles[i];
        const px = p.x * width;
        const py = p.y * height;
        ctx.fillStyle =
          p.polarity > 0
            ? "rgba(56, 189, 248, 0.55)"
            : "rgba(251, 113, 133, 0.5)";
        ctx.beginPath();
        ctx.arc(px, py, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    renderPlayingPlaceholder(ctx, width, height) {
      const cx = width * 0.5;
      const cy = height * 0.5;
      const level = this.getSelectedLevelInfo();
      const pulse = 1 + Math.sin(this.playPulse) * 0.07;

      // Magnetic floor & ceiling plates preview
      ctx.fillStyle = "rgba(34, 211, 238, 0.12)";
      ctx.fillRect(width * 0.12, height * 0.2, width * 0.76, 8);
      ctx.fillStyle = "rgba(251, 113, 133, 0.14)";
      ctx.fillRect(width * 0.12, height * 0.8, width * 0.76, 8);

      // Center core beacon
      ctx.strokeStyle = "#22d3ee";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 46 * pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "#e2e8f0";
      ctx.textAlign = "center";
      ctx.font = "700 20px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText(`${level.code} // ${level.name.toUpperCase()}`, cx, cy - 8);

      ctx.fillStyle = "#94a3b8";
      ctx.font = "14px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      ctx.fillText(
        "Gameplay simulation stage ready for Phase 3+",
        cx,
        cy + 20
      );
      ctx.textAlign = "left";
    }

    render(ctx, width, height) {
      if (
        (this.state === GAME_STATES.PLAYING ||
          this.state === GAME_STATES.PAUSED) &&
        this.environment &&
        this.testRoom
      ) {
        const scale = Math.min(
          width / this.testRoom.width,
          height / this.testRoom.height
        );
        const offsetX = (width - this.testRoom.width * scale) * 0.5;
        const offsetY = (height - this.testRoom.height * scale) * 0.5;

        this.environment.renderParallaxBackground(
          ctx,
          width,
          height,
          Math.sin(this.time * 0.25) * 80,
          0
        );
        ctx.save();
        ctx.translate(offsetX, offsetY);
        ctx.scale(scale, scale);
        this.environment.renderDecor(ctx, this.testRoom.decor);
        for (let i = 0; i < this.testRoom.platforms.length; i += 1) {
          this.environment.renderPlatform(ctx, this.testRoom.platforms[i]);
        }
        if (this.testRoom.showLegend) {
          this.environment.drawSurfaceBadge(
            ctx,
            180,
            472,
            "NON-MAGNETIC SURFACE",
            false
          );
          this.environment.drawSurfaceBadge(
            ctx,
            520,
            372,
            "METAL (MAGNETIC)",
            true
          );
        }
        if (this.player) {
          this.player.render(ctx);
        }
        if (this.magnet && this.player) {
          this.magnet.renderEffects(ctx, this.player);
        }
        ctx.restore();
        return;
      }
      this.renderBackground(ctx, width, height);
    }
  }

  Object.assign((global.MagnetBoots = global.MagnetBoots || {}), {
    GAME_STATES: GAME_STATES,
    LEVELS: LEVELS,
    GameStateManager: GameStateManager,
  });
})(window);
