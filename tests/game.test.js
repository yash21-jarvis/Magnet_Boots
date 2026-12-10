"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");

const ROOT = path.resolve(__dirname, "..");
const MODULES = [
  "environment.js",
  "collision.js",
  "player.js",
  "magnet.js",
  "physics.js",
  "hazards.js",
  "objectives.js",
  "scoring.js",
  "storage.js",
  "audio.js",
  "levels.js",
  "game.js",
];

test("HTML entry point references existing stylesheets and scripts", () => {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const references = Array.from(html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g));
  assert.ok(references.length > 0);
  references.forEach((match) => {
    assert.ok(fs.existsSync(path.join(ROOT, match[1])), `Missing asset ${match[1]}`);
  });
});

function createRuntime(savedProgress) {
  const values = new Map();
  if (savedProgress) {
    values.set("magnet_boots_progress_v1", JSON.stringify(savedProgress));
  }
  const window = {
    console,
    localStorage: {
      getItem: (key) => values.get(key) || null,
      setItem: (key, value) => values.set(key, value),
    },
  };
  const context = {
    window,
    Math,
    Date,
    Set,
    Object,
    Array,
    Number,
    String,
    Boolean,
    Error,
    console,
  };
  MODULES.forEach((module) => {
    const filename = path.join(ROOT, "js", module);
    vm.runInNewContext(fs.readFileSync(filename, "utf8"), context, { filename });
  });
  return { MagnetBoots: window.MagnetBoots, values };
}

function actorAt(x, y) {
  return { x: x - 12, y: y - 16, w: 24, h: 32, alive: true };
}

test("all five levels construct shared hazards and timed platforms", () => {
  const { MagnetBoots } = createRuntime();
  for (let id = 1; id <= 5; id += 1) {
    const level = MagnetBoots.createLevel(id);
    assert.equal(level.id, id);
    assert.ok(level.platforms.length > 0);
    assert.ok(level.hazards.every((hazard) => hazard instanceof MagnetBoots.HazardSystem.Hazard));
  }
  assert.ok(MagnetBoots.createLevel(3).platforms.some(
    (platform) => platform instanceof MagnetBoots.HazardSystem.MovingPlatform
  ));
  assert.ok(MagnetBoots.createLevel(4).platforms.some(
    (platform) => platform instanceof MagnetBoots.HazardSystem.DisappearingPlatform
  ));
  assert.ok(MagnetBoots.createLevel(5).platforms.some(
    (platform) => platform instanceof MagnetBoots.HazardSystem.CollapsingMetalPlatform
  ));
});

test("two of three maze keys unlock the vault, while any third key remains optional", () => {
  const { MagnetBoots } = createRuntime();
  const level = MagnetBoots.createLevel(4);
  const objectives = new MagnetBoots.ObjectiveTracker();
  objectives.reset(level);
  const physics = new MagnetBoots.PhysicsWorld();
  assert.equal(level.keys.length, 3);
  assert.equal(level.objectives[0].required, 2);
  assert.ok(physics.getSolidColliders(level).some((solid) => solid.x === 1200));

  objectives.update(level, actorAt(950, 356));
  assert.equal(level.keys[1].revealed, true);
  objectives.update(level, actorAt(1000, 356));
  assert.equal(level.doors[0].locked, false);
  assert.equal(physics.getSolidColliders(level).some((solid) => solid.x === 1200), false);
  assert.equal(level.exitDoor.locked, true);
  assert.equal(objectives.isComplete(level), false);
  assert.equal(objectives.getProgress(level), "1 / 2 keys");

  objectives.update(level, { x: 1740, y: 444, w: 32, h: 32, alive: true });
  assert.equal(level.exitDoor.locked, false);
  assert.equal(objectives.isComplete(level), true);
  assert.equal(level.keys[0].collected, false);

  objectives.reset(level);
  objectives.update(level, actorAt(638, 420));
  assert.equal(level.doors[0].locked, false);
  assert.equal(level.keys[2].collected, false);
  objectives.update(level, { x: 1740, y: 444, w: 32, h: 32, alive: true });
  assert.equal(level.keys[2].collected, true);
  assert.equal(level.exitDoor.locked, false);
  assert.equal(objectives.isComplete(level), true);
  assert.equal(level.keys[1].collected, false);
});

