/* Pure game logic: map, DDA raycast, movement collision, cell picking.
   Attaches to window.RayCore in the browser, globalThis.RayCore in Node. */
(function (global) {
  "use strict";

  const MAX_STEPS = 512;

  function makeMap(w, h) {
    const m = [];
    for (let y = 0; y < h; y++) {
      const row = new Array(w).fill(0);
      if (y === 0 || y === h - 1) row.fill(1);
      else { row[0] = 1; row[w - 1] = 1; }
      m.push(row);
    }
    return m;
  }

  function inBounds(m, x, y) {
    return y >= 0 && y < m.length && x >= 0 && x < m[y].length;
  }

  function isWall(m, x, y) {
    return inBounds(m, x, y) && m[y][x] > 0;
  }

  /* DDA raycast. Returns { dist (perpendicular), side (0 = x-normal, 1 = y-normal), x, y } or null. */
  function castRay(m, px, py, dx, dy) {
    let mx = Math.floor(px), my = Math.floor(py);
    const dX = Math.abs(1 / (dx || 1e-10));
    const dY = Math.abs(1 / (dy || 1e-10));
    const sx = dx < 0 ? -1 : 1;
    const sy = dy < 0 ? -1 : 1;
    let tX = (dx < 0 ? px - mx : mx + 1 - px) * dX;
    let tY = (dy < 0 ? py - my : my + 1 - py) * dY;
    for (let i = 0; i < MAX_STEPS; i++) {
      if (tX < tY) {
        tX += dX; mx += sx;
        if (isWall(m, mx, my)) return { dist: tX - dX, side: 0, x: mx, y: my };
      } else {
        tY += dY; my += sy;
        if (isWall(m, mx, my)) return { dist: tY - dY, side: 1, x: mx, y: my };
      }
    }
    return null;
  }

  function collides(m, x, y, r) {
    const x0 = Math.floor(x - r), x1 = Math.floor(x + r);
    const y0 = Math.floor(y - r), y1 = Math.floor(y + r);
    for (let gy = y0; gy <= y1; gy++)
      for (let gx = x0; gx <= x1; gx++)
        if (isWall(m, gx, gy)) return true;
    return false;
  }

  /* Axis-separated circle movement; slides along walls. Returns [x, y]. */
  function tryMove(m, x, y, dx, dy, r) {
    let nx = x + dx;
    if (!collides(m, nx, y, r)) x = nx;
    let ny = y + dy;
    if (!collides(m, x, ny, r)) y = ny;
    return [x, y];
  }

  /* March cells from (px, py) along (dx, dy) up to `reach` cells.
     Returns { cell: last empty cell in reach, hit: first wall in reach } (or nulls). */
  function pickCell(m, px, py, dx, dy, reach) {
    let mx = Math.floor(px), my = Math.floor(py);
    const dX = Math.abs(1 / (dx || 1e-10));
    const dY = Math.abs(1 / (dy || 1e-10));
    const sx = dx < 0 ? -1 : 1;
    const sy = dy < 0 ? -1 : 1;
    let tX = (dx < 0 ? px - mx : mx + 1 - px) * dX;
    let tY = (dy < 0 ? py - my : my + 1 - py) * dY;
    let cell = null;
    for (let i = 0; i < MAX_STEPS; i++) {
      const dist = Math.hypot(mx + 0.5 - px, my + 0.5 - py);
      if (dist > reach) return { cell, hit: null };
      if (isWall(m, mx, my)) return { cell, hit: { x: mx, y: my } };
      cell = { x: mx, y: my };
      if (tX < tY) { tX += dX; mx += sx; } else { tY += dY; my += sy; }
    }
    return { cell, hit: null };
  }

  global.RayCore = { makeMap, isWall, castRay, collides, tryMove, pickCell };
})(typeof window !== "undefined" ? window : globalThis);
