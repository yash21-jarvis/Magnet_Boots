(function (global) {
  "use strict";

  const MagnetBoots = (global.MagnetBoots = global.MagnetBoots || {});

  const LEVEL_METADATA = Object.freeze([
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

  function getSurfaceTypes() {
    return MagnetBoots.SURFACE_TYPES || { METAL: "metal", NORMAL: "normal" };
  }

  function buildLevel1() {
    const S = getSurfaceTypes();
    return {
      id: 1,
      code: "LVL-01",
      name: "Magnetic Training",
      difficulty: "Easy",
      timeLimit: 120,
      width: 1600,
      height: 720,
      spawn: { x: 96, y: 588 },
      exitDoor: { x: 1460, y: 452, w: 46, h: 68, locked: false, isExit: true },
      checkpoints: [{ x: 890, y: 572, w: 28, h: 48 }],
      platforms: [
        // Outer perimeter walls & ceiling
        { x: 0, y: 0, w: 1600, h: 40, type: S.NORMAL },
        { x: 0, y: 40, w: 40, h: 680, type: S.NORMAL },
        { x: 1560, y: 40, w: 40, h: 680, type: S.NORMAL },

        // Section 1: Basic floor & jump obstacle
        { x: 40, y: 620, w: 456, h: 100, type: S.NORMAL },
        { x: 250, y: 574, w: 48, h: 46, type: S.NORMAL },

        // Section 2: Metal wall -> metal ceiling bridge -> metal drop wall
        { x: 460, y: 360, w: 36, h: 260, type: S.METAL },
        { x: 460, y: 324, w: 440, h: 36, type: S.METAL },
        { x: 864, y: 360, w: 36, h: 260, type: S.METAL },
        // Safety lower floor below bridge (non-magnetic) with hazard spikes
        { x: 496, y: 676, w: 368, h: 44, type: S.NORMAL },

        // Section 3: Post-bridge deck, static obstacle & climbable exit ledge
        { x: 864, y: 620, w: 416, h: 100, type: S.NORMAL },
        { x: 1060, y: 564, w: 48, h: 56, type: S.NORMAL },
        { x: 1280, y: 520, w: 280, h: 200, type: S.METAL },
      ],
      hazards: [
        { kind: "spikes", x: 520, y: 658, w: 320, h: 18 },
      ],
      collectibles: [
        { kind: "orb", x: 274, y: 536, r: 11, value: 100 },
        { kind: "orb", x: 680, y: 382, r: 11, value: 100 },
        { kind: "orb", x: 1084, y: 528, r: 11, value: 100 },
      ],
      objectives: [
        { id: "reach_exit", type: "exit", label: "Reach the Exit Door", required: 1, current: 0 },
      ],
      doors: [],
      hints: [
        { x: 40, w: 380, text: "HINT: Use A/D or Arrows to move, SPACE to jump over the barrier." },
        { x: 390, w: 220, text: "HINT: Press [E] to activate MAGNET BOOTS and climb the cyan metal wall!" },
        { x: 580, w: 300, text: "HINT: Walk upside-down across the metal ceiling using A/D, or climb with W/S." },
        { x: 960, w: 580, text: "HINT: Climb or jump onto the metal platform and enter the green EXIT DOOR." },
      ],
      decor: [
        { kind: "pipe", x: 40, y: 92, w: 1520, h: 18, horizontal: true },
        { kind: "conduit", x: 380, y: 40, w: 18, h: 580 },
        { kind: "conduit", x: 940, y: 40, w: 18, h: 580 },
        { kind: "machinery", x: 110, y: 516, w: 96, h: 104 },
        { kind: "machinery", x: 1360, y: 416, w: 80, h: 104 },
      ],
    };
  }

  function createLevel(levelId) {
    switch (Number(levelId)) {
      case 1:
      default:
        return buildLevel1();
    }
  }

  MagnetBoots.LEVEL_METADATA = LEVEL_METADATA;
  MagnetBoots.createLevel = createLevel;
})(window);
