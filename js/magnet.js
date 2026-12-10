(function (global) {
  "use strict";

  const MagnetBoots = (global.MagnetBoots = global.MagnetBoots || {});
  const FACE_SWITCH_HYSTERESIS = 8;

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

    getGravityVector(gravityDir) {
      const dirs = MagnetBoots.GRAVITY_DIRS || {
        DOWN: "down",
        UP: "up",
        LEFT: "left",
        RIGHT: "right",
      };
      switch (gravityDir) {
        case dirs.UP:
          return { gx: 0, gy: -1 };
        case dirs.LEFT:
          return { gx: -1, gy: 0 };
        case dirs.RIGHT:
          return { gx: 1, gy: 0 };
        case dirs.DOWN:
        default:
          return { gx: 0, gy: 1 };
      }
    }

    detectMetalSurfaces(player, platforms, probeDist) {
      const metalType = MagnetBoots.SURFACE_TYPES
        ? MagnetBoots.SURFACE_TYPES.METAL
        : "metal";
      const dirs = MagnetBoots.GRAVITY_DIRS || {
        DOWN: "down",
        UP: "up",
        LEFT: "left",
        RIGHT: "right",
      };
      const pad = typeof probeDist === "number" ? probeDist : 4;
      const minOverlap = 5;
      const hits = [];

      for (let i = 0; i < platforms.length; i += 1) {
        const p = platforms[i];
        if (p.type !== metalType) {
          continue;
        }
        const overlapX =
          Math.min(player.x + player.w, p.x + p.w) - Math.max(player.x, p.x);
        const overlapY =
          Math.min(player.y + player.h, p.y + p.h) - Math.max(player.y, p.y);

        if (
          overlapX >= minOverlap &&
          Math.abs(player.y + player.h - p.y) <= pad
        ) {
          hits.push({
            platform: p,
            gravityDir: dirs.DOWN,
            dist: Math.abs(player.y + player.h - p.y),
            snapX: player.x,
            snapY: p.y - player.h,
          });
        }
        if (
          overlapX >= minOverlap &&
          Math.abs(player.y - (p.y + p.h)) <= pad
        ) {
          hits.push({
            platform: p,
            gravityDir: dirs.UP,
            dist: Math.abs(player.y - (p.y + p.h)),
            snapX: player.x,
            snapY: p.y + p.h,
          });
        }
        if (
          overlapY >= minOverlap &&
          Math.abs(player.x - (p.x + p.w)) <= pad
        ) {
          hits.push({
            platform: p,
            gravityDir: dirs.LEFT,
            dist: Math.abs(player.x - (p.x + p.w)),
            snapX: p.x + p.w,
            snapY: player.y,
          });
        }
        if (
          overlapY >= minOverlap &&
          Math.abs(player.x + player.w - p.x) <= pad
        ) {
          hits.push({
            platform: p,
            gravityDir: dirs.RIGHT,
            dist: Math.abs(player.x + player.w - p.x),
            snapX: p.x - player.w,
            snapY: player.y,
          });
        }
      }

      hits.sort((a, b) => a.dist - b.dist);
      return hits;
    }

    findNearestMetalFace(player, platforms) {
      const metalType = MagnetBoots.SURFACE_TYPES
        ? MagnetBoots.SURFACE_TYPES.METAL
        : "metal";
      const dirs = MagnetBoots.GRAVITY_DIRS || {
        DOWN: "down",
        UP: "up",
        LEFT: "left",
        RIGHT: "right",
      };
      const r = this.attachRange;
      let best = null;
      let bestDist = Infinity;

      const pcx = player.x + player.w * 0.5;
      const pcy = player.y + player.h * 0.5;

      for (let i = 0; i < platforms.length; i += 1) {
        const p = platforms[i];
        if (p.type !== metalType) {
          continue;
        }
        const cx = Math.max(p.x, Math.min(pcx, p.x + p.w));
        const cy = Math.max(p.y, Math.min(pcy, p.y + p.h));
        const edgeDx =
          player.x + player.w < p.x
            ? p.x - (player.x + player.w)
            : player.x > p.x + p.w
            ? player.x - (p.x + p.w)
            : 0;
        const edgeDy =
          player.y + player.h < p.y
            ? p.y - (player.y + player.h)
            : player.y > p.y + p.h
            ? player.y - (p.y + p.h)
            : 0;
        const dist = Math.hypot(edgeDx, edgeDy);
        if (dist <= r && dist < bestDist) {
          const dx = cx - pcx;
          const dy = cy - pcy;
          let gravityDir = dirs.DOWN;
          const horizontalGap = Math.abs(dx);
          const verticalGap = Math.abs(dy);
          const currentlyVertical =
            player.gravityDir === dirs.DOWN || player.gravityDir === dirs.UP;
          if (currentlyVertical && horizontalGap <= verticalGap + FACE_SWITCH_HYSTERESIS) {
            gravityDir = dy < 0 ? dirs.UP : dy > 0 ? dirs.DOWN : player.gravityDir;
          } else if (
            !currentlyVertical &&
            verticalGap <= horizontalGap + FACE_SWITCH_HYSTERESIS
          ) {
            gravityDir = dx < 0 ? dirs.LEFT : dx > 0 ? dirs.RIGHT : player.gravityDir;
          } else if (horizontalGap > verticalGap) {
            gravityDir = dx < 0 ? dirs.LEFT : dirs.RIGHT;
          } else {
            gravityDir = dy < 0 ? dirs.UP : dirs.DOWN;
          }
          bestDist = dist;
          best = { platform: p, gravityDir, dx, dy, dist };
        }
      }
      return best;
    }

    attachToHit(player, hit) {
      const dirs = MagnetBoots.GRAVITY_DIRS || {
        DOWN: "down",
        UP: "up",
        LEFT: "left",
        RIGHT: "right",
      };
      player.x = hit.snapX;
      player.y = hit.snapY;
      player.gravityDir = hit.gravityDir;
      player.grounded = true;
      player.magnetConnected = true;
      player.attachedSurface = hit.platform;

      if (hit.gravityDir === dirs.DOWN || hit.gravityDir === dirs.UP) {
        player.vy = 0;
      } else {
        player.vx = 0;
      }
    }

    isPositionFree(x, y, w, h, platforms) {
      for (let i = 0; i < platforms.length; i += 1) {
        const p = platforms[i];
        if (x < p.x + p.w && x + w > p.x && y < p.y + p.h && y + h > p.y) {
          return false;
        }
      }
      return true;
    }

    tryOuterCornerWrap(player, prevSurface, prevDir, platforms) {
      if (!this.active || !prevSurface || player.jumpLockTimer > 0) {
        return false;
      }
      const metalType = MagnetBoots.SURFACE_TYPES
        ? MagnetBoots.SURFACE_TYPES.METAL
        : "metal";
      if (prevSurface.type !== metalType) {
        return false;
      }
      const dirs = MagnetBoots.GRAVITY_DIRS || {
        DOWN: "down",
        UP: "up",
        LEFT: "left",
        RIGHT: "right",
      };

      let candidate = null;
      const margin = 10;

      if (prevDir === dirs.DOWN && prevSurface.h >= 12) {
        if (
          player.x >= prevSurface.x + prevSurface.w - 4 &&
          player.x <= prevSurface.x + prevSurface.w + margin
        ) {
          candidate = {
            x: prevSurface.x + prevSurface.w,
            y: Math.min(prevSurface.y + 4, prevSurface.y + prevSurface.h - player.h),
            gravityDir: dirs.LEFT,
            vx: 0,
            vy: Math.max(90, Math.abs(player.vx)),
          };
        } else if (
          player.x + player.w <= prevSurface.x + 4 &&
          player.x + player.w >= prevSurface.x - margin
        ) {
          candidate = {
            x: prevSurface.x - player.w,
            y: Math.min(prevSurface.y + 4, prevSurface.y + prevSurface.h - player.h),
            gravityDir: dirs.RIGHT,
            vx: 0,
            vy: Math.max(90, Math.abs(player.vx)),
          };
        }
      } else if (prevDir === dirs.UP && prevSurface.h >= 12) {
        if (
          player.x >= prevSurface.x + prevSurface.w - 4 &&
          player.x <= prevSurface.x + prevSurface.w + margin
        ) {
          candidate = {
            x: prevSurface.x + prevSurface.w,
            y: Math.max(prevSurface.y, prevSurface.y + prevSurface.h - player.h - 4),
            gravityDir: dirs.LEFT,
            vx: 0,
            vy: -Math.max(90, Math.abs(player.vx)),
          };
        } else if (
          player.x + player.w <= prevSurface.x + 4 &&
          player.x + player.w >= prevSurface.x - margin
        ) {
          candidate = {
            x: prevSurface.x - player.w,
            y: Math.max(prevSurface.y, prevSurface.y + prevSurface.h - player.h - 4),
            gravityDir: dirs.RIGHT,
            vx: 0,
            vy: -Math.max(90, Math.abs(player.vx)),
          };
        }
      } else if (prevDir === dirs.RIGHT && prevSurface.w >= 12) {
        if (
          player.y + player.h <= prevSurface.y + 4 &&
          player.y + player.h >= prevSurface.y - margin
        ) {
          candidate = {
            x: Math.min(prevSurface.x + 4, prevSurface.x + prevSurface.w - player.w),
            y: prevSurface.y - player.h,
            gravityDir: dirs.DOWN,
            vx: Math.max(90, Math.abs(player.vy)),
            vy: 0,
          };
        } else if (
          player.y >= prevSurface.y + prevSurface.h - 4 &&
          player.y <= prevSurface.y + prevSurface.h + margin
        ) {
          candidate = {
            x: Math.min(prevSurface.x + 4, prevSurface.x + prevSurface.w - player.w),
            y: prevSurface.y + prevSurface.h,
            gravityDir: dirs.UP,
            vx: Math.max(90, Math.abs(player.vy)),
            vy: 0,
          };
        }
      } else if (prevDir === dirs.LEFT && prevSurface.w >= 12) {
        if (
          player.y + player.h <= prevSurface.y + 4 &&
          player.y + player.h >= prevSurface.y - margin
        ) {
          candidate = {
            x: Math.max(prevSurface.x, prevSurface.x + prevSurface.w - player.w - 4),
            y: prevSurface.y - player.h,
            gravityDir: dirs.DOWN,
            vx: -Math.max(90, Math.abs(player.vy)),
            vy: 0,
          };
        } else if (
          player.y >= prevSurface.y + prevSurface.h - 4 &&
          player.y <= prevSurface.y + prevSurface.h + margin
        ) {
          candidate = {
            x: Math.max(prevSurface.x, prevSurface.x + prevSurface.w - player.w - 4),
            y: prevSurface.y + prevSurface.h,
            gravityDir: dirs.UP,
            vx: -Math.max(90, Math.abs(player.vy)),
            vy: 0,
          };
        }
      }

      if (
        candidate &&
        this.isPositionFree(
          candidate.x,
          candidate.y,
          player.w,
          player.h,
          platforms
        )
      ) {
        player.x = candidate.x;
        player.y = candidate.y;
        player.gravityDir = candidate.gravityDir;
        player.vx = candidate.vx;
        player.vy = candidate.vy;
        player.grounded = true;
        player.magnetConnected = true;
        player.attachedSurface = prevSurface;
        return true;
      }
      return false;
    }

    update(dt, player, platforms) {
      const dirs = MagnetBoots.GRAVITY_DIRS || {
        DOWN: "down",
        UP: "up",
        LEFT: "left",
        RIGHT: "right",
      };
      if (player) {
        player.magnetActive = this.active;
        if (!this.active) {
          player.magnetConnected = false;
          player.attachedSurface = null;
          player.gravityDir = dirs.DOWN;
        } else if (platforms) {
          const contacts = this.detectMetalSurfaces(player, platforms, 4);
          if (contacts.length > 0 && player.jumpLockTimer <= 0) {
            const sameDir = contacts.find(
              (c) => c.gravityDir === player.gravityDir
            );
            this.attachToHit(player, sameDir || contacts[0]);
          } else {
            player.magnetConnected = false;
            player.attachedSurface = null;
            if (player.jumpLockTimer <= 0) {
              const nearby = this.findNearestMetalFace(player, platforms);
              if (nearby && nearby.dist > 0.5) {
                const len = Math.max(1, Math.hypot(nearby.dx, nearby.dy));
                player.vx += (nearby.dx / len) * this.pullStrength * dt;
                player.vy += (nearby.dy / len) * this.pullStrength * dt;
                player.magnetConnected = true;
                player.attachedSurface = nearby.platform;
                player.gravityDir = nearby.gravityDir;
              } else {
                player.gravityDir = dirs.DOWN;
              }
            }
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