test("reactor objective remains gated until all three switches are active", () => {
  const { MagnetBoots } = createRuntime();
  const level = MagnetBoots.createLevel(5);
  const objectives = new MagnetBoots.ObjectiveTracker();
  objectives.reset(level);
  const core = level.targets.find((target) => target.id === "reactor-core");

  objectives.update(level, actorAt(core.x, core.y));
  assert.equal(core.active, false);
  assert.equal(level.exitDoor.locked, true);

  ["switch-a", "switch-b", "switch-c"].forEach((id) => {
    const target = level.targets.find((candidate) => candidate.id === id);
    objectives.update(level, actorAt(target.x, target.y));
  });
  assert.equal(level.exitDoor.locked, true);
  objectives.update(level, actorAt(core.x, core.y));
  assert.equal(core.active, true);
  assert.equal(level.exitDoor.locked, false);
});

test("hazards move deterministically and use collision geometry", () => {
  const { MagnetBoots } = createRuntime();
  const system = MagnetBoots.HazardSystem;
  const laser = system.createHazard({
    kind: "movingLaser", x: 10, y: 20, w: 100, h: 8,
    axis: "y", range: 30, speed: 1, phase: 0,
  });
  laser.update(Math.PI / 2);
  assert.equal(laser.y, 50);

  const electric = system.createHazard({
    kind: "electricZone", x: 0, y: 0, w: 40, h: 40,
    period: 3, activeDuration: 1, phase: 0,
  });
  electric.update(0.5);
  assert.equal(electric.collides({ x: 5, y: 5, w: 10, h: 10 }), true);
  electric.update(2);
  assert.equal(electric.collides({ x: 5, y: 5, w: 10, h: 10 }), false);

  const rotating = system.createHazard({
    kind: "rotatingObstacle", x: 0, y: 0, length: 100, thickness: 8,
    rotationSpeed: 1,
  });
  rotating.update(0);
  assert.equal(rotating.collides({ x: 40, y: -4, w: 12, h: 12 }), true);
  assert.equal(rotating.collides({ x: 40, y: 30, w: 12, h: 12 }), false);

  const movingPlatform = MagnetBoots.createLevel(3).platforms.find(
    (platform) => platform instanceof system.MovingPlatform
  );
  movingPlatform.update(0);
  movingPlatform.update(Math.PI / (2 * movingPlatform.speed));
  assert.equal(movingPlatform.x, movingPlatform.baseX + movingPlatform.range);
  assert.equal(movingPlatform.dx, movingPlatform.range);
});

test("movement, jumping, magnet toggles, and floor-wall-ceiling collision transitions work", () => {
  const { MagnetBoots } = createRuntime();
  const game = new MagnetBoots.GameStateManager();
  game.startGame(1);
  const startingX = game.player.x;
  game.setInputKey("right", true);
  for (let i = 0; i < 12; i += 1) {
    game.fixedUpdate(1 / 60);
  }
  assert.ok(game.player.x > startingX);
  game.setInputKey("jump", true);
  game.fixedUpdate(1 / 60);
  assert.ok(game.player.vy < 0);
  assert.equal(game.toggleMagnet(), true);
  assert.equal(game.magnet.active, true);

  const level = MagnetBoots.createLevel(1);
  const player = new MagnetBoots.Player(428, 500);
  const magnet = new MagnetBoots.MagnetSystem();
  const physics = new MagnetBoots.PhysicsWorld();
  player.vx = 200;
  physics.stepPlayer(1 / 60, player, { right: true }, magnet, level);
  assert.equal(player.gravityDir, MagnetBoots.GRAVITY_DIRS.DOWN);
  magnet.active = true;
  player.vx = 200;
  physics.stepPlayer(1 / 60, player, { right: true }, magnet, level);
  assert.equal(player.gravityDir, MagnetBoots.GRAVITY_DIRS.RIGHT);

  player.x = 520;
  player.y = 350;
  player.vx = 0;
  player.vy = -100;
  player.gravityDir = MagnetBoots.GRAVITY_DIRS.RIGHT;
  player.grounded = false;
  physics.resolveSubstep(1 / 60, player, physics.getSolidColliders(level), magnet);
  assert.equal(player.gravityDir, MagnetBoots.GRAVITY_DIRS.UP);
});

