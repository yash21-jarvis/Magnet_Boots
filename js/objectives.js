(function (global) {
  "use strict";

  const MagnetBoots = (global.MagnetBoots = global.MagnetBoots || {});

  function getRequiredKeyCount(level) {
    const keyObjective = (level.objectives || []).find((objective) =>
      objective.type === "key"
    );
    return keyObjective ? keyObjective.required : (level.keys || []).length;
  }

  class Collectible {
    constructor(spec) {
      Object.assign(this, spec);
      this.collected = false;
    }

    overlaps(player) {
      return MagnetBoots.Collision.circleRectOverlap(this.x, this.y, this.r || 10, player);
    }
  }

  class KeyCollectible extends Collectible {
    constructor(spec) {
      super(spec);
      this.revealed = !spec.hidden;
    }

    updateReveal(player) {
      if (this.revealed || !this.hidden) {
        return false;
      }
      const dx = player.x + player.w * 0.5 - this.x;
      const dy = player.y + player.h * 0.5 - this.y;
      if (dx * dx + dy * dy <= 60 * 60) {
        this.revealed = true;
        return true;
      }
      return false;
    }
  }

  class ObjectiveTracker {
    constructor() {
      this.level = null;
    }

    reset(level) {
      this.level = level;
      (level.collectibles || []).forEach((item) => {
        item.collected = false;
      });
      (level.keys || []).forEach((item) => {
        item.collected = false;
        item.revealed = !item.hidden;
      });
      (level.targets || []).forEach((target) => {
        target.active = false;
      });
      (level.objectives || []).forEach((objective) => {
        objective.current = 0;
      });
      (level.doors || []).forEach((door) => {
        door.locked = Boolean(
          door.requiresKeys || door.requiresKeysCount || door.requiresTargets
        );
      });
      if (level.exitDoor) {
        level.exitDoor.locked = Boolean(
          (level.keys && level.keys.length) ||
          (level.targets && level.targets.length) ||
          level.exitDoor.requiresKeys ||
          level.exitDoor.requiresTargets
        );
      }
      this.updateProgress();
    }

    update(level, player) {
      if (!level || !player) {
        return { collected: [], activated: [], revealed: [], changed: false };
      }
      const result = { collected: [], activated: [], revealed: [], changed: false };
      (level.keys || []).forEach((key) => {
        if (key.updateReveal && key.updateReveal(player)) {
          result.revealed.push(key);
          result.changed = true;
        }
        if (!key.collected && key.overlaps(player)) {
          key.collected = true;
          result.collected.push(key);
          result.changed = true;
        }
      });
      (level.collectibles || []).forEach((item) => {
        if (!item.collected && MagnetBoots.Collision.circleRectOverlap(item.x, item.y, item.r || 10, player)) {
          item.collected = true;
          result.collected.push(item);
          result.changed = true;
        }
      });
      (level.targets || []).forEach((target) => {
        const requirementsMet = !target.requiresTargets ||
          target.requiresTargets.every((requiredId) =>
            level.targets.some((candidate) => candidate.id === requiredId && candidate.active)
          );
        if (!target.active && requirementsMet &&
            MagnetBoots.Collision.circleRectOverlap(target.x, target.y, target.r + 4, player)) {
          target.active = true;
          result.activated.push(target);
          result.changed = true;
        }
      });
      this.unlockReadyDoors(level);
      this.updateProgress();
      result.complete = this.isComplete(level);
      result.summary = this.getProgress(level);
      return result;
    }

    unlockReadyDoors(level) {
      const collectedKeys = (level.keys || []).filter((key) => key.collected).map((key) => key.id);
      const activeTargets = (level.targets || []).filter((target) => target.active).map((target) => target.id);
      const targetsComplete = (level.targets || []).length > 0 &&
        level.targets.every((target) => target.active);
      const doors = (level.doors || []).concat(level.exitDoor ? [level.exitDoor] : []);
      doors.forEach((door) => {
        if (door.requiresKeys && !door.requiresKeys.every((id) => collectedKeys.indexOf(id) !== -1)) {
          return;
        }
        if (door.requiresKeysCount && collectedKeys.length < door.requiresKeysCount) {
          return;
        }
        if (door.requiresTargets && !door.requiresTargets.every((id) => activeTargets.indexOf(id) !== -1)) {
          return;
        }
        if (door.isExit && !door.requiresKeys && !door.requiresTargets &&
            (level.targets || []).length && !targetsComplete) {
          return;
        }
        if (door.requiresKeys || door.requiresKeysCount || door.requiresTargets || door.isExit) {
          door.locked = false;
        }
      });
    }

    isComplete(level) {
      if (level.keys && level.keys.length) {
        const found = level.keys.filter((key) => key.collected).length;
        return found >= getRequiredKeyCount(level);
      }
      if (level.targets && level.targets.length) {
        return level.targets.every((target) => target.active);
      }
      return true;
    }

    updateProgress() {
      const level = this.level;
      if (!level || !level.objectives) {
        return;
      }
      level.objectives.forEach((objective) => {
        if (objective.type === "key") {
          objective.current = Math.min(
            (level.keys || []).filter((key) => key.collected).length,
            objective.required
          );
        } else if (objective.type === "switch") {
          objective.current = (level.targets || []).filter((target) =>
            target.kind === "switch" && target.active
          ).length;
        } else if (objective.type === "reactor") {
          objective.current = (level.targets || []).some((target) =>
            target.kind === "reactor" && target.active
          ) ? 1 : 0;
        } else {
          objective.current = (level.targets || []).filter((target) => target.active).length;
        }
      });
    }

    getProgress(level) {
      if (level.keys && level.keys.length) {
        const found = level.keys.filter((key) => key.collected).length;
        return `${Math.min(found, getRequiredKeyCount(level))} / ${getRequiredKeyCount(level)} keys`;
      }
      if (level.id === 5 && level.targets) {
        const switches = level.targets.filter((target) => target.kind === "switch" && target.active).length;
        const reactor = level.targets.some((target) => target.kind === "reactor" && target.active) ? 1 : 0;
        return `SW ${switches}/3 · CORE ${reactor}/1`;
      }
      if (level.targets && level.targets.length) {
        return `${level.targets.filter((target) => target.active).length} / ${level.targets.length}`;
      }
      return level.exitDoor && !level.exitDoor.locked ? "0 / 1" : "0 / 1";
    }
  }

  function prepareLevel(level) {
    level.collectibles = (level.collectibles || []).map((item) =>
      item instanceof Collectible ? item : new Collectible(item)
    );
    level.keys = (level.keys || []).map((key) =>
      key instanceof KeyCollectible ? key : new KeyCollectible(key)
    );
    return level;
  }

  MagnetBoots.Collectible = Collectible;
  MagnetBoots.KeyCollectible = KeyCollectible;
  MagnetBoots.ObjectiveTracker = ObjectiveTracker;
  MagnetBoots.prepareObjectives = prepareLevel;
})(window);
