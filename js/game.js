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

  class GameStateManager {
    constructor() {
      this.state = GAME_STATES.MENU;
      this.previousState = null;
      this.audio = global.MagnetBoots.AudioManager
        ? new global.MagnetBoots.AudioManager()
        : null;
      this.soundEnabled = this.audio ? this.audio.enabled : true;
      this.selectedLevel = 1;
      this.listeners = new Set();
      this.storage = global.MagnetBoots.GameStorage
        ? new global.MagnetBoots.GameStorage()
        : null;
      this.runStats = { levelScores: {}, levelTimes: {}, achievements: [] };

      this.particles = Array.from({ length: 42 }, (_, idx) => ({
        x: (idx * 73) % 1000 / 1000,
        y: (idx * 137) % 1000 / 1000,
        speed: 0.015 + (idx % 7) * 0.004,
        radius: 1.2 + (idx % 3) * 0.9,
        polarity: idx % 2 === 0 ? 1 : -1,
      }));
      this.effectParticles = [];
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
      this.objectives = global.MagnetBoots.ObjectiveTracker
        ? new global.MagnetBoots.ObjectiveTracker()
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
      this.scoring = global.MagnetBoots.ScoreManager
        ? new global.MagnetBoots.ScoreManager()
        : null;
      this.timeRemaining =
        (this.currentLevel && this.currentLevel.timeLimit) || 120;
      if (this.scoring) {
        this.scoring.reset(this.timeRemaining);
      }
      this.lives = 3;
      this.health = 100;
      this.maxHealth = 100;
      this.respawnPoint = { x: spawn.x, y: spawn.y };
      this.damageCooldown = 0;
      this.lastHudSecond = Math.ceil(this.timeRemaining);
      this.objectivesSummary = "0 / 1";
      this.hintText = "";
      if (this.objectives && this.currentLevel) {
        this.objectives.reset(this.currentLevel);
        this.objectivesSummary = this.objectives.getProgress(this.currentLevel);
      }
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

    isLevelUnlocked(levelId) {
      return this.storage ? this.storage.isLevelUnlocked(levelId) : Number(levelId) === 1;
    }

    getHighScore(levelId) {
      return this.storage ? this.storage.getHighScore(levelId) : 0;
    }

    playSound(name) {
      if (this.audio) {
        this.audio.play(name);
      }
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
        unlockedLevel: this.storage ? this.storage.getUnlockedLevel() : 1,
        levelInfo: this.getSelectedLevelInfo(),
        magnetActive: this.magnet ? this.magnet.active : false,
        magnetConnected: this.player ? this.player.magnetConnected : false,
        score: this.score,
        completionSummary: this.getCompletionSummary(),
        victorySummary: this.getVictorySummary(),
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
      if (nextState !== GAME_STATES.PLAYING) {
        Object.keys(this.input).forEach((key) => {
          this.input[key] = false;
        });
      }

      if (this.audio) {
        const pauseMusic =
          nextState === GAME_STATES.PAUSED ||
          nextState === GAME_STATES.LEVEL_COMPLETED ||
          nextState === GAME_STATES.GAME_OVER ||
          nextState === GAME_STATES.VICTORY;
        if (nextState === GAME_STATES.PLAYING) {
          this.audio.play("start");
        } else if (nextState === GAME_STATES.PAUSED) {
          this.audio.play("pause");
        } else if (nextState === GAME_STATES.LEVEL_COMPLETED || nextState === GAME_STATES.VICTORY) {
          this.audio.play("win");
        } else if (nextState === GAME_STATES.GAME_OVER) {
          this.audio.play("lose");
        } else if (nextState === GAME_STATES.MENU) {
          this.audio.play("back");
        }
        this.audio.setMusicPaused(pauseMusic);
      }

      this.notify();
    }

    selectLevel(levelId) {
      const target = LEVELS.find((lvl) => lvl.id === levelId);
      if (!target || !this.isLevelUnlocked(target.id)) {
        return false;
      }
      this.selectedLevel = target.id;
      this.notify();
      return true;
    }

    startGame(levelId) {
      let continueRun = false;
      if (levelId && typeof levelId === "object") {
        continueRun = Boolean(levelId.continueRun);
        levelId = levelId.levelId;
      }
      if (typeof levelId === "number" && !this.selectLevel(levelId)) {
        return false;
      }
      if (!this.isLevelUnlocked(this.selectedLevel)) {
        return false;
      }
      if (!continueRun) {
        this.runStats = { levelScores: {}, levelTimes: {}, achievements: [] };
      }
      this.resetLevelState();
      this.setState(GAME_STATES.PLAYING);
      this.notify();
      return true;
    }

    startNextLevel() {
      const nextLevel = this.selectedLevel + 1;
      if (nextLevel > LEVELS.length || !this.isLevelUnlocked(nextLevel)) {
        return false;
      }
      return this.startGame({ levelId: nextLevel, continueRun: true });
    }

    resetLevelState() {
      if (global.MagnetBoots.createLevel) {
        this.currentLevel = global.MagnetBoots.createLevel(this.selectedLevel);
      } else if (global.MagnetBoots.createTestRoom) {
        this.currentLevel = global.MagnetBoots.createTestRoom();
      }
      if (this.objectives) {
        this.objectives.reset(this.currentLevel);
      }
      const spawn = (this.currentLevel && this.currentLevel.spawn) || {
        x: 120,
        y: 628,
      };
      this.score = 0;
      this.timeRemaining =
        (this.currentLevel && this.currentLevel.timeLimit) || 120;
      if (this.scoring) {
        this.scoring.reset(this.timeRemaining);
      }
      this.lives = 3;
      this.health = this.maxHealth;
      this.respawnPoint = { x: spawn.x, y: spawn.y };
      this.damageCooldown = 0;
      this.lastHudSecond = Math.ceil(this.timeRemaining);
      (this.currentLevel.checkpoints || []).forEach((checkpoint) => {
        checkpoint.active = false;
      });
      this.objectivesSummary = this.computeObjectivesSummary();
      this.hintText = "";
      this.time = 0;
      this.playPulse = 0;
      this.effectParticles.length = 0;
      Object.keys(this.input).forEach((key) => {
        this.input[key] = false;
      });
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
      if (this.objectives && level) {
        return this.objectives.getProgress(level);
      }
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

    awardScore(points, x, y, label) {
      if (this.scoring) {
        this.score = this.scoring.award(points, x, y, label);
      } else {
        this.score += points;
      }
    }

    recordLevelCompletion() {
      const levelId = this.selectedLevel;
      const timeTaken = Math.max(
        0,
        (this.currentLevel.timeLimit || this.timeRemaining) - this.timeRemaining
      );
      this.runStats.levelScores[levelId] = this.score;
      this.runStats.levelTimes[levelId] = timeTaken;

      const allItems = (this.currentLevel.collectibles || []).concat(this.currentLevel.keys || []);
      if (allItems.length && allItems.every((item) => item.collected)) {
        this.addAchievement("Scavenger");
      }
      if (this.health === this.maxHealth && this.lives === 3) {
        this.addAchievement("Untouched");
      }
      if (this.timeRemaining >= (this.currentLevel.timeLimit || 0) * 0.5) {
        this.addAchievement("Speedrunner");
      }
      if (!this.runStats.achievements.includes("First Escape")) {
        this.addAchievement("First Escape");
      }
      if (levelId === LEVELS.length) {
        this.addAchievement("Mission Complete");
      }
      if (this.storage) {
        this.storage.saveHighScore(levelId, this.score);
        this.storage.unlockLevel(Math.min(levelId + 1, LEVELS.length));
      }
    }

    addAchievement(name) {
      if (!this.runStats.achievements.includes(name)) {
        this.runStats.achievements.push(name);
      }
    }

    getRunTotals() {
      const scores = Object.values(this.runStats.levelScores);
      const times = Object.values(this.runStats.levelTimes);
      return {
        score: scores.reduce((total, value) => total + value, 0),
        time: times.reduce((total, value) => total + value, 0),
      };
    }

    formatDuration(seconds) {
      const duration = Math.max(0, Math.floor(seconds || 0));
      const minutes = Math.floor(duration / 60);
      const remainder = duration % 60;
      return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
    }

    getCompletionSummary() {
      if (!this.currentLevel) {
        return "";
      }
      const timeTaken = (this.currentLevel.timeLimit || 0) - this.timeRemaining;
      const earned = this.runStats.achievements.length
        ? this.runStats.achievements.join(", ")
        : "None yet";
      return `Level score: ${this.score} · Time: ${this.formatDuration(timeTaken)} · Best: ${this.getHighScore(this.selectedLevel)} · Achievements: ${earned}`;
    }

    getVictorySummary() {
      const totals = this.getRunTotals();
      const earned = this.runStats.achievements.length
        ? this.runStats.achievements.join(", ")
        : "None";
      return `Final score: ${totals.score} · Total time: ${this.formatDuration(totals.time)} · Achievements: ${earned}`;
    }

    spawnEffectParticles(x, y, color) {
      for (let i = 0; i < 12; i += 1) {
        const angle = i * 2.399963229728653;
        const speed = 34 + (i % 4) * 12;
        this.effectParticles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.65,
          maxLife: 0.65,
          radius: 1.5 + (i % 3),
          color,
        });
      }
    }

    respawnPlayer() {
      if (!this.player) {
        return;
      }
      this.player.reset(this.respawnPoint.x, this.respawnPoint.y);
      if (this.magnet) {
        this.magnet.reset(this.player);
      }
    }

    applyHazardDamage() {
      if (this.damageCooldown > 0) {
        return false;
      }
      this.health = Math.max(0, this.health - 35);
      this.damageCooldown = 1;
      this.spawnEffectParticles(
        this.player.x + this.player.w * 0.5,
        this.player.y + this.player.h * 0.5,
        "#fb7185"
      );
      if (this.scoring) {
        this.scoring.onDamage();
      }
      if (this.health === 0) {
        this.lives -= 1;
        if (this.lives <= 0) {
          this.setState(GAME_STATES.GAME_OVER);
          return true;
        }
        this.health = this.maxHealth;
      }
      this.respawnPlayer();
      this.notify();
      return true;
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
      if (this.audio) {
        this.soundEnabled = this.audio.toggle();
      } else {
        this.soundEnabled = !this.soundEnabled;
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
      this.playSound(next ? "magnetOn" : "magnetOff");
      this.spawnEffectParticles(
        this.player.x + this.player.w * 0.5,
        this.player.y + this.player.h * 0.5,
        next ? "#22d3ee" : "#fb7185"
      );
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

      if (global.MagnetBoots.HazardSystem) {
        global.MagnetBoots.HazardSystem.updateLevel(
          this.currentLevel,
          dt,
          this.time,
          this.player
        );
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

      if (
        level.hazards &&
        global.MagnetBoots.HazardSystem.collides(this.player, level.hazards)
      ) {
        if (this.applyHazardDamage()) {
          this.playSound("hazard");
        }
        return;
      }

      if (level.checkpoints) {
        for (let i = 0; i < level.checkpoints.length; i += 1) {
          const checkpoint = level.checkpoints[i];
          if (!checkpoint.active && overlap(this.player, checkpoint)) {
            checkpoint.active = true;
            this.respawnPoint = { x: checkpoint.x, y: checkpoint.y + 16 };
            this.notify();
          }
        }
      }

      if (this.objectives) {
        const progress = this.objectives.update(level, this.player);
        if (progress.changed) {
          progress.collected.forEach((item) => {
            const points = item.id ? 200 : item.value || 100;
            this.awardScore(points, item.x, item.y, `+${points}`);
            this.spawnEffectParticles(item.x, item.y, "#facc15");
            this.playSound("collect");
          });
          progress.activated.forEach((target) => {
            this.awardScore(250, target.x, target.y, "+250 OBJECTIVE");
            this.spawnEffectParticles(target.x, target.y, "#34d399");
            this.playSound("objective");
          });
          this.objectivesSummary = progress.summary;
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
        this.awardScore(500, level.exitDoor.x + level.exitDoor.w * 0.5, level.exitDoor.y, "LEVEL CLEAR +500");
        if (this.scoring) {
          this.scoring.awardCompletion(
            this.timeRemaining,
            level.exitDoor.x + level.exitDoor.w * 0.5,
            level.exitDoor.y - 20
          );
          this.score = this.scoring.score;
        }
        this.recordLevelCompletion();
        this.setState(
          this.selectedLevel === LEVELS.length
            ? GAME_STATES.VICTORY
            : GAME_STATES.LEVEL_COMPLETED
        );
      }
    }

    update(dt) {
      const clampedDt = Math.min(dt, 0.1);
      if (this.state !== GAME_STATES.PAUSED) {
        this.time += clampedDt;
      }
      if (this.environment && this.state !== GAME_STATES.PAUSED) {
        this.environment.update(clampedDt);
      }
      if (this.state === GAME_STATES.PLAYING) {
        this.timeRemaining = Math.max(0, this.timeRemaining - clampedDt);
        this.damageCooldown = Math.max(0, this.damageCooldown - clampedDt);
        const shownSecond = Math.ceil(this.timeRemaining);
        if (shownSecond !== this.lastHudSecond) {
          this.lastHudSecond = shownSecond;
          this.notify();
        }
        if (this.timeRemaining <= 0) {
          this.setState(GAME_STATES.GAME_OVER);
          return;
        }
        this.playPulse += clampedDt * 2.2;
        if (this.scoring) {
          const bonusAwarded = this.scoring.update(clampedDt, this.player);
          this.score = this.scoring.score;
          if (bonusAwarded) {
            this.notify();
          }
        }
        this.accumulator = Math.min(this.accumulator + clampedDt, this.fixedDt * 6);
        while (this.accumulator >= this.fixedDt) {
          this.fixedUpdate(this.fixedDt);
          this.accumulator -= this.fixedDt;
        }
      }
      if (this.state !== GAME_STATES.PAUSED) {
        this.effectParticles = this.effectParticles.filter((particle) => {
          particle.life -= clampedDt;
          particle.x += particle.vx * clampedDt;
          particle.y += particle.vy * clampedDt;
          particle.vx *= 0.985;
          particle.vy *= 0.985;
          return particle.life > 0;
        });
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
      if (global.MagnetBoots.HazardSystem) {
        global.MagnetBoots.HazardSystem.render(ctx, level.hazards || [], this.time);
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

      if (level.keys) {
        for (let i = 0; i < level.keys.length; i += 1) {
          const key = level.keys[i];
          if (key.collected || key.revealed === false) {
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
    }

    render(ctx, width, height) {
      if (
        (this.state === GAME_STATES.PLAYING ||
          this.state === GAME_STATES.PAUSED ||
          this.state === GAME_STATES.LEVEL_COMPLETED ||
          this.state === GAME_STATES.GAME_OVER ||
          this.state === GAME_STATES.VICTORY) &&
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
          if (level.platforms[i].visible !== false) {
            this.environment.renderPlatform(ctx, level.platforms[i]);
          }
        }
        this.renderExitDoor(ctx, level.exitDoor);
        this.renderDoors(ctx, level.doors);
        this.renderBasicCollectiblesAndHazards(ctx, level);
        if (this.scoring) {
          this.scoring.render(ctx);
        }
        if (this.player) {
          this.player.render(ctx);
        }
        for (let i = 0; i < this.effectParticles.length; i += 1) {
          const particle = this.effectParticles[i];
          ctx.save();
          ctx.globalAlpha = particle.life / particle.maxLife;
          ctx.fillStyle = particle.color;
          ctx.beginPath();
          ctx.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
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
