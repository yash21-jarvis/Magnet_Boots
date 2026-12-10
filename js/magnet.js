(function (global) {
  "use strict";

  const MagnetBoots = (global.MagnetBoots = global.MagnetBoots || {});

  class MagnetSystem {
    constructor() {
      this.active = false;
      this.attachRange = 20;
      this.pullStrength = 980;
      this.sparks = [];
      this.sparkTimer = 0;
    }

    reset(player) {
      this.active = false;
      this.sparks = [];
      this.sparkTimer = 0;
      if (player) {
        player.magnetActive = false;
        player.magnetConnected = false;
        player.attachedSurface = null;
        player.gravityDir = MagnetBoots.GRAVITY_DIRS
          ? MagnetBoots.GRAVITY_DIRS.DOWN
          : "down";
      }
    }

    toggle(player) {
      this.active = !this.active;
      if (player) {
        player.magnetActive = this.active;
        if (!this.active) {
          player.magnetConnected = false;
          player.attachedSurface = null;
          player.gravityDir = MagnetBoots.GRAVITY_DIRS
            ? MagnetBoots.GRAVITY_DIRS.DOWN
            : "down";
        } else {
          this.spawnBurst(player, 10);
        }
      }
      return this.active;
    }

    setActive(player, enabled) {
      if (this.active !== Boolean(enabled)) {
        return this.toggle(player);
      }
      return this.active;
    }

    getBootAnchor(player) {
      const cx = player.x + player.w * 0.5;
      const cy = player.y + player.h * 0.5;
      const dirs = MagnetBoots.GRAVITY_DIRS || {
        DOWN: "down",
        UP: "up",
        LEFT: "left",
        RIGHT: "right",
      };
      switch (player.gravityDir) {
        case dirs.UP:
          return { x: cx, y: player.y + 2 };
        case dirs.LEFT:
          return { x: player.x + 2, y: cy };
        case dirs.RIGHT:
          return { x: player.x + player.w - 2, y: cy };
        case dirs.DOWN:
        default:
          return { x: cx, y: player.y + player.h - 2 };
      }
    }

    spawnBurst(player, count) {
      const anchor = this.getBootAnchor(player);
      for (let i = 0; i < count; i += 1) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const speed = 45 + Math.random() * 85;
        this.sparks.push({
          x: anchor.x + (Math.random() - 0.5) * 14,
          y: anchor.y + (Math.random() - 0.5) * 10,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.22 + Math.random() * 0.22,
          maxLife: 0.44,
          size: 1.5 + Math.random() * 1.8,
        });
      }
    }

    isNearMetal(player, platforms) {
      const metalType = MagnetBoots.SURFACE_TYPES
        ? MagnetBoots.SURFACE_TYPES.METAL
        : "metal";
      const r = this.attachRange;
      for (let i = 0; i < platforms.length; i += 1) {
        const p = platforms[i];
        if (p.type !== metalType) {
          continue;
        }
        const dx =
          player.x + player.w < p.x
            ? p.x - (player.x + player.w)
            : player.x > p.x + p.w
            ? player.x - (p.x + p.w)
            : 0;
        const dy =
          player.y + player.h < p.y
            ? p.y - (player.y + player.h)
            : player.y > p.y + p.h
            ? player.y - (p.y + p.h)
            : 0;
        if (Math.hypot(dx, dy) <= r) {
          return p;
        }
      }
      return null;
    }

    update(dt, player, platforms) {
      if (player) {
        player.magnetActive = this.active;
        if (!this.active) {
          player.magnetConnected = false;
          player.attachedSurface = null;
        } else if (platforms) {
          const nearby = this.isNearMetal(player, platforms);
          player.magnetConnected = Boolean(nearby);
          if (nearby) {
            player.attachedSurface = nearby;
          }
        }
      }

      if (this.active && player && player.alive) {
        this.sparkTimer += dt;
        const interval = player.magnetConnected ? 0.045 : 0.1;
        if (this.sparkTimer >= interval) {
          this.sparkTimer = 0;
          this.spawnBurst(player, player.magnetConnected ? 2 : 1);
        }
      }

      for (let i = this.sparks.length - 1; i >= 0; i -= 1) {
        const s = this.sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= dt;
        if (s.life <= 0) {
          this.sparks.splice(i, 1);
        }
      }
    }

    renderEffects(ctx, player) {
      if (this.active && player && player.alive) {
        const anchor = this.getBootAnchor(player);
        const pulse = 0.5 + 0.5 * Math.sin(performance.now ? performance.now() * 0.012 : 0);
        const radius = (player.magnetConnected ? 22 : 16) + pulse * 4;

        ctx.save();
        ctx.strokeStyle = player.magnetConnected
          ? "rgba(34, 211, 238, 0.85)"
          : "rgba(56, 189, 248, 0.45)";
        ctx.lineWidth = player.magnetConnected ? 2 : 1.3;
        ctx.beginPath();
        ctx.arc(anchor.x, anchor.y, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (let i = 0; i < this.sparks.length; i += 1) {
        const s = this.sparks[i];
        const alpha = Math.max(0, s.life / s.maxLife);
        ctx.fillStyle = `rgba(103, 232, 249, ${alpha.toFixed(2)})`;
        ctx.fillRect(s.x - s.size * 0.5, s.y - s.size * 0.5, s.size, s.size);
      }
    }
  }

  MagnetBoots.MagnetSystem = MagnetSystem;
})(window);