test("magnetic face selection resists direction changes around metal corners", () => {
  const { MagnetBoots } = createRuntime();
  const magnet = new MagnetBoots.MagnetSystem();
  const player = new MagnetBoots.Player(60, 60);
  const platform = {
    x: 100,
    y: 100,
    w: 40,
    h: 40,
    type: MagnetBoots.SURFACE_TYPES.METAL,
  };

  player.gravityDir = MagnetBoots.GRAVITY_DIRS.DOWN;
  assert.equal(magnet.findNearestMetalFace(player, [platform]).gravityDir, MagnetBoots.GRAVITY_DIRS.DOWN);

  player.y = 70;
  const edgeFace = magnet.findNearestMetalFace(player, [platform]);
  assert.equal(edgeFace.gravityDir, MagnetBoots.GRAVITY_DIRS.RIGHT);

  player.gravityDir = edgeFace.gravityDir;
  player.y = 60;
  assert.equal(magnet.findNearestMetalFace(player, [platform]).gravityDir, MagnetBoots.GRAVITY_DIRS.RIGHT);

  const movingPlayer = new MagnetBoots.Player(60, 60);
  const activeMagnet = new MagnetBoots.MagnetSystem();
  const physics = new MagnetBoots.PhysicsWorld();
  activeMagnet.active = true;
  const world = { platforms: [platform] };
  let previousDirection = movingPlayer.gravityDir;
  let directionChanges = 0;
  for (let frame = 0; frame < 120; frame += 1) {
    physics.stepPlayer(1 / 60, movingPlayer, {}, activeMagnet, world);
    if (movingPlayer.gravityDir !== previousDirection) {
      directionChanges += 1;
      previousDirection = movingPlayer.gravityDir;
    }
  }
  assert.equal(directionChanges, 1);
  assert.equal(movingPlayer.magnetConnected, true);
});

test("disappearing and collapsing platforms become non-solid and return", () => {
  const { MagnetBoots } = createRuntime();
  const level = MagnetBoots.createLevel(4);
  const platform = level.platforms.find(
    (candidate) => candidate instanceof MagnetBoots.HazardSystem.DisappearingPlatform
  );
  const player = { x: platform.x, y: platform.y - 20, w: 24, h: 32 };
  platform.update(2, player);
  assert.equal(platform.visible, false);
  assert.equal(platform.solid, false);
  platform.update(3, null);
  assert.equal(platform.visible, true);
  assert.equal(platform.solid, true);
});

test("scoring awards objectives, clean-run bonuses, time bonuses, and resets", () => {
  const { MagnetBoots } = createRuntime();
  const scoring = new MagnetBoots.ScoreManager();
  scoring.reset(120);
  scoring.award(100, 10, 20, "+100");
  for (let i = 0; i < 149; i += 1) {
    scoring.update(0.1, actorAt(0, 0));
  }
  assert.equal(scoring.score, 100);
  scoring.onDamage();
  for (let i = 0; i < 150; i += 1) {
    scoring.update(0.1, actorAt(0, 0));
  }
  assert.equal(scoring.score, 150);
  assert.equal(scoring.awardCompletion(25, 30, 40), 250);
  assert.equal(scoring.score, 400);
  scoring.reset(120);
  assert.equal(scoring.score, 0);
  assert.equal(scoring.popups.length, 0);
});

test("audio creates a looping music bed, event tones, pause fade, and persisted mute", () => {
  const values = new Map();
  let toneCount = 0;
  let musicSource;
  const parameter = () => ({
    value: 0,
    setTargetAtTime(value) { this.value = value; },
    setValueAtTime(value) { this.value = value; },
    exponentialRampToValueAtTime() {},
  });
  class FakeAudioContext {
    constructor() {
      this.sampleRate = 100;
      this.currentTime = 0;
      this.state = "running";
      this.destination = {};
    }
    createGain() { return { gain: parameter(), connect() {} }; }
    createBuffer(_channels, length) {
      return { getChannelData: () => new Float32Array(length) };
    }
    createBufferSource() {
      musicSource = { loop: false, connect() {}, start() {} };
      return musicSource;
    }
    createOscillator() {
      toneCount += 1;
      return { frequency: parameter(), connect() {}, start() {}, stop() {} };
    }
  }
  const window = {
    AudioContext: FakeAudioContext,
    console,
    localStorage: {
      getItem: (key) => values.get(key) || null,
      setItem: (key, value) => values.set(key, value),
    },
  };
  vm.runInNewContext(
    fs.readFileSync(path.join(ROOT, "js", "audio.js"), "utf8"),
    { window, Math, Number, String, Boolean }
  );
  const audio = new window.MagnetBoots.AudioManager();
  audio.play("button");
  audio.play("magnetOn");
  audio.play("win");
  assert.equal(musicSource.loop, true);
  assert.ok(toneCount >= 6);
  audio.setMusicPaused(true);
  assert.equal(audio.musicGain.gain.value, 0);
  assert.equal(audio.toggle(), false);
  assert.equal(values.get("magnet_boots_sound_enabled"), "false");
  audio.toggle();
  assert.equal(audio.enabled, true);
  assert.equal(values.get("magnet_boots_sound_enabled"), "true");
});

