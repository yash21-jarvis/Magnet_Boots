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

  function buildLevel2() {
    const S = getSurfaceTypes();
    return {
      id: 2,
      code: "LVL-02",
      name: "Magnetic Challenge",
      difficulty: "Medium",
      timeLimit: 135,
      width: 1800,
      height: 720,
      spawn: { x: 80, y: 588 },
      exitDoor: { x: 1660, y: 452, w: 46, h: 68, locked: true, isExit: true },
      checkpoints: [{ x: 960, y: 472, w: 28, h: 48 }],
      platforms: [
        // Chamber bounds
        { x: 0, y: 0, w: 1800, h: 40, type: S.NORMAL },
        { x: 0, y: 40, w: 40, h: 680, type: S.NORMAL },
        { x: 1760, y: 40, w: 40, h: 680, type: S.NORMAL },

        // Start deck
        { x: 40, y: 620, w: 240, h: 100, type: S.NORMAL },

        // Narrow alternating platforms (left-mid)
        { x: 340, y: 540, w: 100, h: 24, type: S.METAL },
        { x: 500, y: 440, w: 100, h: 24, type: S.NORMAL },
        { x: 370, y: 310, w: 110, h: 24, type: S.METAL },
        { x: 540, y: 120, w: 260, h: 32, type: S.METAL }, // Upper ceiling/platform for Target A

        // Mid checkpoint bridge
        { x: 880, y: 520, w: 180, h: 28, type: S.NORMAL },
        // Overhead metal rail for switching across mid-right
        { x: 900, y: 220, w: 580, h: 32, type: S.METAL },

        // Lower narrow platforms for Target B
        { x: 1120, y: 610, w: 110, h: 24, type: S.NORMAL },
        { x: 1280, y: 610, w: 130, h: 24, type: S.METAL },
        { x: 1450, y: 570, w: 80, h: 24, type: S.NORMAL },

        // Exit ledge
        { x: 1560, y: 520, w: 200, h: 200, type: S.METAL },

        // Pit hazard floor
        { x: 280, y: 684, w: 1280, h: 36, type: S.NORMAL },
      ],
      hazards: [
        { kind: "spikes", x: 300, y: 666, w: 1240, h: 18 },
        {
          kind: "movingOrb",
          x: 660,
          y: 350,
          baseX: 660,
          baseY: 350,
          r: 16,
          axis: "y",
          range: 120,
          speed: 2.2,
          phase: 0,
        },
        {
          kind: "movingOrb",
          x: 1180,
          y: 410,
          baseX: 1180,
          baseY: 410,
          r: 16,
          axis: "x",
          range: 190,
          speed: 2.0,
          phase: 1.1,
        },
      ],
      collectibles: [
        { kind: "orb", x: 390, y: 502, r: 10, value: 100 },
        { kind: "orb", x: 970, y: 482, r: 10, value: 100 },
        { kind: "orb", x: 1190, y: 274, r: 10, value: 100 },
      ],
      targets: [
        { id: "target_a", kind: "target", x: 670, y: 182, r: 16, label: "Alpha Node", active: false },
        { id: "target_b", kind: "target", x: 1345, y: 572, r: 16, label: "Beta Node", active: false },
      ],
      objectives: [
        { id: "targets", type: "target", label: "Activate Both Nodes", required: 2, current: 0 },
      ],
      doors: [],
      hints: [
        { x: 40, w: 320, text: "OBJECTIVE: Activate Alpha Node (upper) & Beta Node (lower), then reach the Exit." },
      ],
      decor: [
        { kind: "pipe", x: 40, y: 78, w: 1720, h: 16, horizontal: true },
        { kind: "conduit", x: 520, y: 40, w: 18, h: 644 },
        { kind: "conduit", x: 1240, y: 40, w: 18, h: 644 },
        { kind: "machinery", x: 100, y: 516, w: 96, h: 104 },
      ],
    };
  }

  function buildLevel3() {
    const S = getSurfaceTypes();
    return {
      id: 3,
      code: "LVL-03",
      name: "Electric Escape",
      difficulty: "Hard",
      timeLimit: 150,
      width: 2000,
      height: 720,
      spawn: { x: 80, y: 588 },
      exitDoor: { x: 1860, y: 452, w: 46, h: 68, locked: true, isExit: true },
      checkpoints: [{ x: 1080, y: 572, w: 28, h: 48 }],
      platforms: [
        // Bounds
        { x: 0, y: 0, w: 2000, h: 40, type: S.NORMAL },
        { x: 0, y: 40, w: 40, h: 680, type: S.NORMAL },
        { x: 1960, y: 40, w: 40, h: 680, type: S.NORMAL },

        // Start power bay
        { x: 40, y: 620, w: 276, h: 100, type: S.NORMAL },
        // Climbable metal pylon to Switch 1
        { x: 280, y: 240, w: 36, h: 380, type: S.METAL },
        { x: 280, y: 208, w: 240, h: 32, type: S.METAL },

        // Lower shock bay floor
        { x: 316, y: 620, w: 240, h: 100, type: S.NORMAL },

        // Moving magnetic platform across generator trench
        {
          x: 720,
          y: 440,
          baseX: 720,
          baseY: 440,
          w: 130,
          h: 24,
          type: S.METAL,
          moving: true,
          axis: "x",
          range: 140,
          speed: 1.5,
          phase: 0,
          dx: 0,
          dy: 0,
        },

        // Center power substation (Switch 2)
        { x: 980, y: 620, w: 290, h: 100, type: S.NORMAL },

        // Vertical moving magnetic lift to upper ceiling conduit
        {
          x: 1370,
          y: 380,
          baseX: 1370,
          baseY: 380,
          w: 120,
          h: 24,
          type: S.METAL,
          moving: true,
          axis: "y",
          range: 130,
          speed: 1.6,
          phase: 0.4,
          dx: 0,
          dy: 0,
        },

        // Upper metal ceiling conduit (Switch 3)
        { x: 1340, y: 120, w: 400, h: 32, type: S.METAL },

        // Exit platform
        { x: 1760, y: 520, w: 200, h: 200, type: S.METAL },

        // Trench floor
        { x: 556, y: 684, w: 424, h: 36, type: S.NORMAL },
        { x: 1270, y: 684, w: 490, h: 36, type: S.NORMAL },
      ],
      hazards: [
        { kind: "spikes", x: 566, y: 666, w: 404, h: 18 },
        { kind: "spikes", x: 1280, y: 666, w: 470, h: 18 },
        {
          kind: "electricZone",
          x: 340,
          y: 540,
          w: 190,
          h: 80,
          period: 3.0,
          activeDuration: 1.4,
          phase: 0,
          active: false,
        },
        {
          kind: "electricZone",
          x: 1015,
          y: 540,
          w: 44,
          h: 80,
          period: 2.8,
          activeDuration: 1.3,
          phase: 0.2,
          active: false,
        },
        {
          kind: "electricZone",
          x: 1190,
          y: 540,
          w: 44,
          h: 80,
          period: 2.8,
          activeDuration: 1.3,
          phase: 1.6,
          active: false,
        },
      ],
      collectibles: [
        { kind: "orb", x: 390, y: 174, r: 10, value: 100 },
        { kind: "orb", x: 785, y: 400, r: 10, value: 100 },
        { kind: "orb", x: 1550, y: 180, r: 10, value: 100 },
      ],
      targets: [
        { id: "switch_1", kind: "switch", x: 460, y: 190, r: 16, label: "Power Switch 1", active: false },
        { id: "switch_2", kind: "switch", x: 1125, y: 598, r: 16, label: "Power Switch 2", active: false },
        { id: "switch_3", kind: "switch", x: 1640, y: 170, r: 16, label: "Power Switch 3", active: false },
      ],
      objectives: [
        { id: "switches", type: "switch", label: "Activate 3 Power Switches", required: 3, current: 0 },
      ],
      doors: [],
      hints: [
        { x: 40, w: 340, text: "OBJECTIVE: Activate all 3 Power Switches. Watch the timed electric shock zones!" },
      ],
      decor: [
        { kind: "pipe", x: 40, y: 74, w: 1920, h: 16, horizontal: true },
        { kind: "conduit", x: 640, y: 40, w: 18, h: 644 },
        { kind: "conduit", x: 1480, y: 40, w: 18, h: 644 },
        { kind: "machinery", x: 90, y: 516, w: 96, h: 104 },
        { kind: "machinery", x: 1070, y: 516, w: 96, h: 104 },
      ],
    };
  }

  function buildLevel4() {
    const S = getSurfaceTypes();
    return {
      id: 4,
      code: "LVL-04",
      name: "Magnetic Maze",
      difficulty: "Very Hard",
      timeLimit: 180,
      width: 2400,
      height: 720,
      spawn: { x: 82, y: 588 },
      exitDoor: {
        id: "vault",
        x: 2290,
        y: 452,
        w: 46,
        h: 68,
        locked: true,
        isExit: true,
        requiresKeys: ["maze-key-a", "maze-key-b", "maze-key-c"],
      },
      checkpoints: [{ x: 1170, y: 472, w: 28, h: 48 }],
      platforms: [
        { x: 0, y: 0, w: 2400, h: 40, type: S.NORMAL },
        { x: 0, y: 40, w: 40, h: 680, type: S.NORMAL },
        { x: 2360, y: 40, w: 40, h: 680, type: S.NORMAL },
        { x: 40, y: 620, w: 320, h: 100, type: S.NORMAL },
        { x: 420, y: 548, w: 112, h: 24, type: S.METAL },
        { x: 584, y: 456, w: 110, h: 24, type: S.NORMAL },
        { x: 748, y: 340, w: 40, h: 280, type: S.METAL },
        { x: 748, y: 304, w: 432, h: 36, type: S.METAL },
        { x: 1144, y: 340, w: 36, h: 280, type: S.METAL },
        { x: 1180, y: 620, w: 200, h: 100, type: S.NORMAL },
        { x: 1380, y: 540, w: 112, h: 24, type: S.METAL, disappearing: true, disappearAfter: 1.8, reappearAfter: 2.4 },
        { x: 1540, y: 440, w: 112, h: 24, type: S.NORMAL },
        { x: 1700, y: 320, w: 40, h: 300, type: S.METAL },
        { x: 1700, y: 284, w: 324, h: 36, type: S.METAL },
        { x: 1988, y: 320, w: 36, h: 300, type: S.METAL },
        { x: 2024, y: 520, w: 336, h: 200, type: S.METAL },
        { x: 360, y: 684, w: 820, h: 36, type: S.NORMAL },
        { x: 1380, y: 684, w: 644, h: 36, type: S.NORMAL },
      ],
      hazards: [
        { kind: "spikes", x: 380, y: 666, w: 780, h: 18 },
        { kind: "spikes", x: 1400, y: 666, w: 600, h: 18 },
        { kind: "movingOrb", x: 638, y: 360, baseX: 638, baseY: 360, r: 15, axis: "y", range: 95, speed: 2.1, phase: 0.3 },
        { kind: "electricZone", x: 1215, y: 540, w: 120, h: 80, period: 3.2, activeDuration: 1.35, phase: 0.6, active: false },
        { kind: "movingOrb", x: 1830, y: 390, baseX: 1830, baseY: 390, r: 15, axis: "x", range: 115, speed: 1.8, phase: 1.2 },
        { kind: "rotatingObstacle", x: 1480, y: 378, length: 130, thickness: 12, rotationSpeed: 0.9, initialAngle: 0.2 },
      ],
      keys: [
        { id: "maze-key-a", x: 638, y: 408, r: 12, collected: false },
        { id: "maze-key-b", x: 1000, y: 356, r: 12, hidden: true, collected: false },
        { id: "maze-key-c", x: 1820, y: 336, r: 12, collected: false },
      ],
      doors: [
        { id: "maze-gate", x: 1200, y: 452, w: 42, h: 68, locked: true, requiresKeys: ["maze-key-a"] },
      ],
      collectibles: [
        { kind: "orb", x: 472, y: 510, r: 10, value: 100 },
        { kind: "orb", x: 1030, y: 268, r: 10, value: 100 },
        { kind: "orb", x: 1600, y: 404, r: 10, value: 100 },
      ],
      targets: [],
      objectives: [
        { id: "keys", type: "key", label: "Find all 3 vault keys", required: 3, current: 0 },
      ],
      hints: [
        { x: 40, w: 650, text: "MAZE: Follow the floor route, then climb the metal wall to reach the ceiling." },
        { x: 700, w: 620, text: "MAZE: Find the hidden keys along floor, ceiling, and wall routes. The vault stays locked." },
        { x: 1320, w: 1040, text: "MAZE: Platforms can vanish beneath you. Collect every key to open the final vault." },
      ],
      decor: [
        { kind: "pipe", x: 40, y: 76, w: 2320, h: 16, horizontal: true },
        { kind: "conduit", x: 700, y: 40, w: 18, h: 644 },
        { kind: "conduit", x: 1640, y: 40, w: 18, h: 644 },
        { kind: "machinery", x: 100, y: 516, w: 96, h: 104 },
        { kind: "machinery", x: 2110, y: 416, w: 96, h: 104 },
      ],
    };
  }

  function buildLevel5() {
    const S = getSurfaceTypes();
    return {
      id: 5,
      code: "LVL-05",
      name: "Ultimate Magnetic Mission",
      difficulty: "Expert",
      timeLimit: 180,
      width: 2600,
      height: 720,
      spawn: { x: 82, y: 588 },
      exitDoor: {
        id: "facility-exit",
        x: 2490,
        y: 452,
        w: 46,
        h: 68,
        locked: true,
        isExit: true,
        requiresTargets: ["switch-a", "switch-b", "switch-c", "reactor-core"],
      },
      checkpoints: [{ x: 1260, y: 572, w: 28, h: 48 }, { x: 2020, y: 472, w: 28, h: 48 }],
      platforms: [
        { x: 0, y: 0, w: 2600, h: 40, type: S.NORMAL },
        { x: 0, y: 40, w: 40, h: 680, type: S.NORMAL },
        { x: 2560, y: 40, w: 40, h: 680, type: S.NORMAL },
        { x: 40, y: 620, w: 300, h: 100, type: S.NORMAL },
        { x: 420, y: 540, w: 120, h: 24, type: S.METAL },
        { x: 600, y: 440, w: 120, h: 24, type: S.NORMAL },
        { x: 780, y: 320, w: 40, h: 300, type: S.METAL },
        { x: 780, y: 284, w: 480, h: 36, type: S.METAL },
        { x: 1224, y: 320, w: 36, h: 300, type: S.METAL },
        { x: 1260, y: 620, w: 280, h: 100, type: S.NORMAL },
        { x: 1540, y: 540, w: 120, h: 24, type: S.METAL, collapsing: true, collapseDelay: 1.2 },
        { x: 1720, y: 440, w: 120, h: 24, type: S.NORMAL },
        { x: 1900, y: 320, w: 40, h: 300, type: S.METAL },
        { x: 1900, y: 284, w: 320, h: 36, type: S.METAL },
        { x: 2184, y: 320, w: 36, h: 300, type: S.METAL },
        { x: 2220, y: 520, w: 340, h: 200, type: S.METAL },
        { x: 340, y: 684, w: 920, h: 36, type: S.NORMAL },
        { x: 1540, y: 684, w: 644, h: 36, type: S.NORMAL },
      ],
      hazards: [
        { kind: "spikes", x: 360, y: 666, w: 880, h: 18 },
        { kind: "spikes", x: 1560, y: 666, w: 600, h: 18 },
        { kind: "electricZone", x: 1280, y: 540, w: 190, h: 80, period: 2.8, activeDuration: 1.25, phase: 0.1, active: false },
        { kind: "electricZone", x: 2260, y: 480, w: 180, h: 40, period: 3.1, activeDuration: 1.35, phase: 1.4, active: false },
        { kind: "movingLaser", x: 980, y: 190, baseX: 980, baseY: 190, w: 250, h: 10, axis: "y", range: 70, speed: 1.8, phase: 0.2 },
        { kind: "movingLaser", x: 1980, y: 390, baseX: 1980, baseY: 390, w: 180, h: 10, axis: "x", range: 90, speed: 2.2, phase: 1.1 },
        { kind: "movingOrb", x: 1780, y: 370, baseX: 1780, baseY: 370, r: 16, axis: "y", range: 100, speed: 2, phase: 0.8 },
        { kind: "rotatingObstacle", x: 2320, y: 388, length: 110, thickness: 12, rotationSpeed: -1.1, initialAngle: 0.7 },
      ],
      targets: [
        { id: "switch-a", kind: "switch", x: 680, y: 390, r: 16, label: "Switch A", active: false },
        { id: "switch-b", kind: "switch", x: 1140, y: 336, r: 16, label: "Switch B", active: false },
        { id: "switch-c", kind: "switch", x: 2080, y: 336, r: 16, label: "Switch C", active: false },
        { id: "reactor-core", kind: "reactor", x: 2360, y: 476, r: 24, label: "Shut Down Reactor", active: false, requiresTargets: ["switch-a", "switch-b", "switch-c"] },
      ],
      objectives: [
        { id: "switches", type: "switch", label: "Activate the 3 power switches", required: 3, current: 0 },
        { id: "reactor", type: "reactor", label: "Deactivate the magnetic reactor", required: 1, current: 0 },
      ],
      doors: [],
      hints: [
        { x: 40, w: 680, text: "MISSION: Activate three switches, then shut down the reactor and reach the exit." },
        { x: 720, w: 620, text: "MAG-ROUTE: Transfer between floor and ceiling rails. Avoid the moving laser." },
        { x: 1340, w: 1220, text: "WARNING: Platforms collapse after contact. The reactor remains shielded until all switches are active." },
      ],
      decor: [
        { kind: "pipe", x: 40, y: 76, w: 2520, h: 16, horizontal: true },
        { kind: "conduit", x: 740, y: 40, w: 18, h: 644 },
        { kind: "conduit", x: 1860, y: 40, w: 18, h: 644 },
        { kind: "machinery", x: 100, y: 516, w: 96, h: 104 },
        { kind: "machinery", x: 2260, y: 416, w: 100, h: 104 },
      ],
    };
  }

  function createLevel(levelId) {
    let level;
    switch (Number(levelId)) {
      case 5:
        level = buildLevel5();
        break;
      case 4:
        level = buildLevel4();
        break;
      case 3:
        level = buildLevel3();
        break;
      case 2:
        level = buildLevel2();
        break;
      case 1:
      default:
        level = buildLevel1();
        break;
    }
    return MagnetBoots.HazardSystem.prepareLevel(
      MagnetBoots.prepareObjectives(level)
    );
  }

  MagnetBoots.LEVEL_METADATA = LEVEL_METADATA;
  MagnetBoots.createLevel = createLevel;
  MagnetBoots.buildLevel4 = buildLevel4;
  MagnetBoots.buildLevel5 = buildLevel5;
})(window);
