(function (global) {
  "use strict";

  const { GAME_STATES, GameStateManager } = global.MagnetBoots || {};
  if (!GAME_STATES || !GameStateManager) {
    throw new Error("MagnetBoots game-state manager failed to load.");
  }

  const canvas = document.getElementById("app-canvas");
  if (!canvas) {
    throw new Error("Canvas element #app-canvas not found.");
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("2D rendering context is unavailable.");
  }

  const game = new GameStateManager();
  const screens = Array.from(document.querySelectorAll("[data-screen]"));
  const levelGrid = document.getElementById("level-grid");
  const selectedLevelSummary = document.getElementById("selected-level-summary");
  const hudSectorLabel = document.getElementById("hud-sector-label");
  const hudMagnetPill = document.getElementById("hud-magnet-pill");
  const hudMagnetText = document.getElementById("hud-magnet-text");

  const soundButtons = [
    {
      btn: document.getElementById("btn-sound-toggle"),
      label: document.getElementById("sound-toggle-label"),
    },
    {
      btn: document.getElementById("hud-sound-btn"),
      label: document.getElementById("hud-sound-btn"),
    },
    {
      btn: document.getElementById("pause-sound-btn"),
      label: document.getElementById("pause-sound-label"),
    },
  ];

  const viewport = {
    width: 0,
    height: 0,
    dpr: 1,
    lastTime: 0,
  };

  function resizeCanvas() {
    viewport.dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewport.width = window.innerWidth;
    viewport.height = window.innerHeight;

    canvas.width = Math.floor(viewport.width * viewport.dpr);
    canvas.height = Math.floor(viewport.height * viewport.dpr);
    ctx.setTransform(viewport.dpr, 0, 0, viewport.dpr, 0, 0);
  }

  function buildLevelCards() {
    if (!levelGrid) {
      return;
    }
    levelGrid.innerHTML = "";
    const levels = game.getLevels();

    for (let i = 0; i < levels.length; i += 1) {
      const lvl = levels[i];
      const card = document.createElement("button");
      card.type = "button";
      card.className = "level-card";
      card.dataset.levelId = String(lvl.id);

      card.innerHTML = `
        <div class="level-card-top">
          <span>${lvl.code}</span>
          <span class="level-diff">${lvl.difficulty}</span>
        </div>
        <div class="level-name">${lvl.name}</div>
        <div class="level-desc">${lvl.summary}</div>
      `;

      card.addEventListener("click", function () {
        game.selectLevel(lvl.id);
      });
      card.addEventListener("dblclick", function () {
        game.startGame(lvl.id);
      });

      levelGrid.appendChild(card);
    }
  }

  function syncUI(snapshot) {
    for (let i = 0; i < screens.length; i += 1) {
      const screen = screens[i];
      const isMatch = screen.dataset.screen === snapshot.state;
      screen.classList.toggle("active", isMatch);
    }

    const soundText = snapshot.soundEnabled ? "Sound: On" : "Sound: Off";
    for (let i = 0; i < soundButtons.length; i += 1) {
      const entry = soundButtons[i];
      if (entry.label) {
        entry.label.textContent = soundText;
      }
      if (entry.btn) {
        entry.btn.setAttribute("aria-pressed", String(snapshot.soundEnabled));
      }
    }

    if (levelGrid) {
      const cards = levelGrid.querySelectorAll(".level-card");
      cards.forEach(function (card) {
        const id = Number(card.dataset.levelId);
        card.classList.toggle("selected", id === snapshot.selectedLevel);
      });
    }

    const info = snapshot.levelInfo;
    if (selectedLevelSummary && info) {
      selectedLevelSummary.textContent = `Selected: ${info.code} ${info.name}`;
    }
    if (hudSectorLabel && info) {
      hudSectorLabel.textContent = `${info.code} // ${info.name.toUpperCase()}`;
    }
    if (hudMagnetPill && hudMagnetText) {
      const isActive = Boolean(snapshot.magnetActive);
      hudMagnetPill.dataset.active = String(isActive);
      hudMagnetText.textContent = isActive
        ? snapshot.magnetConnected
          ? "BOOTS: LOCKED [E]"
          : "BOOTS: ON [E]"
        : "BOOTS: OFF [E]";
    }
  }

  function handleAction(action) {
    switch (action) {
      case "play":
      case "launchSelected":
        game.startGame(game.selectedLevel);
        break;
      case "levelSelect":
        game.setState(GAME_STATES.LEVEL_SELECT);
        break;
      case "instructions":
        game.setState(GAME_STATES.INSTRUCTIONS);
        break;
      case "credits":
        game.setState(GAME_STATES.CREDITS);
        break;
      case "toggleSound":
        game.toggleSound();
        break;
      case "back":
        game.goBack();
        break;
      case "pause":
        if (game.getState() === GAME_STATES.PLAYING) {
          game.setState(GAME_STATES.PAUSED);
        }
        break;
      case "resume":
        if (game.getState() === GAME_STATES.PAUSED) {
          game.setState(GAME_STATES.PLAYING);
        }
        break;
      case "menu":
        game.setState(GAME_STATES.MENU);
        break;
      default:
        break;
    }
  }

  function bindEvents() {
    document.addEventListener("click", function (event) {
      const trigger = event.target.closest("[data-action]");
      if (!trigger) {
        return;
      }
      handleAction(trigger.dataset.action);
    });

    const KEY_MAP = {
      ArrowLeft: "left",
      KeyA: "left",
      ArrowRight: "right",
      KeyD: "right",
      ArrowUp: "up",
      KeyW: "up",
      ArrowDown: "down",
      KeyS: "down",
      Space: "jump",
    };

    window.addEventListener("keydown", function (event) {
      const mapped = KEY_MAP[event.code];
      if (mapped) {
        if (game.getState() === GAME_STATES.PLAYING) {
          event.preventDefault();
        }
        game.setInputKey(mapped, true);
        if (event.code === "KeyW" || event.code === "ArrowUp") {
          game.setInputKey("jump", true);
        }
      }

      if (event.code === "KeyE" && !event.repeat && game.getState() === GAME_STATES.PLAYING) {
        game.toggleMagnet();
      } else if (event.key === "Escape") {
        const current = game.getState();
        if (current === GAME_STATES.PLAYING) {
          game.setState(GAME_STATES.PAUSED);
        } else if (current !== GAME_STATES.MENU) {
          game.goBack();
        }
      } else if (event.key === "m" || event.key === "M") {
        game.toggleSound();
      }
    });

    window.addEventListener("keyup", function (event) {
      const mapped = KEY_MAP[event.code];
      if (mapped) {
        game.setInputKey(mapped, false);
        if (event.code === "KeyW" || event.code === "ArrowUp") {
          game.setInputKey("jump", false);
        }
      }
    });

    window.addEventListener("blur", function () {
      game.setInputKey("left", false);
      game.setInputKey("right", false);
      game.setInputKey("up", false);
      game.setInputKey("down", false);
      game.setInputKey("jump", false);
    });

    window.addEventListener("resize", resizeCanvas);
  }

  function loop(timestamp) {
    if (!viewport.lastTime) {
      viewport.lastTime = timestamp;
    }
    const dt = Math.min((timestamp - viewport.lastTime) / 1000, 0.1);
    viewport.lastTime = timestamp;

    game.update(dt, timestamp);
    game.render(ctx, viewport.width, viewport.height, timestamp);
    window.requestAnimationFrame(loop);
  }

  buildLevelCards();
  game.subscribe(syncUI);
  syncUI({
    state: game.getState(),
    previousState: null,
    soundEnabled: game.soundEnabled,
    selectedLevel: game.selectedLevel,
    levelInfo: game.getSelectedLevelInfo(),
  });
  bindEvents();
  resizeCanvas();
  window.requestAnimationFrame(loop);
})(window);
