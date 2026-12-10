(function (global) {
  "use strict";

  const MagnetBoots = (global.MagnetBoots = global.MagnetBoots || {});

  const SURFACE_TYPES = Object.freeze({
    METAL: "metal",
    NORMAL: "normal",
  });

  function createTestRoom() {
    return {
      width: 1280,
      height: 720,
      platforms: [
        // Outer industrial chamber bounds
        { x: 0, y: 660, w: 640, h: 60, type: SURFACE_TYPES.NORMAL },
        { x: 640, y: 660, w: 640, h: 60, type: SURFACE_TYPES.METAL },
        { x: 0, y: 0, w: 640, h: 52, type: SURFACE_TYPES.METAL },
        { x: 640, y: 0, w: 640, h: 52, type: SURFACE_TYPES.NORMAL },
        { x: 0, y: 52, w: 52, h: 608, type: SURFACE_TYPES.METAL },
        { x: 1228, y: 52, w: 52, h: 608, type: SURFACE_TYPES.NORMAL },

        // Interior platforms contrasting magnetic vs non-magnetic
        { x: 180, y: 500, w: 240, h: 36, type: SURFACE_TYPES.NORMAL },
        { x: 520, y: 400, w: 240, h: 36, type: SURFACE_TYPES.METAL },
        { x: 850, y: 270, w: 220, h: 36, type: SURFACE_TYPES.METAL },
        { x: 240, y: 220, w: 200, h: 36, type: SURFACE_TYPES.NORMAL },
        { x: 590, y: 140, w: 48, h: 160, type: SURFACE_TYPES.METAL },
      ],
      decor: [
        { kind: "machinery", x: 120, y: 556, w: 110, h: 104 },
        { kind: "machinery", x: 980, y: 540, w: 140, h: 120 },
        { kind: "pipe", x: 52, y: 118, w: 540, h: 22, horizontal: true },
        { kind: "pipe", x: 1160, y: 52, w: 24, h: 608, horizontal: false },
        { kind: "conduit", x: 480, y: 52, w: 18, h: 608 },
        { kind: "conduit", x: 820, y: 52, w: 18, h: 608 },
      ],
    };
  }

  class EnvironmentRenderer {
    constructor() {
      this.time = 0;
    }

    update(dt) {
      this.time += dt;
    }

    renderParallaxBackground(ctx, width, height, cameraX, cameraY) {
      const camX = cameraX || 0;
      const camY = cameraY || 0;

      // Base industrial chamber gradient
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, "#050914");
      bg.addColorStop(0.55, "#0a1324");
      bg.addColorStop(1, "#070c17");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Far layer (0.15x): massive hangar ribs and reactor silhouettes
      const farSpan = 320;
      const farOffset = -((camX * 0.15) % farSpan);
      const farY = -((camY * 0.08) % 180);

      for (let x = farOffset - farSpan; x < width + farSpan; x += farSpan) {
        ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
        ctx.fillRect(x, 0, 44, height);
        ctx.fillRect(x + 150, 40 + farY * 0.2, 86, height - 80);

        // Diagonal cross bracing
        ctx.strokeStyle = "rgba(30, 41, 59, 0.7)";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(x + 44, 0);
        ctx.lineTo(x + 150, height * 0.5);
        ctx.lineTo(x + 44, height);
        ctx.stroke();

        // Distant status beacon
        const blink = 0.35 + 0.35 * Math.sin(this.time * 2.2 + x * 0.01);
        ctx.fillStyle = `rgba(34, 211, 238, ${blink.toFixed(2)})`;
        ctx.fillRect(x + 16, 48, 12, 5);
      }

      // Mid layer (0.35x): industrial pipes and pulsing energy conduits
      const midSpan = 260;
      const midOffset = -((camX * 0.35) % midSpan);

      // Horizontal overhead pipe bank
      ctx.fillStyle = "#101b2e";
      ctx.fillRect(0, height * 0.16, width, 16);
      ctx.fillRect(0, height * 0.21, width, 10);

      for (let x = midOffset - midSpan; x < width + midSpan; x += midSpan) {
        // Vertical conduit column
        ctx.fillStyle = "#0e172a";
        ctx.fillRect(x + 90, 0, 26, height);

        // Animated energy core line inside column
        ctx.fillStyle = "rgba(34, 211, 238, 0.22)";
        ctx.fillRect(x + 100, 0, 6, height);

        const pulseY = ((this.time * 110 + x * 0.7) % (height + 80)) - 40;
        const pulseGrad = ctx.createLinearGradient(0, pulseY - 26, 0, pulseY + 26);
        pulseGrad.addColorStop(0, "rgba(34, 211, 238, 0)");
        pulseGrad.addColorStop(0.5, "rgba(34, 211, 238, 0.75)");
        pulseGrad.addColorStop(1, "rgba(34, 211, 238, 0)");
        ctx.fillStyle = pulseGrad;
        ctx.fillRect(x + 99, pulseY - 26, 8, 52);

        // Pipe flange joints
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(x + 86, height * 0.16 - 4, 34, 24);
      }
    }

    renderDecor(ctx, decorList) {
      if (!decorList) {
        return;
      }
      for (let i = 0; i < decorList.length; i += 1) {
        const d = decorList[i];
        if (d.kind === "pipe") {
          this.drawPipe(ctx, d);
        } else if (d.kind === "conduit") {
          this.drawConduit(ctx, d);
        } else if (d.kind === "machinery") {
          this.drawMachinery(ctx, d);
        }
      }
    }

    drawPipe(ctx, d) {
      const grad = d.horizontal
        ? ctx.createLinearGradient(0, d.y, 0, d.y + d.h)
        : ctx.createLinearGradient(d.x, 0, d.x + d.w, 0);
      grad.addColorStop(0, "#1e293b");
      grad.addColorStop(0.4, "#475569");
      grad.addColorStop(0.75, "#263348");
      grad.addColorStop(1, "#0f172a");

      ctx.fillStyle = grad;
      ctx.fillRect(d.x, d.y, d.w, d.h);

      ctx.fillStyle = "#334155";
      if (d.horizontal) {
        for (let x = d.x + 28; x < d.x + d.w - 16; x += 84) {
          ctx.fillRect(x, d.y - 3, 10, d.h + 6);
        }
      } else {
        for (let y = d.y + 28; y < d.y + d.h - 16; y += 84) {
          ctx.fillRect(d.x - 3, y, d.w + 6, 10);
        }
      }
    }

    drawConduit(ctx, d) {
      ctx.fillStyle = "#0b1322";
      ctx.fillRect(d.x, d.y, d.w, d.h);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(d.x + 0.5, d.y + 0.5, d.w - 1, d.h - 1);

      const flow = (this.time * 95) % 48;
      ctx.fillStyle = "rgba(34, 211, 238, 0.65)";
      for (let y = d.y + flow; y < d.y + d.h - 12; y += 48) {
        ctx.fillRect(d.x + 5, y, d.w - 10, 14);
      }
    }

    drawMachinery(ctx, d) {
      ctx.fillStyle = "#141d2e";
      ctx.fillRect(d.x, d.y, d.w, d.h);
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 2;
      ctx.strokeRect(d.x + 1, d.y + 1, d.w - 2, d.h - 2);

      // Vent louvers
      ctx.fillStyle = "#090f1b";
      for (let y = d.y + 16; y < d.y + d.h - 24; y += 12) {
        ctx.fillRect(d.x + 14, y, d.w - 28, 6);
      }

      // Rotating turbine gear indicator
      const cx = d.x + d.w * 0.5;
      const cy = d.y + d.h - 20;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.time * 1.8);
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.moveTo(-11, 0);
      ctx.lineTo(11, 0);
      ctx.moveTo(0, -11);
      ctx.lineTo(0, 11);
      ctx.stroke();
      ctx.restore();

      // Status LED
      const ledOn = Math.sin(this.time * 3 + d.x) > 0;
      ctx.fillStyle = ledOn ? "#22d3ee" : "#0e7490";
      ctx.fillRect(d.x + 12, d.y + 8, 8, 4);
    }

    renderPlatform(ctx, plat) {
      const isMetal = plat.type === SURFACE_TYPES.METAL;
      if (isMetal) {
        this.drawMetalPlatform(ctx, plat);
      } else {
        this.drawNormalPlatform(ctx, plat);
      }
    }

    drawMetalPlatform(ctx, p) {
      // Brushed steel body with cool magnetic blue sheen
      const grad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
      grad.addColorStop(0, "#243b55");
      grad.addColorStop(0.5, "#1b2d44");
      grad.addColorStop(1, "#121f31");
      ctx.fillStyle = grad;
      ctx.fillRect(p.x, p.y, p.w, p.h);

      // Panel seams
      ctx.strokeStyle = "rgba(125, 211, 252, 0.16)";
      ctx.lineWidth = 1;
      for (let x = p.x + 48; x < p.x + p.w - 8; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, p.y + 4);
        ctx.lineTo(x, p.y + p.h - 4);
        ctx.stroke();
      }

      // Glowing cyan magnetic perimeter trim
      const glowPulse = 0.68 + 0.25 * Math.sin(this.time * 3.5);
      ctx.strokeStyle = `rgba(34, 211, 238, ${glowPulse.toFixed(2)})`;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(p.x + 1.25, p.y + 1.25, p.w - 2.5, p.h - 2.5);

      // Magnetic coil nodes along long axis
      ctx.fillStyle = "#38bdf8";
      if (p.w >= p.h) {
        for (let x = p.x + 20; x < p.x + p.w - 14; x += 40) {
          ctx.fillRect(x - 3, p.y + 3, 6, 3);
          ctx.fillRect(x - 3, p.y + p.h - 6, 6, 3);
        }
      } else {
        for (let y = p.y + 20; y < p.y + p.h - 14; y += 40) {
          ctx.fillRect(p.x + 3, y - 3, 3, 6);
          ctx.fillRect(p.x + p.w - 6, y - 3, 3, 6);
        }
      }
    }

    drawNormalPlatform(ctx, p) {
      // Matte composite non-magnetic stone/polymer block
      ctx.fillStyle = "#262930";
      ctx.fillRect(p.x, p.y, p.w, p.h);

      // Inner recessed matte panel
      if (p.w > 12 && p.h > 12) {
        ctx.fillStyle = "#1d2026";
        ctx.fillRect(p.x + 4, p.y + 4, p.w - 8, p.h - 8);
      }

      // Diagonal industrial grip hatching
      ctx.save();
      ctx.beginPath();
      ctx.rect(p.x + 4, p.y + 4, Math.max(0, p.w - 8), Math.max(0, p.h - 8));
      ctx.clip();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.1)";
      ctx.lineWidth = 2;
      for (let x = p.x - p.h; x < p.x + p.w + p.h; x += 18) {
        ctx.beginPath();
        ctx.moveTo(x, p.y + p.h);
        ctx.lineTo(x + p.h, p.y);
        ctx.stroke();
      }
      ctx.restore();

      // Dull amber/slate edge trim (clearly non-magnetic)
      ctx.strokeStyle = "#4b5563";
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);

      // Corner rivets
      ctx.fillStyle = "#78716c";
      const inset = 6;
      if (p.w >= 20 && p.h >= 20) {
        ctx.fillRect(p.x + inset, p.y + inset, 3, 3);
        ctx.fillRect(p.x + p.w - inset - 3, p.y + inset, 3, 3);
        ctx.fillRect(p.x + inset, p.y + p.h - inset - 3, 3, 3);
        ctx.fillRect(p.x + p.w - inset - 3, p.y + p.h - inset - 3, 3, 3);
      }
    }

    renderRoom(ctx, room, viewportWidth, viewportHeight, cameraX, cameraY) {
      this.renderParallaxBackground(
        ctx,
        viewportWidth,
        viewportHeight,
        cameraX,
        cameraY
      );

      ctx.save();
      ctx.translate(-(cameraX || 0), -(cameraY || 0));
      this.renderDecor(ctx, room.decor);

      for (let i = 0; i < room.platforms.length; i += 1) {
        if (room.platforms[i].visible !== false) {
          this.renderPlatform(ctx, room.platforms[i]);
        }
      }

      // Test-room surface legend badges
      if (room.showLegend) {
        this.drawSurfaceBadge(ctx, 180, 472, "NON-MAGNETIC SURFACE", false);
        this.drawSurfaceBadge(ctx, 520, 372, "METAL (MAGNETIC)", true);
      }

      ctx.restore();
    }

    drawSurfaceBadge(ctx, x, y, label, isMetal) {
      ctx.save();
      ctx.font = "600 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      const textWidth = ctx.measureText(label).width;
      ctx.fillStyle = "rgba(4, 7, 14, 0.8)";
      ctx.fillRect(x, y - 16, textWidth + 16, 22);
      ctx.strokeStyle = isMetal ? "#22d3ee" : "#6b7280";
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y - 15.5, textWidth + 15, 21);
      ctx.fillStyle = isMetal ? "#67e8f9" : "#d1d5db";
      ctx.fillText(label, x + 8, y - 1);
      ctx.restore();
    }
  }

  MagnetBoots.SURFACE_TYPES = SURFACE_TYPES;
  MagnetBoots.EnvironmentRenderer = EnvironmentRenderer;
  MagnetBoots.createTestRoom = createTestRoom;
})(window);
