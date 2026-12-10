(function (global) {
  "use strict";

  const MagnetBoots = (global.MagnetBoots = global.MagnetBoots || {});

  const PLAYER_ANIM_STATES = Object.freeze({
    IDLE: "idle",
    WALK: "walk",
    JUMP: "jump",
    CLIMB: "climb",
    CEILING_WALK: "ceiling-walk",
    FALL: "fall",
    DEATH: "death",
  });

  const GRAVITY_DIRS = Object.freeze({
    DOWN: "down",
    UP: "up",
    LEFT: "left",
    RIGHT: "right",
  });

  const MOVEMENT_CONFIG = Object.freeze({
    MAX_SPEED: 275,
    GROUND_ACCEL: 2100,
    AIR_ACCEL: 1350,
    GROUND_FRICTION: 1950,
    AIR_FRICTION: 380,
    GRAVITY: 1320,
    MAX_FALL_SPEED: 760,
    JUMP_SPEED: 530,
    COYOTE_TIME: 0.09,
    JUMP_BUFFER_TIME: 0.1,
  });

  class Player {
    constructor(x, y) {
      this.spawnX = x || 100;
      this.spawnY = y || 560;
      this.x = this.spawnX;
      this.y = this.spawnY;
      this.w = 32;
      this.h = 32;

      this.vx = 0;
      this.vy = 0;
      this.facing = 1; // 1 = right (or up on walls), -1 = left (or down on walls)
      this.gravityDir = GRAVITY_DIRS.DOWN;

      this.grounded = false;
      this.attachedSurface = null;
      this.magnetActive = false;
      this.magnetConnected = false;

      this.animState = PLAYER_ANIM_STATES.IDLE;
      this.animTime = 0;
      this.visualAngle = 0;
      this.targetAngle = 0;
      this.deathTimer = 0;
      this.alive = true;
      this.invulnTimer = 0;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.jumpLockTimer = 0;
    }

    reset(x, y) {
      this.x = typeof x === "number" ? x : this.spawnX;
      this.y = typeof y === "number" ? y : this.spawnY;
      this.vx = 0;
      this.vy = 0;
      this.facing = 1;
      this.gravityDir = GRAVITY_DIRS.DOWN;
      this.grounded = false;
      this.attachedSurface = null;
      this.magnetConnected = false;
      this.animState = PLAYER_ANIM_STATES.IDLE;
      this.animTime = 0;
      this.visualAngle = 0;
      this.targetAngle = 0;
      this.deathTimer = 0;
      this.alive = true;
      this.invulnTimer = 0;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.jumpLockTimer = 0;
    }

    /**
     * Intuitive control mapping across all 4 gravity orientations:
     * - Floor (down) & Ceiling (up): A / ArrowLeft moves screen-left, D / ArrowRight moves screen-right.
     *   (Screen-relative horizontal controls stay consistent even when upside down.)
     * - Walls (left / right): W / ArrowUp climbs up, S / ArrowDown climbs down.
     * - Jump (Space): always launches perpendicular away from the currently attached surface.
     */
    applyBasicMovement(dt, input) {
      if (!this.alive) {
        return;
      }
      if (this.jumpLockTimer > 0) {
        this.jumpLockTimer = Math.max(0, this.jumpLockTimer - dt);
      }

      const isWall =
        this.gravityDir === GRAVITY_DIRS.LEFT ||
        this.gravityDir === GRAVITY_DIRS.RIGHT;
      let moveDir = isWall
        ? (input.up ? 1 : 0) - (input.down ? 1 : 0)
        : (input.right ? 1 : 0) - (input.left ? 1 : 0);

      // Smooth corner-assist: if player just transitioned onto a wall while holding A/D,
      // allow pressing into the wall to continue climbing upward until vertical keys are used.
      if (isWall && moveDir === 0 && this.grounded && this.magnetConnected) {
        if (this.gravityDir === GRAVITY_DIRS.RIGHT && input.right) {
          moveDir = 1;
        } else if (this.gravityDir === GRAVITY_DIRS.LEFT && input.left) {
          moveDir = 1;
        }
      }

      const accel = this.grounded
        ? MOVEMENT_CONFIG.GROUND_ACCEL
        : MOVEMENT_CONFIG.AIR_ACCEL;
      const friction = this.grounded
        ? MOVEMENT_CONFIG.GROUND_FRICTION
        : MOVEMENT_CONFIG.AIR_FRICTION;

      // Tangent velocity axis: vx on floor/ceiling, vy on left/right walls (up is -vy)
      let tVel = isWall ? -this.vy : this.vx;
      if (moveDir !== 0) {
        this.facing = moveDir;
        tVel += moveDir * accel * dt;
        if (Math.abs(tVel) > MOVEMENT_CONFIG.MAX_SPEED) {
          tVel = moveDir * MOVEMENT_CONFIG.MAX_SPEED;
        }
      } else if (Math.abs(tVel) > 0) {
        const drop = friction * dt;
        tVel = Math.abs(tVel) <= drop ? 0 : tVel - Math.sign(tVel) * drop;
      }
      if (isWall) {
        this.vy = -tVel;
      } else {
        this.vx = tVel;
      }

      if (this.grounded) {
        this.coyoteTimer = MOVEMENT_CONFIG.COYOTE_TIME;
      } else {
        this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      }

      const wantsJump =
        input.jumpJustPressed ||
        (input.upJustPressed && this.gravityDir === GRAVITY_DIRS.DOWN);
      if (wantsJump) {
        this.jumpBufferTimer = MOVEMENT_CONFIG.JUMP_BUFFER_TIME;
      } else {
        this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
      }

      if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
        this.jumpOffSurface();
      }

      // Apply gravity along current gravityDir
      const grav = MOVEMENT_CONFIG.GRAVITY * dt;
      switch (this.gravityDir) {
        case GRAVITY_DIRS.UP:
          this.vy = Math.max(-MOVEMENT_CONFIG.MAX_FALL_SPEED, this.vy - grav);
          break;
        case GRAVITY_DIRS.LEFT:
          this.vx = Math.max(-MOVEMENT_CONFIG.MAX_FALL_SPEED, this.vx - grav);
          break;
        case GRAVITY_DIRS.RIGHT:
          this.vx = Math.min(MOVEMENT_CONFIG.MAX_FALL_SPEED, this.vx + grav);
          break;
        case GRAVITY_DIRS.DOWN:
        default:
          this.vy = Math.min(MOVEMENT_CONFIG.MAX_FALL_SPEED, this.vy + grav);
          break;
      }
    }

    jumpOffSurface() {
      const spd = MOVEMENT_CONFIG.JUMP_SPEED;
      switch (this.gravityDir) {
        case GRAVITY_DIRS.UP:
          this.vy = spd;
          break;
        case GRAVITY_DIRS.LEFT:
          this.vx = spd;
          break;
        case GRAVITY_DIRS.RIGHT:
          this.vx = -spd;
          break;
        case GRAVITY_DIRS.DOWN:
        default:
          this.vy = -spd;
          break;
      }
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.jumpLockTimer = 0.14;
      this.magnetConnected = false;
      this.attachedSurface = null;
    }

    getCenter() {
      return {
        x: this.x + this.w * 0.5,
        y: this.y + this.h * 0.5,
      };
    }

    getTargetAngleForGravity() {
      switch (this.gravityDir) {
        case GRAVITY_DIRS.LEFT:
          return Math.PI * 0.5;
        case GRAVITY_DIRS.UP:
          return Math.PI;
        case GRAVITY_DIRS.RIGHT:
          return -Math.PI * 0.5;
        case GRAVITY_DIRS.DOWN:
        default:
          return 0;
      }
    }

    setAnimState(nextState) {
      if (this.animState !== nextState) {
        this.animState = nextState;
        if (nextState === PLAYER_ANIM_STATES.DEATH) {
          this.deathTimer = 0;
        }
      }
    }

    updateAnimation(dt) {
      this.animTime += dt;
      if (this.invulnTimer > 0) {
        this.invulnTimer = Math.max(0, this.invulnTimer - dt);
      }

      if (!this.alive) {
        this.animState = PLAYER_ANIM_STATES.DEATH;
        this.deathTimer += dt;
        return;
      }

      this.targetAngle = this.getTargetAngleForGravity();
      // Shortest-angle interpolation for smooth floor->wall->ceiling rotation
      let diff = this.targetAngle - this.visualAngle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.visualAngle += diff * Math.min(1, dt * 16);

      if (this.grounded) {
        const tangentSpeed =
          this.gravityDir === GRAVITY_DIRS.LEFT ||
          this.gravityDir === GRAVITY_DIRS.RIGHT
            ? Math.abs(this.vy)
            : Math.abs(this.vx);

        if (
          this.gravityDir === GRAVITY_DIRS.LEFT ||
          this.gravityDir === GRAVITY_DIRS.RIGHT
        ) {
          this.animState =
            tangentSpeed > 14
              ? PLAYER_ANIM_STATES.CLIMB
              : PLAYER_ANIM_STATES.IDLE;
        } else if (this.gravityDir === GRAVITY_DIRS.UP) {
          this.animState =
            tangentSpeed > 14
              ? PLAYER_ANIM_STATES.CEILING_WALK
              : PLAYER_ANIM_STATES.IDLE;
        } else {
          this.animState =
            tangentSpeed > 14
              ? PLAYER_ANIM_STATES.WALK
              : PLAYER_ANIM_STATES.IDLE;
        }
      } else {
        // Check movement along current gravity axis
        const normalVel = this.getNormalVelocity();
        if (normalVel < -15) {
          this.animState = PLAYER_ANIM_STATES.JUMP;
        } else {
          this.animState = PLAYER_ANIM_STATES.FALL;
        }
      }
    }

    getNormalVelocity() {
      switch (this.gravityDir) {
        case GRAVITY_DIRS.UP:
          return -this.vy;
        case GRAVITY_DIRS.LEFT:
          return -this.vx;
        case GRAVITY_DIRS.RIGHT:
          return this.vx;
        case GRAVITY_DIRS.DOWN:
        default:
          return this.vy;
      }
    }

    render(ctx) {
      // Flicker during post-damage invulnerability
      if (
        this.alive &&
        this.invulnTimer > 0 &&
        Math.floor(this.invulnTimer * 18) % 2 === 0
      ) {
        return;
      }

      const center = this.getCenter();
      ctx.save();
      ctx.translate(center.x, center.y);
      ctx.rotate(this.visualAngle);

      // Flip horizontally so visor aligns with movement direction on floor, wall, and ceiling
      let flipX = this.facing;
      if (this.gravityDir === GRAVITY_DIRS.UP) {
        flipX = -this.facing;
      } else if (this.gravityDir === GRAVITY_DIRS.LEFT) {
        flipX = -this.facing;
      }
      ctx.scale(flipX, 1);

      if (this.animState === PLAYER_ANIM_STATES.DEATH) {
        this.drawDeathSprite(ctx);
      } else {
        this.drawCharacterSprite(ctx);
      }

      ctx.restore();
    }

    drawCharacterSprite(ctx) {
      const t = this.animTime;
      const bootsLit = this.magnetActive;
      const bootGlow = this.magnetConnected ? "#22d3ee" : "#38bdf8";

      let bobY = 0;
      let stride = 0;
      let armSwing = 0;
      let lean = 0;

      switch (this.animState) {
        case PLAYER_ANIM_STATES.WALK:
          stride = Math.sin(t * 14) * 6;
          armSwing = -Math.sin(t * 14) * 5;
          bobY = Math.abs(Math.cos(t * 14)) * -1.8;
          lean = 0.08;
          break;
        case PLAYER_ANIM_STATES.CEILING_WALK:
          stride = Math.sin(t * 13) * 5.5;
          armSwing = -Math.sin(t * 13) * 4.5;
          bobY = Math.abs(Math.cos(t * 13)) * -1.4;
          lean = 0.06;
          break;
        case PLAYER_ANIM_STATES.CLIMB:
          stride = Math.sin(t * 12) * 5;
          armSwing = Math.sin(t * 12 + Math.PI) * 5.5;
          bobY = Math.sin(t * 24) * 1;
          lean = -0.05;
          break;
        case PLAYER_ANIM_STATES.JUMP:
          stride = 3.5;
          armSwing = -6;
          bobY = -1.5;
          lean = 0.05;
          break;
        case PLAYER_ANIM_STATES.FALL:
          stride = -2.5;
          armSwing = -8;
          bobY = Math.sin(t * 16) * 0.8;
          lean = -0.06;
          break;
        case PLAYER_ANIM_STATES.IDLE:
        default:
          bobY = Math.sin(t * 3.2) * 1.1;
          armSwing = Math.sin(t * 3.2) * 1;
          break;
      }

      ctx.rotate(lean);

      // Subtle magnetic aura beneath boots when active
      if (bootsLit) {
        const auraAlpha = this.magnetConnected ? 0.55 : 0.25;
        const aura = ctx.createRadialGradient(0, 14, 2, 0, 14, 18);
        aura.addColorStop(0, `rgba(34, 211, 238, ${auraAlpha})`);
        aura.addColorStop(1, "rgba(34, 211, 238, 0)");
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 14, 18, 0, Math.PI * 2);
        ctx.fill();
      }

      // Back arm
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 3.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-2, -3 + bobY);
      ctx.lineTo(-5 - armSwing * 0.6, 4 + bobY);
      ctx.stroke();

      // Back leg + magnetic boot
      this.drawLegAndBoot(ctx, -3 - stride * 0.6, 5 + bobY, -stride, bootsLit, bootGlow, false);

      // Torso (armored sci-fi suit)
      ctx.fillStyle = "#cbd5e1";
      ctx.fillRect(-6, -6 + bobY, 12, 13);
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(-5, -4 + bobY, 10, 9);

      // Chest polarity core
      ctx.fillStyle = bootsLit ? "#22d3ee" : "#64748b";
      ctx.fillRect(-2, -2 + bobY, 4, 4);

      // Helmet & glowing visor
      ctx.fillStyle = "#e2e8f0";
      ctx.beginPath();
      ctx.roundRect(-6.5, -16 + bobY, 13, 11, 4);
      ctx.fill();

      ctx.fillStyle = "#0f172a";
      ctx.fillRect(-1, -13 + bobY, 7, 5);
      ctx.fillStyle = bootsLit ? "#22d3ee" : "#38bdf8";
      ctx.fillRect(0, -12 + bobY, 5.5, 3);

      // Front leg + magnetic boot
      this.drawLegAndBoot(ctx, 2 + stride * 0.6, 5 + bobY, stride, bootsLit, bootGlow, true);

      // Front arm
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(2, -3 + bobY);
      ctx.lineTo(5 + armSwing * 0.7, 3 + bobY);
      ctx.stroke();
    }

    drawLegAndBoot(ctx, hipX, hipY, strideOffset, bootsLit, bootGlow, isFront) {
      const footX = hipX + strideOffset * 0.7;
      const footY = 12 - Math.abs(strideOffset) * 0.18;

      ctx.strokeStyle = isFront ? "#64748b" : "#475569";
      ctx.lineWidth = 3.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(hipX, hipY);
      ctx.lineTo(footX, footY);
      ctx.stroke();

      // Chunky magnetic boot
      ctx.fillStyle = isFront ? "#334155" : "#1e293b";
      ctx.fillRect(footX - 3.5, footY - 1, 8.5, 5);

      // Magnetic sole coil
      ctx.fillStyle = bootsLit ? bootGlow : "#64748b";
      ctx.fillRect(footX - 3.5, footY + 3, 8.5, 2.2);
    }

    drawDeathSprite(ctx) {
      const progress = Math.min(1, this.deathTimer / 0.65);
      const alpha = Math.max(0, 1 - progress);
      ctx.globalAlpha = alpha;

      // Expanding polarity burst shards
      for (let i = 0; i < 8; i += 1) {
        const angle = (Math.PI * 2 * i) / 8 + progress * 2.5;
        const dist = 6 + progress * 28;
        ctx.fillStyle = i % 2 === 0 ? "#22d3ee" : "#fb7185";
        ctx.fillRect(
          Math.cos(angle) * dist - 2.5,
          Math.sin(angle) * dist - 2.5,
          5,
          5
        );
      }

      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 10 + progress * 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  MagnetBoots.PLAYER_ANIM_STATES = PLAYER_ANIM_STATES;
  MagnetBoots.GRAVITY_DIRS = GRAVITY_DIRS;
  MagnetBoots.MOVEMENT_CONFIG = MOVEMENT_CONFIG;
  MagnetBoots.Player = Player;
})(window);
