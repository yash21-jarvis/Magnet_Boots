# Magnet Boots

Magnet Boots is a browser-based, 2D platform game built with HTML5 Canvas and vanilla JavaScript. Switch magnetic boots on and off to cross industrial decks, walls, ceilings, hazards and reactor facilities.

## Features

- Five campaign levels with Easy, Medium, Hard, Very Hard and Expert difficulty ratings.
- Magnetic floor, wall and ceiling traversal, jumping, checkpoints and touch controls.
- Moving lasers, timed electric zones, rotating obstacles, spikes, moving platforms, disappearing platforms and collapsing metal platforms.
- Collectibles, hidden keys, power switches, reactor objectives and locked exits.
- Countdown timer, health, lives, per-level score, time bonuses and floating score effects.
- Pause, resume, restart, level progression, achievements and a final victory screen.
- Web Audio music and sound effects, with a persistent mute toggle.
- Unlocked levels and per-level high scores saved in browser localStorage.

## Controls

| Action | Keyboard |
| --- | --- |
| Move left / right | `A` / `D` or `←` / `→` |
| Climb on walls | `W` / `S` or `↑` / `↓` |
| Jump | `Space` |
| Toggle magnetic boots | `E` |
| Pause / resume | `Esc` |
| Restart current level | `R` |
| Toggle sound | `M` or the Sound button |
| Toggle physics debug overlay | `F1` |

On-screen directional, jump and magnet buttons are also available while playing.

## Run locally

No package installation or build step is required.

1. Clone or download this repository.
2. Open `index.html` in a modern desktop browser.

If your browser restricts local files, serve the repository root instead:

```powershell
python -m http.server 8000
```

Then open `http://localhost:8000/`.

## Tests

Node.js 18 or newer is recommended. Run the gameplay, hazards, scoring, storage and state tests from the repository root:

```powershell
node --test tests\game.test.js
```

## Screenshots

Add screenshots here after capturing gameplay:

<!-- Suggested captures: main menu, magnetic wall/ceiling traversal, Magnetic Maze, reactor facility, victory screen. -->

## GitHub Pages

Pages has not been enabled from this repository yet. After publishing, the expected project URL is:

**GitHub Pages:** https://yash21-jarvis.github.io/Magnet_Boots/

To enable it, open **Settings → Pages**, choose **Deploy from a branch**, select branch **`main`** and folder **`/ (root)`**, then click **Save**. GitHub will publish the static site after the workflow completes.
