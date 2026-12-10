(function (global) {
  "use strict";

  const MagnetBoots = (global.MagnetBoots = global.MagnetBoots || {});
  const collision = () => MagnetBoots.Collision;

  class Hazard {
    constructor(spec) {
      Object.assign(this, spec);
      this.baseX = typeof spec.baseX === "number" ? spec.baseX : spec.x;
      this.baseY = typeof spec.baseY === "number" ? spec.baseY : spec.y;
    }

    update() {}

    getBounds() {
      return this;
    }

    collides(player) {
      return collision().aabbOverlap(player, this.getBounds());
    }

    render(ctx, time) {
      ctx.save();
      ctx.fillStyle = "#fb7185";
      ctx.fillRect(this.x, this.y, this.w, this.h);
      ctx.restore();
    }
  }

  class MovingOrb extends Hazard {
    update(time) {
      const offset = Math.sin(time * (this.speed || 2) + (this.phase || 0)) * (this.range || 100);
      this.x = this.axis === "x" ? this.baseX + offset : this.baseX;
      this.y = this.axis === "y" ? this.baseY + offset : this.baseY;
    }

    getBounds() {
      return { x: this.x - this.r, y: this.y - this.r, w: this.r * 2, h: this.r * 2 };
    }

    collides(player) {
      return collision().circleRectOverlap(this.x, this.y, this.r, player);
    }

    render(ctx) {
      ctx.save();
      ctx.fillStyle = "rgba(251, 113, 133, 0.25)";
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.r + 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f43f5e";
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fda4af";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
  }

  class MovingLaser extends Hazard {
    update(time) {
      const offset = Math.sin(time * (this.speed || 1.5) + (this.phase || 0)) * (this.range || 80);
      this.x = this.axis === "x" ? this.baseX + offset : this.baseX;
      this.y = this.axis === "y" ? this.baseY + offset : this.baseY;
    }

    render(ctx) {
      ctx.save();
      ctx.shadowColor = "#fb7185";
      ctx.shadowBlur = 12;
      ctx.fillStyle = "#fb7185";
      ctx.fillRect(this.x, this.y, this.w, this.h);
      ctx.fillStyle = "#fff1f2";
      ctx.fillRect(this.x, this.y + this.h * 0.4, this.w, Math.max(2, this.h * 0.2));
      ctx.restore();
    }
  }

  class ElectricShockZone extends Hazard {
    update(time) {
      const period = Math.max(0.1, this.period || 3);
      const cycle = ((time + (this.phase || 0)) % period + period) % period;
      this.active = cycle < (this.activeDuration || 1.4);
      this.warning = !this.active && cycle > period - 0.55;
    }

    collides(player) {
      return this.active && super.collides(player);
    }

    render(ctx, time) {
      ctx.save();
      if (this.active) {
        ctx.fillStyle = "rgba(56, 189, 248, 0.24)";
        ctx.fillRect(this.x, this.y, this.w, this.h);
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 2;
        ctx.strokeRect(this.x, this.y, this.w, this.h);
        ctx.strokeStyle = "#e0f2fe";
        ctx.beginPath();
        const midY = this.y + this.h * 0.5;
        ctx.moveTo(this.x, midY);
        for (let x = this.x + 16; x < this.x + this.w; x += 18) {
          ctx.lineTo(x, midY + Math.sin(time * 40 + x) * (this.h * 0.35));
        }
        ctx.lineTo(this.x + this.w, midY);
        ctx.stroke();
      } else {
        ctx.fillStyle = this.warning ? "rgba(250, 204, 21, 0.16)" : "rgba(148, 163, 184, 0.08)";
        ctx.fillRect(this.x, this.y, this.w, this.h);
        ctx.strokeStyle = this.warning ? "#facc15" : "rgba(148, 163, 184, 0.25)";
        ctx.setLineDash([5, 5]);
        ctx.strokeRect(this.x, this.y, this.w, this.h);
      }
      ctx.restore();
    }
  }

  class RotatingObstacle extends Hazard {
    update(time) {
      this.angle = (this.initialAngle || 0) + time * (this.rotationSpeed || 1);
    }

    getBounds() {
      const c = Math.abs(Math.cos(this.angle || 0));
      const s = Math.abs(Math.sin(this.angle || 0));
      const halfW = (c * this.length + s * this.thickness) * 0.5;
      const halfH = (s * this.length + c * this.thickness) * 0.5;
      return { x: this.x - halfW, y: this.y - halfH, w: halfW * 2, h: halfH * 2 };
    }

    collides(player) {
      const halfLength = this.length * 0.5;
      const dx = Math.cos(this.angle || 0) * halfLength;
      const dy = Math.sin(this.angle || 0) * halfLength;
      const halfThickness = this.thickness * 0.5;
      const expandedPlayer = {
        x: player.x - halfThickness,
        y: player.y - halfThickness,
        w: player.w + this.thickness,
        h: player.h + this.thickness,
      };
      return collision().lineRectOverlap(
        this.x - dx,
        this.y - dy,
        this.x + dx,
        this.y + dy,
        expandedPlayer
      );
    }

    render(ctx) {
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.angle || 0);
      ctx.fillStyle = "#f97316";
      ctx.fillRect(-this.length / 2, -this.thickness / 2, this.length, this.thickness);
      ctx.fillStyle = "#ffedd5";
      ctx.fillRect(-this.length / 2, -1, this.length, 2);
      ctx.restore();
    }
  }

  class SpikeHazard extends Hazard {
    render(ctx) {
      ctx.fillStyle = "#fb7185";
      const toothW = 14;
      for (let x = this.x; x < this.x + this.w - 4; x += toothW) {
        ctx.beginPath();
        ctx.moveTo(x, this.y + this.h);
        ctx.lineTo(x + toothW * 0.5, this.y);
        ctx.lineTo(x + toothW, this.y + this.h);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  class MovingPlatform {
    constructor(spec) {
      Object.assign(this, spec);
      this.baseX = typeof spec.baseX === "number" ? spec.baseX : spec.x;
      this.baseY = typeof spec.baseY === "number" ? spec.baseY : spec.y;
      this.dx = 0;
      this.dy = 0;
    }

    update(time) {
      const oldX = this.x;
      const oldY = this.y;
      const offset = Math.sin(time * (this.speed || 1.5) + (this.phase || 0)) * (this.range || 100);
      this.x = this.axis === "x" ? this.baseX + offset : this.baseX;
      this.y = this.axis === "y" ? this.baseY + offset : this.baseY;
      this.dx = this.x - oldX;
      this.dy = this.y - oldY;
    }
  }

  class TimedPlatform {
    constructor(spec) {
      Object.assign(this, spec);
      this.visible = true;
      this.solid = true;
      this.contactTime = 0;
      this.respawnTime = 0;
    }

    update(dt, player) {
      const isTouched = this.visible && player &&
        (player.attachedSurface === this || collision().aabbOverlap(player, this));
      if (isTouched) {
        this.contactTime += dt;
        if (this.contactTime >= this.triggerDelay) {
          this.visible = false;
          this.solid = false;
          this.respawnTime = this.reappearAfter;
        }
      } else if (this.visible) {
        this.contactTime = 0;
      }

      if (!this.visible) {
        this.respawnTime -= dt;
        if (this.respawnTime <= 0) {
          this.visible = true;
          this.solid = true;
          this.contactTime = 0;
        }
      }
    }
  }

  class DisappearingPlatform extends TimedPlatform {
    constructor(spec) {
      super(Object.assign({}, spec, {
        triggerDelay: spec.disappearAfter || 1.8,
        reappearAfter: spec.reappearAfter || 2.4,
      }));
    }
  }

  class CollapsingMetalPlatform extends TimedPlatform {
    constructor(spec) {
      super(Object.assign({}, spec, {
        triggerDelay: spec.collapseDelay || 1.2,
        reappearAfter: spec.reappearAfter || 3.2,
      }));
    }
  }

  function createHazard(spec) {
    switch (spec.kind) {
      case "movingOrb": return new MovingOrb(spec);
      case "movingLaser": return new MovingLaser(spec);
      case "electricZone": return new ElectricShockZone(spec);
      case "rotatingObstacle": return new RotatingObstacle(spec);
      case "spikes": return new SpikeHazard(spec);
      default: throw new Error(`Unknown hazard kind: ${spec.kind}`);
    }
  }

  function prepareLevel(level) {
    level.hazards = (level.hazards || []).map((spec) =>
      spec instanceof Hazard ? spec : createHazard(spec)
    );
    level.platforms = (level.platforms || []).map((spec) => {
      if (spec instanceof MovingPlatform || spec instanceof TimedPlatform) {
        return spec;
      }
      if (spec.disappearing) {
        return new DisappearingPlatform(spec);
      }
      if (spec.collapsing) {
        return new CollapsingMetalPlatform(spec);
      }
      if (spec.moving) {
        return new MovingPlatform(spec);
      }
      return spec;
    });
    return level;
  }

  function updateLevel(level, dt, time, player) {
    level.platforms.forEach((platform) => {
      if (platform instanceof MovingPlatform) {
        platform.update(time);
      } else if (platform instanceof TimedPlatform) {
        platform.update(dt, player);
      }
    });
    level.hazards.forEach((hazard) => hazard.update(time));
  }

  function collides(player, hazards) {
    return hazards.some((hazard) => hazard.collides(player));
  }

  function render(ctx, hazards, time) {
    hazards.forEach((hazard) => hazard.render(ctx, time));
  }

  MagnetBoots.HazardSystem = {
    Hazard,
    MovingOrb,
    MovingLaser,
    ElectricShockZone,
    RotatingObstacle,
    MovingPlatform,
    DisappearingPlatform,
    CollapsingMetalPlatform,
    createHazard,
    prepareLevel,
    updateLevel,
    collides,
    render,
  };
})(window);
