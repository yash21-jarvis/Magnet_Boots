(function (global) {
  "use strict";

  const GAME_STATES = Object.freeze({
    MENU: "menu",
    LEVEL_SELECT: "levelSelect",
    INSTRUCTIONS: "instructions",
    CREDITS: "credits",
    PLAYING: "playing",
    PAUSED: "paused",
    LEVEL_COMPLETED: "level-completed",
    GAME_OVER: "game-over",
    VICTORY: "victory",
  });

  const LEVELS =
    (global.MagnetBoots && global.MagnetBoots.LEVEL_METADATA) ||
    Object.freeze([
    {
      id: 1,
      code: "LVL-01",
      name: "Magnetic Training",
      difficulty: "Easy",
      summary: "Learn movement, magnetic boots, wall climbing, and ceiling walking.",
      timeLimit: 120,
    },
    {
      id: 2,
      code: "LVL-02",
      name: "Magnetic Challenge",
      difficulty: "Medium",
      summary: "Complete two data-core targets across narrow platforms and moving hazards.",
      timeLimit: 135,
    },
    {
      id: 3,
      code: "LVL-03",
      name: "Electric Escape",
      difficulty: "Hard",
      summary: "Activate three power switches past timed electric shock zones and mag-lifts.",
      timeLimit: 150,
    },
    {
      id: 4,
      code: "LVL-04",
      name: "Magnetic Maze",
      difficulty: "Very Hard",
      summary: "Navigate floor, wall, and ceiling routes to unlock the maze vault.",
      timeLimit: 180,
    },
    {
      id: 5,
      code: "LVL-05",
      name: "Ultimate Magnetic Mission",
      difficulty: "Expert",
      summary: "Complete three objectives, deactivate the reactor, and escape before zero.",
      timeLimit: 180,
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
      this.currentLevel = global.MagnetBoots.createLevel
        ? global.MagnetBoots.createLevel(this.selectedLevel)
        : global.MagnetBoots.createTestRoom
        ? global.MagnetBoots.createTestRoom()
        : null;
      const spawn = (this.currentLevel && this.currentLevel.spawn) || {
        x: 120,
        y: 628,
      };
      this.player = global.MagnetBoots.Player
        ? new global.MagnetBoots.Player(spawn.x, spawn.y)
        : null;
      if (this.player) {
        this.player.grounded = true;
      }
      this.magnet = global.MagnetBoots.MagnetSystem
        ? new global.MagnetBoots.MagnetSystem()
        : null;
      this.physics = global.MagnetBoots.PhysicsWorld
        ? new global.MagnetBoots.PhysicsWorld()
        : null;

      this.cameraX = 0;
      this.cameraY = 0;
      this.score = 0;
      this.timeRemaining =
        (this.currentLevel && this.currentLevel.timeLimit) || 120;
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
      if (global.MagnetBoots.createLevel) {
        this.currentLevel = global.MagnetBoots.createLevel(this.selectedLevel);
      } else if (global.MagnetBoots.createTestRoom) {
        this.currentLevel = global.MagnetBoots.createTestRoom();
      }
      const spawn = (this.currentLevel && this.currentLevel.spawn) || {
        x: 120,
        y: 628,
      };
      this.score = 0;
      this.timeRemaining =
        (this.currentLevel && this.currentLevel.timeLimit) || 120;
      this.lives = 3;
      this.health = this.maxHealth;
      this.objectivesSummary = this.computeObjectivesSummary();
      this.hintText = "";
      this.cameraX = 0;
      this.cameraY = 0;
      this.accumulator = 0;
      if (this.player) {
        this.player.spawnX = spawn.x;
        this.player.spawnY = spawn.y;
        this.player.reset(spawn.x, spawn.y);
      }
      if (this.magnet) {
        this.magnet.reset(this.player);
      }
    }

    computeObjectivesSummary() {
      const level = this.currentLevel;
      if (level && level.keys && level.keys.length > 0) {
        const found = level.keys.filter((key) => key.collected).length;
        return `${found} / ${level.keys.length} keys`;
      }
      if (level && level.id === 5 && level.targets) {
        const switches = level.targets.filter((target) => target.kind === "switch" && target.active).length;
        const reactor = level.targets.some((target) => target.kind === "reactor" && target.active) ? 1 : 0;
        return `SW ${switches}/3 · CORE ${reactor}/1`;
      }
      if (!level || !level.targets || level.targets.length === 0) {
        return level && level.exitDoor && !level.exitDoor.locked ? "0 / 1" : "0 / 1";
      }
      const done = level.targets.filter((t) => t.active).length;
      return `${done} / ${level.targets.length}`;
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

    toggleDebug() {
      if (!this.physics) {
        return false;
      }
      return this.physics.toggleDebug();
    }

    fixedUpdate(dt) {
      if (
        this.state !== GAME_STATES.PLAYING ||
        !this.player ||
        !this.currentLevel
      ) {
        this.input.jumpJustPressed = false;
        this.input.upJustPressed = false;
        this.input.magnetJustPressed = false;
        return;
      }

      const wasConnected = this.player.magnetConnected;
      const prevHint = this.hintText;

      // Update moving platforms before player physics step
      if (this.currentLevel.platforms) {
        for (let i = 0; i < this.currentLevel.platforms.length; i += 1) {
          const p = this.currentLevel.platforms[i];
          if (!p.moving) {
            continue;
          }
          const prevX = p.x;
          const prevY = p.y;
          const offset =
            Math.sin(this.time * (p.speed || 1.5) + (p.phase || 0)) *
            (p.range || 100);
          if (p.axis === "x") {
            p.x = p.baseX + offset;
          } else {
            p.y = p.baseY + offset;
          }
          p.dx = p.x - prevX;
          p.dy = p.y - prevY;
        }
      }

      if (this.physics) {
        this.physics.stepPlayer(
          dt,
          this.player,
          this.input,
          this.magnet,
          this.currentLevel
        );
      }

      this.updateLevelGameplay(dt);

      if (
        wasConnected !== this.player.magnetConnected ||
        prevHint !== this.hintText
      ) {
        this.notify();
      }

      this.player.updateAnimation(dt);

      this.input.jumpJustPressed = false;
      this.input.upJustPressed = false;
      this.input.magnetJustPressed = false;
    }

    updateLevelGameplay(_dt) {
      const level = this.currentLevel;
      const overlap = global.MagnetBoots.Collision
        ? global.MagnetBoots.Collision.aabbOverlap
        : null;
      if (!level || !overlap || !this.player.alive) {
        return;
      }

      // Active tutorial hint lookup
      this.hintText = "";
      if (level.hints) {
        const pcx = this.player.x + this.player.w * 0.5;
        for (let i = 0; i < level.hints.length; i += 1) {
          const h = level.hints[i];
          if (pcx >= h.x && pcx <= h.x + h.w) {
            this.hintText = h.text;
            break;
          }
        }
      }

      // Collectibles
      if (level.collectibles) {
        const hits = global.MagnetBoots.Collision.findOverlappingEntities(
          this.player,
          level.collectibles
        );
        for (let i = 0; i < hits.length; i += 1) {
          hits[i].collected = true;
          this.score += hits[i].value || 100;
          if (this.soundEnabled) {
            this.sound.playConfirm();
          }
          this.notify();
        }
      }

      if (level.keys) {
        let keysChanged = false;
        for (let i = 0; i < level.keys.length; i += 1) {
          const key = level.keys[i];
          if (!key.collected && global.MagnetBoots.Collision.circleRectOverlap(key.x, key.y, key.r, this.player)) {
            key.collected = true;
            this.score += 200;
            keysChanged = true;
            if (this.soundEnabled) {
              this.sound.playConfirm();
            }
          }
        }
        if (keysChanged) {
          const availableKeys = level.keys.filter((key) => key.collected).map((key) => key.id);
          const unlockReadyDoors = (doors) => {
            (doors || []).forEach((door) => {
              if (door.requiresKeys && door.requiresKeys.every((keyId) => availableKeys.indexOf(keyId) !== -1)) {
                door.locked = false;
              }
            });
          };
          unlockReadyDoors(level.doors);
          unlockReadyDoors(level.exitDoor ? [level.exitDoor] : []);
          this.objectivesSummary = this.computeObjectivesSummary();
          this.notify();
        }
      }

      // Moving & static hazards
      if (level.hazards) {
        for (let i = 0; i < level.hazards.length; i += 1) {
          const hz = level.hazards[i];
          if (hz.kind === "movingOrb") {
            const offset = Math.sin(this.time * (hz.speed || 2) + (hz.phase || 0)) * (hz.range || 100);
            if (hz.axis === "x") {
              hz.x = hz.baseX + offset;
            } else {
              hz.y = hz.baseY + offset;
            }
          } else if (hz.kind === "electricZone") {
            const period = hz.period || 3.0;
            const cycle = (this.time + (hz.phase || 0)) % period;
            hz.active = cycle < (hz.activeDuration || 1.4);
            hz.warning = !hz.active && cycle > period - 0.55;
          } else if (hz.kind === "movingLaser") {
            const offset = Math.sin(this.time * (hz.speed || 1.5) + (hz.phase || 0)) * (hz.range || 80);
            if (hz.axis === "x") {
              hz.x = hz.baseX + offset;
            } else {
              hz.y = hz.baseY + offset;
            }
          }
          const hit =
            hz.kind === "movingOrb"
              ? global.MagnetBoots.Collision.circleRectOverlap(hz.x, hz.y, hz.r, this.player)
              : hz.kind === "electricZone"
              ? hz.active && overlap(this.player, hz)
              : overlap(this.player, hz);
          if (hit) {
            this.player.reset(this.player.spawnX, this.player.spawnY);
            if (this.magnet) {
              this.magnet.reset(this.player);
            }
            if (this.soundEnabled) {
              this.sound.playBack();
            }
            this.notify();
            return;
          }
        }
      }

      // Level targets (simultaneous objectives)
      if (level.targets && level.targets.length > 0) {
        let changed = false;
        for (let i = 0; i < level.targets.length; i += 1) {
          const tgt = level.targets[i];
          const requirementsMet =
            !tgt.requiresTargets ||
            tgt.requiresTargets.every((requiredId) =>
              level.targets.some((target) => target.id === requiredId && target.active)
            );
          if (
            !tgt.active &&
            requirementsMet &&
            global.MagnetBoots.Collision.circleRectOverlap(tgt.x, tgt.y, tgt.r + 4, this.player)
          ) {
            tgt.active = true;
            this.score += 250;
            changed = true;
            if (this.soundEnabled) {
              this.sound.playConfirm();
            }
          }
        }
        if (changed) {
          if (level.objectives) {
            const switches = level.targets.filter((target) => target.kind === "switch" && target.active).length;
            const reactor = level.targets.some((target) => target.kind === "reactor" && target.active) ? 1 : 0;
            level.objectives.forEach((objective) => {
              if (objective.id === "switches") {
                objective.current = switches;
              } else if (objective.id === "reactor") {
                objective.current = reactor;
              }
            });
          }
          const allDone = level.targets.every((t) => t.active);
          if (allDone && level.exitDoor) {
            level.exitDoor.locked = false;
          }
          this.objectivesSummary = this.computeObjectivesSummary();
          this.notify();
        }
      }

      // Exit door check
      if (
        level.exitDoor &&
        !level.exitDoor.locked &&
        (!level.exitDoor.requiresTargets ||
          level.exitDoor.requiresTargets.every((requiredId) =>
            level.targets && level.targets.some((target) => target.id === requiredId && target.active)
          )) &&
        overlap(this.player, level.exitDoor)
      ) {
        this.objectivesSummary = "1 / 1";
        this.score += 500;
        this.setState(GAME_STATES.LEVEL_COMPLETED);
      }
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

    renderExitDoor(ctx, door) {
      if (!door) {
        return;
      }
      ctx.save();
      ctx.fillStyle = door.locked ? "#334155" : "#064e3b";
      ctx.fillRect(door.x, door.y, door.w, door.h);
      ctx.strokeStyle = door.locked ? "#f59e0b" : "#34d399";
      ctx.lineWidth = 3;
      ctx.strokeRect(door.x + 1.5, door.y + 1.5, door.w - 3, door.h - 3);

      // Inner portal glow
      const pulse = 0.55 + 0.35 * Math.sin(this.time * 4);
      ctx.fillStyle = door.locked
        ? "rgba(245, 158, 11, 0.2)"
        : `rgba(52, 211, 153, ${pulse.toFixed(2)})`;
      ctx.fillRect(door.x + 7, door.y + 8, door.w - 14, door.h - 12);

      ctx.fillStyle = door.locked ? "#fbbf24" : "#6ee7b7";
      ctx.font = "700 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      ctx.textAlign = "center";
      ctx.fillText(
        door.locked ? "LOCKED" : "EXIT",
        door.x + door.w * 0.5,
        door.y - 6
      );
      ctx.restore();
    }

    renderDoors(ctx, doors) {
      if (!doors) {
        return;
      }
      for (let i = 0; i < doors.length; i += 1) {
        const door = doors[i];
        ctx.save();
        ctx.fillStyle = door.locked ? "#334155" : "#064e3b";
        ctx.fillRect(door.x, door.y, door.w, door.h);
        ctx.strokeStyle = door.locked ? "#f59e0b" : "#34d399";
        ctx.lineWidth = 3;
        ctx.strokeRect(door.x + 1.5, door.y + 1.5, door.w - 3, door.h - 3);
        ctx.fillStyle = door.locked ? "#fbbf24" : "#6ee7b7";
        ctx.font = "700 9px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText(door.locked ? "LOCKED" : "OPEN", door.x + door.w * 0.5, door.y - 6);
        ctx.restore();
      }
    }

    renderBasicCollectiblesAndHazards(ctx, level) {
      if (level.hazards) {
        for (let i = 0; i < level.hazards.length; i += 1) {
          const hz = level.hazards[i];
          if (hz.kind === "electricZone") {
            ctx.save();
            if (hz.active) {
              ctx.fillStyle = "rgba(56, 189, 248, 0.24)";
              ctx.fillRect(hz.x, hz.y, hz.w, hz.h);
              ctx.strokeStyle = "#38bdf8";
              ctx.lineWidth = 2;
              ctx.strokeRect(hz.x, hz.y, hz.w, hz.h);
              ctx.strokeStyle = "#e0f2fe";
              ctx.beginPath();
              const midY = hz.y + hz.h * 0.5;
              ctx.moveTo(hz.x, midY);
              for (let lx = hz.x + 16; lx < hz.x + hz.w; lx += 18) {
                ctx.lineTo(lx, midY + Math.sin(this.time * 40 + lx) * (hz.h * 0.35));
              }
              ctx.lineTo(hz.x + hz.w, midY);
              ctx.stroke();
            } else {
              ctx.fillStyle = hz.warning
                ? "rgba(250, 204, 21, 0.16)"
                : "rgba(148, 163, 184, 0.08)";
              ctx.fillRect(hz.x, hz.y, hz.w, hz.h);
              ctx.strokeStyle = hz.warning ? "#facc15" : "rgba(148, 163, 184, 0.25)";
              ctx.setLineDash([5, 5]);
              ctx.strokeRect(hz.x, hz.y, hz.w, hz.h);
            }
            ctx.restore();
          } else if (hz.kind === "movingLaser") {
            ctx.save();
            ctx.fillStyle = "rgba(251, 113, 133, 0.2)";
            ctx.fillRect(hz.x - 4, hz.y - 4, hz.w + 8, hz.h + 8);
            ctx.fillStyle = "#fb7185";
            ctx.fillRect(hz.x, hz.y, hz.w, hz.h);
            ctx.fillStyle = "#fff1f2";
            ctx.fillRect(hz.x, hz.y + hz.h * 0.4, hz.w, Math.max(2, hz.h * 0.2));
            ctx.restore();
          } else if (hz.kind === "movingOrb") {
            ctx.save();
            ctx.fillStyle = "rgba(251, 113, 133, 0.25)";
            ctx.beginPath();
            ctx.arc(hz.x, hz.y, hz.r + 6, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#f43f5e";
            ctx.beginPath();
            ctx.arc(hz.x, hz.y, hz.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = "#fda4af";
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.restore();
          } else {
            ctx.fillStyle = "#fb7185";
            const toothW = 14;
            for (let x = hz.x; x < hz.x + hz.w - 4; x += toothW) {
              ctx.beginPath();
              ctx.moveTo(x, hz.y + hz.h);
              ctx.lineTo(x + toothW * 0.5, hz.y);
              ctx.lineTo(x + toothW, hz.y + hz.h);
              ctx.closePath();
              ctx.fill();
            }
          }
        }
      }

      if (level.targets) {
        for (let i = 0; i < level.targets.length; i += 1) {
          const t = level.targets[i];
          ctx.save();
          ctx.strokeStyle = t.active ? "#34d399" : "#22d3ee";
          ctx.fillStyle = t.active
            ? "rgba(52, 211, 153, 0.3)"
            : "rgba(34, 211, 238, 0.2)";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = t.active ? "#6ee7b7" : "#67e8f9";
          ctx.font = "700 10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
          ctx.textAlign = "center";
          const targetLabel = t.active ? "OK" : t.kind === "reactor" ? "CORE" : "NODE";
          ctx.fillText(targetLabel, t.x, t.y + 3);
          ctx.restore();
        }
      }

      if (level.collectibles) {
        for (let i = 0; i < level.collectibles.length; i += 1) {
          const c = level.collectibles[i];
          if (c.collected) {
            continue;
          }

          if (level.keys) {
            for (let i = 0; i < level.keys.length; i += 1) {
              const key = level.keys[i];
              if (key.collected) {
                continue;
              }
              const bob = Math.sin(this.time * 4 + key.x * 0.03) * 3;
              ctx.save();
              ctx.translate(key.x, key.y + bob);
              ctx.strokeStyle = "#facc15";
              ctx.lineWidth = 4;
              ctx.beginPath();
              ctx.arc(-4, 0, 6, 0, Math.PI * 2);
              ctx.moveTo(2, 0);
              ctx.lineTo(13, 0);
              ctx.lineTo(13, 5);
              ctx.moveTo(8, 0);
              ctx.lineTo(8, 4);
              ctx.stroke();
              ctx.restore();
            }
          }
          const bob = Math.sin(this.time * 4 + c.x * 0.05) * 3;
          ctx.save();
          ctx.fillStyle = "rgba(250, 204, 21, 0.22)";
          ctx.beginPath();
          ctx.arc(c.x, c.y + bob, c.r + 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#facc15";
          ctx.beginPath();
          ctx.arc(c.x, c.y + bob, c.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    }

    render(ctx, width, height) {
      if (
        (this.state === GAME_STATES.PLAYING ||
          this.state === GAME_STATES.PAUSED ||
          this.state === GAME_STATES.LEVEL_COMPLETED ||
          this.state === GAME_STATES.GAME_OVER) &&
        this.environment &&
        this.currentLevel
      ) {
        const level = this.currentLevel;
        const scale = Math.min(height / level.height, 1.35);
        const viewW = width / scale;
        const viewH = height / scale;

        if (this.player) {
          const targetCamX = Math.max(
            0,
            Math.min(
              Math.max(0, level.width - viewW),
              this.player.x + this.player.w * 0.5 - viewW * 0.45
            )
          );
          const targetCamY = Math.max(
            0,
            Math.min(
              Math.max(0, level.height - viewH),
              this.player.y + this.player.h * 0.5 - viewH * 0.5
            )
          );
          this.cameraX += (targetCamX - this.cameraX) * 0.14;
          this.cameraY += (targetCamY - this.cameraY) * 0.14;
        }

        const padX = level.width < viewW ? (viewW - level.width) * 0.5 : 0;
        const padY = level.height < viewH ? (viewH - level.height) * 0.5 : 0;

        this.environment.renderParallaxBackground(
          ctx,
          width,
          height,
          this.cameraX,
          this.cameraY
        );
        ctx.save();
        ctx.scale(scale, scale);
        ctx.translate(padX - this.cameraX, padY - this.cameraY);
        this.environment.renderDecor(ctx, level.decor);
        for (let i = 0; i < level.platforms.length; i += 1) {
          this.environment.renderPlatform(ctx, level.platforms[i]);
        }
        this.renderExitDoor(ctx, level.exitDoor);
        this.renderDoors(ctx, level.doors);
        this.renderBasicCollectiblesAndHazards(ctx, level);
        if (this.player) {
          this.player.render(ctx);
        }
        if (this.magnet && this.player) {
          this.magnet.renderEffects(ctx, this.player);
        }
        if (this.physics && this.player) {
          this.physics.renderDebugOverlay(ctx, this.player, level);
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
