(function (global) {
  "use strict";

  const MagnetBoots = (global.MagnetBoots = global.MagnetBoots || {});

  class PhysicsWorld {
    constructor() {
      this.maxStepDist = 6; // Sub-stepping threshold prevents tunneling at high velocity
      this.debugEnabled = false;
    }

    toggleDebug() {
      this.debugEnabled = !this.debugEnabled;
      return this.debugEnabled;
    }

    getSolidColliders(worldData) {
      const solids = [];
      if (worldData.platforms) {
        for (let i = 0; i < worldData.platforms.length; i += 1) {
          const p = worldData.platforms[i];
          if (p.solid !== false) {
            solids.push(p);
          }
        }
      }
      if (worldData.doors) {
        for (let i = 0; i < worldData.doors.length; i += 1) {
          const d = worldData.doors[i];
          if (d && d.locked && !d.isExit) {
            solids.push({
              x: d.x,
              y: d.y,
              w: d.w,
              h: d.h,
              type: MagnetBoots.SURFACE_TYPES
                ? MagnetBoots.SURFACE_TYPES.NORMAL
                : "normal",
            });
          }
        }
      }
      return solids;
    }

    stepPlayer(dt, player, input, magnet, worldData) {
      if (!player || !player.alive) {
        return { solidPlatforms: [] };
      }

      const solids = this.getSolidColliders(worldData || {});
      const prevSurface = player.attachedSurface;
      const prevDir = player.gravityDir;
      const wasGrounded = player.grounded;

      player.applyBasicMovement(dt, input);

      // Carry player along moving platform delta if standing on one
      if (
        wasGrounded &&
        prevSurface &&
        (prevSurface.dx || prevSurface.dy)
      ) {
        player.x += prevSurface.dx || 0;
        player.y += prevSurface.dy || 0;
      }

      // Compute substeps to guarantee no tunneling through thin walls/platforms
      const maxMove = Math.max(
        Math.abs(player.vx * dt),
        Math.abs(player.vy * dt)
      );
      const substeps = Math.max(1, Math.ceil(maxMove / this.maxStepDist));
      const subDt = dt / substeps;

      for (let s = 0; s < substeps; s += 1) {
        this.resolveSubstep(subDt, player, solids, magnet);
      }

      if (magnet) {
        if (wasGrounded && !player.grounded && prevSurface) {
          magnet.tryOuterCornerWrap(player, prevSurface, prevDir, solids);
        }
        magnet.update(dt, player, solids);
      }

      return { solidPlatforms: solids };
    }

    resolveSubstep(dt, player, solids, magnet) {
      const dirs = MagnetBoots.GRAVITY_DIRS || {
        DOWN: "down",
        UP: "up",
        LEFT: "left",
        RIGHT: "right",
      };
      const metalType = MagnetBoots.SURFACE_TYPES
        ? MagnetBoots.SURFACE_TYPES.METAL
        : "metal";
      const overlap = MagnetBoots.Collision
        ? MagnetBoots.Collision.aabbOverlap
        : function (a, b) {
            return (
              a.x < b.x + b.w &&
              a.x + a.w > b.x &&
              a.y < b.y + b.h &&
              a.y + a.h > b.y
            );
          };

      const magnetOn = Boolean(
        magnet && magnet.active && player.jumpLockTimer <= 0
      );

      player.grounded = false;

      // X axis integration + resolution
      const preVx = player.vx;
      player.x += player.vx * dt;
      for (let i = 0; i < solids.length; i += 1) {
        const p = solids[i];
        if (!overlap(player, p)) {
          continue;
        }
        if (player.vx > 0) {
          player.x = p.x - player.w;
          if (player.gravityDir === dirs.RIGHT) {
            player.grounded = true;
            player.attachedSurface = p;
          } else if (
            magnetOn &&
            p.type === metalType &&
            (player.gravityDir === dirs.DOWN || player.gravityDir === dirs.UP)
          ) {
            const prevDir = player.gravityDir;
            player.gravityDir = dirs.RIGHT;
            player.grounded = true;
            player.magnetConnected = true;
            player.attachedSurface = p;
            player.vy =
              prevDir === dirs.UP
                ? Math.max(110, Math.abs(preVx) * 0.7)
                : -Math.max(110, Math.abs(preVx) * 0.7);
          }
        } else if (player.vx < 0) {
          player.x = p.x + p.w;
          if (player.gravityDir === dirs.LEFT) {
            player.grounded = true;
            player.attachedSurface = p;
          } else if (
            magnetOn &&
            p.type === metalType &&
            (player.gravityDir === dirs.DOWN || player.gravityDir === dirs.UP)
          ) {
            const prevDir = player.gravityDir;
            player.gravityDir = dirs.LEFT;
            player.grounded = true;
            player.magnetConnected = true;
            player.attachedSurface = p;
            player.vy =
              prevDir === dirs.UP
                ? Math.max(110, Math.abs(preVx) * 0.7)
                : -Math.max(110, Math.abs(preVx) * 0.7);
          }
        }
        player.vx = 0;
      }

      // Y axis integration + resolution
      const preVy = player.vy;
      player.y += player.vy * dt;
      for (let i = 0; i < solids.length; i += 1) {
        const p = solids[i];
        if (!overlap(player, p)) {
          continue;
        }
        if (player.vy >= 0) {
          player.y = p.y - player.h;
          if (player.gravityDir === dirs.DOWN) {
            player.grounded = true;
            player.attachedSurface = p;
          } else if (
            magnetOn &&
            p.type === metalType &&
            (player.gravityDir === dirs.LEFT || player.gravityDir === dirs.RIGHT)
          ) {
            const prevDir = player.gravityDir;
            player.gravityDir = dirs.DOWN;
            player.grounded = true;
            player.magnetConnected = true;
            player.attachedSurface = p;
            player.vx =
              prevDir === dirs.LEFT
                ? Math.max(110, Math.abs(preVy) * 0.7)
                : -Math.max(110, Math.abs(preVy) * 0.7);
          }
        } else if (player.vy < 0) {
          player.y = p.y + p.h;
          if (player.gravityDir === dirs.UP) {
            player.grounded = true;
            player.attachedSurface = p;
          } else if (
            magnetOn &&
            p.type === metalType &&
            (player.gravityDir === dirs.LEFT || player.gravityDir === dirs.RIGHT)
          ) {
            const prevDir = player.gravityDir;
            player.gravityDir = dirs.UP;
            player.grounded = true;
            player.magnetConnected = true;
            player.attachedSurface = p;
            player.vx =
              prevDir === dirs.LEFT
                ? Math.max(110, Math.abs(preVy) * 0.7)
                : -Math.max(110, Math.abs(preVy) * 0.7);
          }
        }
        player.vy = 0;
      }
    }

    renderDebugOverlay(ctx, player, worldData) {
      if (!this.debugEnabled || !player) {
        return;
      }

      ctx.save();
      const solids = this.getSolidColliders(worldData || {});
      for (let i = 0; i < solids.length; i += 1) {
        const p = solids[i];
        ctx.strokeStyle =
          p.type === "metal"
            ? "rgba(34, 211, 238, 0.75)"
            : "rgba(148, 163, 184, 0.65)";
        ctx.lineWidth = 1;
        ctx.strokeRect(p.x + 0.5, p.y + 0.5, p.w - 1, p.h - 1);
      }

      if (worldData && worldData.hazards) {
        ctx.strokeStyle = "rgba(251, 113, 133, 0.9)";
        for (let i = 0; i < worldData.hazards.length; i += 1) {
          const h = worldData.hazards[i];
          const b = typeof h.getBounds === "function" ? h.getBounds() : h;
          if (b) {
            ctx.strokeRect(b.x, b.y, b.w, b.h);
          }
        }
      }

      if (worldData && worldData.exitDoor) {
        const d = worldData.exitDoor;
        ctx.strokeStyle = "#4ade80";
        ctx.strokeRect(d.x, d.y, d.w, d.h);
      }

      // Player hitbox
      ctx.strokeStyle = player.magnetConnected ? "#22d3ee" : "#facc15";
      ctx.lineWidth = 2;
      ctx.strokeRect(player.x, player.y, player.w, player.h);

      // Velocity vector
      const cx = player.x + player.w * 0.5;
      const cy = player.y + player.h * 0.5;
      ctx.strokeStyle = "#f472b6";
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + player.vx * 0.12, cy + player.vy * 0.12);
      ctx.stroke();

      // Debug telemetry label
      ctx.fillStyle = "rgba(4, 7, 14, 0.85)";
      ctx.fillRect(player.x - 10, player.y - 38, 188, 30);
      ctx.fillStyle = "#fde047";
      ctx.font = "10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      ctx.fillText(
        `g:${player.gravityDir} grd:${player.grounded ? 1 : 0} mag:${player.magnetConnected ? 1 : 0}`,
        player.x - 6,
        player.y - 25
      );
      ctx.fillText(
        `pos:(${Math.round(player.x)},${Math.round(player.y)}) v:(${Math.round(player.vx)},${Math.round(player.vy)})`,
        player.x - 6,
        player.y - 13
      );
      ctx.restore();
    }
  }

  MagnetBoots.PhysicsWorld = PhysicsWorld;
})(window);
