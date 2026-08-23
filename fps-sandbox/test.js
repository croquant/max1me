/* Run: node test.js — checks the core raycast / movement / picking logic. */
"use strict";
const assert = require("assert");
require("./core.js");
const R = globalThis.RayCore;

// 1. map borders
const m = R.makeMap(32, 32);
assert.ok(R.isWall(m, 0, 5) && R.isWall(m, 31, 5) && R.isWall(m, 5, 0) && R.isWall(m, 5, 31), "border walls exist");
assert.ok(!R.isWall(m, 16, 16), "interior empty");

// 2. straight east ray hits east border at correct perpendicular distance
const h = R.castRay(m, 16.5, 16.5, 1, 0);
assert.ok(h && Math.abs(h.dist - 14.5) < 1e-6 && h.side === 0 && h.x === 31 && h.y === 16, "east ray");

// 3. ray with no walls exits as null
assert.strictEqual(R.castRay([[0, 0], [0, 0]], 0.5, 0.5, 1, 0), null, "no wall -> null");

// 4. movement blocked by wall on x, free on y
const m2 = R.makeMap(16, 16);
m2[8][8] = 1;
const [bx] = R.tryMove(m2, 7.5, 8.5, 1, 0, 0.2);
assert.strictEqual(bx, 7.5, "blocked on x");
const [, by] = R.tryMove(m2, 7.5, 8.5, 0, 0.5, 0.2);
assert.ok(Math.abs(by - 9.0) < 1e-6, "y moves freely");

// 5. pick: hit is first wall, cell is the empty cell before it
m2[9][10] = 2;  // row 9, col 10
const p = R.pickCell(m2, 7.5, 9.5, 1, 0, 7);
assert.deepStrictEqual(p.hit, { x: 10, y: 9 }, "pick hit");
assert.deepStrictEqual(p.cell, { x: 9, y: 9 }, "pick cell before wall");

// 6. pick respects reach
const far = R.pickCell(m2, 7.5, 9.5, 1, 0, 2);
assert.deepStrictEqual(far.hit, null, "beyond reach");
assert.deepStrictEqual(far.cell, { x: 9, y: 9 }, "last empty within reach");

console.log("all tests passed");