test("progression rejects locked levels and persists completion unlocks", () => {
  const { MagnetBoots, values } = createRuntime();
  const game = new MagnetBoots.GameStateManager();
  assert.equal(game.startGame(2), false);
  assert.equal(game.startGame(1), true);
  game.awardScore(100, 100, 100, "+100");
  game.player.x = 1460;
  game.player.y = 452;
  game.updateLevelGameplay(1);
  assert.equal(game.isLevelUnlocked(2), true);
  assert.ok(game.getHighScore(1) > 0);
  const saved = JSON.parse(values.get("magnet_boots_progress_v1"));
  assert.equal(saved.unlockedLevel, 2);
  assert.ok(saved.highScores["1"] > 0);
});

test("pause freezes simulation, restart resets a full attempt, and timer ends play", () => {
  const { MagnetBoots } = createRuntime({ version: 1, unlockedLevel: 5, highScores: {} });
  const game = new MagnetBoots.GameStateManager();
  game.startGame(4);
  game.timeRemaining = 90;
  game.time = 7;
  game.setState(MagnetBoots.GAME_STATES.PAUSED);
  game.update(0.1);
  assert.equal(game.timeRemaining, 90);
  assert.equal(game.time, 7);
  game.setState(MagnetBoots.GAME_STATES.PLAYING);
  game.update(0.1);
  assert.ok(game.timeRemaining < 90);

  game.score = 500;
  game.scoring.score = 500;
  game.health = 40;
  game.lives = 1;
  game.currentLevel.keys[0].collected = true;
  game.restartLevel();
  assert.equal(game.score, 0);
  assert.equal(game.timeRemaining, 180);
  assert.equal(game.health, 100);
  assert.equal(game.lives, 3);
  assert.equal(game.time, 0);
  assert.ok(game.currentLevel.keys.every((key) => !key.collected));

  game.timeRemaining = 0.01;
  game.lastHudSecond = 1;
  game.update(0.1);
  assert.equal(game.getState(), MagnetBoots.GAME_STATES.GAME_OVER);
});

test("checkpoint respawns preserve the checkpoint and zero lives ends the run", () => {
  const { MagnetBoots } = createRuntime();
  const game = new MagnetBoots.GameStateManager();
  game.startGame(1);
  game.player.x = 890;
  game.player.y = 572;
  game.updateLevelGameplay(1);
  assert.equal(game.respawnPoint.x, 890);
  assert.equal(game.respawnPoint.y, 588);
  assert.equal(game.applyHazardDamage(), true);
  assert.equal(game.health, 65);
  assert.equal(game.player.x, 890);
  assert.equal(game.player.y, 588);
  assert.equal(game.applyHazardDamage(), false);
  game.lives = 1;
  game.health = 35;
  game.damageCooldown = 0;
  game.applyHazardDamage();
  game.health = 35;
  game.damageCooldown = 0;
  game.applyHazardDamage();
  assert.equal(game.getState(), MagnetBoots.GAME_STATES.GAME_OVER);
});

test("final objective completion displays campaign victory totals", () => {
  const { MagnetBoots } = createRuntime({ version: 1, unlockedLevel: 5, highScores: {} });
  const game = new MagnetBoots.GameStateManager();
  game.startGame(5);
  game.currentLevel.targets.forEach((target) => {
    target.active = true;
  });
  game.currentLevel.exitDoor.locked = false;
  game.player.x = game.currentLevel.exitDoor.x;
  game.player.y = game.currentLevel.exitDoor.y;
  game.updateLevelGameplay(1);
  assert.equal(game.getState(), MagnetBoots.GAME_STATES.VICTORY);
  assert.match(game.getVictorySummary(), /Mission Complete/);
  assert.match(game.getVictorySummary(), /Total time/);
});
