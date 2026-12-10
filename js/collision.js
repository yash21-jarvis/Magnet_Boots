(function (global) {
  "use strict";

  const MagnetBoots = (global.MagnetBoots = global.MagnetBoots || {});

  function aabbOverlap(a, b) {
    return (
      a.x < b.x + b.w &&
      a.x + a.w > b.x &&
      a.y < b.y + b.h &&
      a.y + a.h > b.y
    );
  }

  function circleRectOverlap(cx, cy, radius, rect) {
    const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
    const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy <= radius * radius;
  }

  function segmentIntersectsSegment(x1, y1, x2, y2, x3, y3, x4, y4) {
    const denom = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
    if (Math.abs(denom) < 1e-9) {
      return false;
    }
    const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / denom;
    const u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / denom;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1;
  }

  function lineRectOverlap(x1, y1, x2, y2, rect) {
    if (
      (x1 >= rect.x && x1 <= rect.x + rect.w && y1 >= rect.y && y1 <= rect.y + rect.h) ||
      (x2 >= rect.x && x2 <= rect.x + rect.w && y2 >= rect.y && y2 <= rect.y + rect.h)
    ) {
      return true;
    }
    const rx2 = rect.x + rect.w;
    const ry2 = rect.y + rect.h;
    return (
      segmentIntersectsSegment(x1, y1, x2, y2, rect.x, rect.y, rx2, rect.y) ||
      segmentIntersectsSegment(x1, y1, x2, y2, rx2, rect.y, rx2, ry2) ||
      segmentIntersectsSegment(x1, y1, x2, y2, rx2, ry2, rect.x, ry2) ||
      segmentIntersectsSegment(x1, y1, x2, y2, rect.x, ry2, rect.x, rect.y)
    );
  }

  function findOverlappingEntities(player, items) {
    const hits = [];
    if (!items || !items.length) {
      return hits;
    }
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (!item || item.active === false || item.collected === true) {
        continue;
      }
      if (typeof item.getBounds === "function") {
        const box = item.getBounds();
        if (box && aabbOverlap(player, box)) {
          hits.push(item);
        }
      } else if (typeof item.r === "number") {
        if (circleRectOverlap(item.x, item.y, item.r, player)) {
          hits.push(item);
        }
      } else if (aabbOverlap(player, item)) {
        hits.push(item);
      }
    }
    return hits;
  }

  MagnetBoots.Collision = {
    aabbOverlap: aabbOverlap,
    circleRectOverlap: circleRectOverlap,
    lineRectOverlap: lineRectOverlap,
    findOverlappingEntities: findOverlappingEntities,
  };
})(window);
