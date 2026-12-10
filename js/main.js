(function () {
  "use strict";

  const canvas = document.getElementById("app-canvas");
  if (!canvas) {
    throw new Error("Canvas element #app-canvas not found.");
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("2D rendering context is unavailable.");
  }

  const state = {
    width: 0,
    height: 0,
    dpr: 1,
    angle: 0,
    lastTime: 0,
    fps: 0,
    frameCount: 0,
    fpsTimer: 0,
  };

  function resizeCanvas() {
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.width = window.innerWidth;
    state.height = window.innerHeight;

    canvas.width = Math.floor(state.width * state.dpr);
    canvas.height = Math.floor(state.height * state.dpr);
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
  }

  function update(dt, timestamp) {
    state.angle += dt * 1.4;

    state.frameCount += 1;
    state.fpsTimer += dt;
    if (state.fpsTimer >= 0.5) {
      state.fps = Math.round(state.frameCount / state.fpsTimer);
      state.frameCount = 0;
      state.fpsTimer = 0;
    }

    state.elapsed = timestamp * 0.001;
  }

  function drawGrid(width, height) {
    const spacing = 48;
    ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();

    for (let x = (width * 0.5) % spacing; x < width; x += spacing) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = (height * 0.5) % spacing; y < height; y += spacing) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }

    ctx.stroke();
  }

  function render() {
    const { width, height, angle, fps } = state;
    const cx = width * 0.5;
    const cy = height * 0.5;
    const baseRadius = Math.min(width, height) * 0.14;
    const pulse = 1 + Math.sin(angle * 2) * 0.08;

    // Background
    ctx.fillStyle = "#0b0f17";
    ctx.fillRect(0, 0, width, height);

    drawGrid(width, height);

    // Outer orbital ring
    ctx.strokeStyle = "rgba(56, 189, 248, 0.28)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, baseRadius * 1.45, 0, Math.PI * 2);
    ctx.stroke();

    // Orbiting indicator dot
    const orbitX = cx + Math.cos(angle) * baseRadius * 1.45;
    const orbitY = cy + Math.sin(angle) * baseRadius * 1.45;
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.arc(orbitX, orbitY, 7, 0, Math.PI * 2);
    ctx.fill();

    // Pulsing center ring
    ctx.strokeStyle = "#818cf8";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, baseRadius * pulse, 0, Math.PI * 2);
    ctx.stroke();

    // Rotating inner square
    const boxSize = baseRadius * 0.65;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-angle * 0.75);
    ctx.fillStyle = "rgba(129, 140, 248, 0.2)";
    ctx.strokeStyle = "#a5b4fc";
    ctx.lineWidth = 2;
    ctx.fillRect(-boxSize * 0.5, -boxSize * 0.5, boxSize, boxSize);
    ctx.strokeRect(-boxSize * 0.5, -boxSize * 0.5, boxSize, boxSize);
    ctx.restore();

    // Status HUD
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "600 14px system-ui, -apple-system, Segoe UI, Roboto, sans-serif";
    ctx.fillText("Canvas Render Loop Active", 20, 30);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.fillText(`${width}x${height} @ ${state.dpr}x DPR | ${fps} FPS`, 20, 50);
  }

  function loop(timestamp) {
    if (!state.lastTime) {
      state.lastTime = timestamp;
    }
    const dt = Math.min((timestamp - state.lastTime) / 1000, 0.1);
    state.lastTime = timestamp;

    update(dt, timestamp);
    render();
    window.requestAnimationFrame(loop);
  }

  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();
  window.requestAnimationFrame(loop);
})();
