'use strict';

/* ============ game logic (no DOM) ============ */

const EMPTY = -1, SUN = 0, MOON = 1;
const N = 6;
const CELLS = N * N;
const idx = (r, c) => r * N + c;

function xmur3(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return function () {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  };
}

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const range = n => Array.from({ length: n }, (_, i) => i);

function lineCells(li) {
  const out = [];
  for (let k = 0; k < N; k++) out.push(li < N ? idx(li, k) : idx(k, li - N));
  return out;
}

// May cell i take value v in the partially filled grid g?
function canPlace(g, i, v, markers) {
  const r = (i / N) | 0, c = i % N;
  let rc = 0, cc = 0;
  for (let k = 0; k < N; k++) {
    if (g[idx(r, k)] === v) rc++;
    if (g[idx(k, c)] === v) cc++;
  }
  if (rc >= 3 || cc >= 3) return false;
  // no triples: any window of 3 containing (r, c) must not be all v
  if (c >= 2 && g[idx(r, c - 1)] === v && g[idx(r, c - 2)] === v) return false;
  if (c >= 1 && c <= 4 && g[idx(r, c - 1)] === v && g[idx(r, c + 1)] === v) return false;
  if (c <= 3 && g[idx(r, c + 1)] === v && g[idx(r, c + 2)] === v) return false;
  if (r >= 2 && g[idx(r - 1, c)] === v && g[idx(r - 2, c)] === v) return false;
  if (r >= 1 && r <= 4 && g[idx(r - 1, c)] === v && g[idx(r + 1, c)] === v) return false;
  if (r <= 3 && g[idx(r + 1, c)] === v && g[idx(r + 2, c)] === v) return false;
  // markers: if the paired cell is filled, the relation must hold
  for (const m of markers) {
    const a = idx(m.r, m.c);
    const b = m.dir === 0 ? idx(m.r, m.c + 1) : idx(m.r + 1, m.c);
    if (a === i || b === i) {
      const o = a === i ? b : a;
      if (g[o] >= 0 && (g[o] === v) !== (m.type === '=')) return false;
    }
  }
  return true;
}

function rowsColsUnique(g) {
  const seenR = new Set(), seenC = new Set();
  for (let k = 0; k < N; k++) {
    let rs = '', cs = '';
    for (let j = 0; j < N; j++) {
      rs += g[idx(k, j)];
      cs += g[idx(j, k)];
    }
    seenR.add(rs);
    seenC.add(cs);
  }
  return seenR.size === N && seenC.size === N;
}

// Random valid solution grid via backtracking.
function genSolution(rng) {
  for (let attempt = 0; attempt < 300; attempt++) {
    const g = new Array(CELLS).fill(EMPTY);
    const order = shuffle(range(CELLS), rng);
    if (!fill(g, order, 0, rng)) continue;
    if (rowsColsUnique(g)) return g;
  }
  throw new Error('could not generate a solution grid');
}

function fill(g, order, pos, rng) {
  if (pos === CELLS) return true;
  const i = order[pos];
  const syms = rng() < 0.5 ? [SUN, MOON] : [MOON, SUN];
  for (const v of syms) {
    if (!canPlace(g, i, v, [])) continue;
    g[i] = v;
    if (fill(g, order, pos + 1, rng)) return true;
    g[i] = EMPTY;
  }
  return false;
}

// Deduce everything derivable from the given cells and markers using the
// player's own rules: marker propagation, no-triples, sandwich, count/complete.
// Every deduced value holds in every valid solution, so if this fills all
// cells, the puzzle has exactly one solution and needs no guessing.
// Returns the filled grid, or null if the clues are inconsistent.
function closure(cells, markers) {
  const c = cells.slice();
  const adj = {};
  for (const m of markers) {
    const a = idx(m.r, m.c);
    const b = m.dir === 0 ? idx(m.r, m.c + 1) : idx(m.r + 1, m.c);
    const flip = m.type === 'x' ? 1 : 0;
    (adj[a] = adj[a] || []).push([b, flip]);
    (adj[b] = adj[b] || []).push([a, flip]);
  }
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < CELLS; i++) {
      if (c[i] < 0) continue;
      for (const [j, flip] of adj[i] || []) {
        if (c[j] < 0) { c[j] = c[i] ^ flip; changed = true; }
        else if (c[j] !== (c[i] ^ flip)) return null;
      }
    }
    for (let li = 0; li < 2 * N; li++) {
      const line = lineCells(li);
      const vals = line.map(i => c[i]);
      for (let w = 0; w < N - 2; w++) {
        const a = vals[w], b = vals[w + 1], d = vals[w + 2];
        if (a >= 0 && b >= 0 && a === b) {          // a b _ => _ opposite
          if (d < 0) { c[line[w + 2]] = a ^ 1; changed = true; }
          else if (d === a) return null;
        }
        if (b >= 0 && d >= 0 && b === d) {          // _ b d => _ opposite
          if (a < 0) { c[line[w]] = b ^ 1; changed = true; }
          else if (a === b) return null;
        }
        if (a >= 0 && d >= 0 && a === d) {          // a _ a => _ opposite
          if (b < 0) { c[line[w + 1]] = a ^ 1; changed = true; }
          else if (b === a) return null;
        }
      }
      let cnt0 = 0, cnt1 = 0, empties = [];
      for (let k = 0; k < N; k++) {
        if (vals[k] === SUN) cnt0++;
        else if (vals[k] === MOON) cnt1++;
        else empties.push(line[k]);
      }
      if (cnt0 === 3) for (const i of empties) { c[i] = MOON; changed = true; }
      if (cnt1 === 3) for (const i of empties) { c[i] = SUN; changed = true; }
      if (empties.length === 3 - cnt0) for (const i of empties) { c[i] = SUN; changed = true; }
      if (empties.length === 3 - cnt1) for (const i of empties) { c[i] = MOON; changed = true; }
    }
  }
  return c;
}

// Check a fully filled grid against every rule.
function puzzleSolved(cells, markers) {
  if (cells.some(v => v < 0)) return false;
  for (let li = 0; li < 2 * N; li++) {
    const line = lineCells(li);
    if (line.filter(i => cells[i] === SUN).length !== 3) return false;
  }
  for (let r = 0; r < N; r++) for (let c = 0; c <= N - 3; c++) {
    const v = cells[idx(r, c)];
    if (v === cells[idx(r, c + 1)] && v === cells[idx(r, c + 2)]) return false;
  }
  for (let c = 0; c < N; c++) for (let r = 0; r <= N - 3; r++) {
    const v = cells[idx(r, c)];
    if (v === cells[idx(r + 1, c)] && v === cells[idx(r + 2, c)]) return false;
  }
  for (const m of markers) {
    const a = idx(m.r, m.c);
    const b = m.dir === 0 ? idx(m.r, m.c + 1) : idx(m.r + 1, m.c);
    if ((cells[a] === cells[b]) !== (m.type === '=')) return false;
  }
  return rowsColsUnique(cells);
}

// Build a puzzle: pick markers matching a random solution, then remove cells
// and markers one at a time while the puzzle stays logically solvable.
function genPuzzle(rng) {
  const solution = genSolution(rng);
  const allMarkers = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    if (c < N - 1) allMarkers.push({ r, c, dir: 0, type: solution[idx(r, c)] === solution[idx(r, c + 1)] ? '=' : 'x' });
    if (r < N - 1) allMarkers.push({ r, c, dir: 1, type: solution[idx(r, c)] === solution[idx(r + 1, c)] ? '=' : 'x' });
  }
  let best = null;
  for (let attempt = 0; attempt < 10; attempt++) {
    const markers = shuffle(allMarkers, rng).slice(0, 8 + Math.floor(rng() * 9));
    const prefilled = solution.slice();
    for (const i of shuffle(range(CELLS), rng)) {
      const prev = prefilled[i];
      prefilled[i] = EMPTY;
      const res = closure(prefilled, markers);
      if (!res || res.some(v => v < 0)) prefilled[i] = prev;
    }
    for (const m of shuffle(markers, rng)) {
      if (markers.length <= 6) break;
      const k = markers.indexOf(m);
      markers.splice(k, 1);
      const res = closure(prefilled, markers);
      if (!res || res.some(v => v < 0)) markers.splice(k, 0, m);
    }
    const count = prefilled.filter(v => v >= 0).length;
    if (!best || count < best.count) best = { prefilled: prefilled.slice(), markers: markers.slice(), count };
    if (best.count <= 5) break;
  }
  return { solution, prefilled: best.prefilled, markers: best.markers };
}

// Count solutions of a puzzle via backtracking (for the self-test).
function countSolutions(startCells, markers, limit) {
  const g = startCells.slice();
  const emptyList = [];
  for (let i = 0; i < CELLS; i++) if (g[i] < 0) emptyList.push(i);
  let count = 0;
  function rec(pos) {
    if (count >= limit) return;
    if (pos === emptyList.length) {
      if (rowsColsUnique(g)) count++;
      return;
    }
    const i = emptyList[pos];
    for (const v of [SUN, MOON]) {
      if (!canPlace(g, i, v, markers)) continue;
      g[i] = v;
      rec(pos + 1);
      g[i] = EMPTY;
    }
  }
  rec(0);
  return count;
}

/* ============ self-test (run with: node game.js) ============ */

if (typeof window === 'undefined') {
  const assert = (cond, msg) => {
    if (!cond) { console.error('FAIL: ' + msg); process.exitCode = 1; }
  };
  const rng = mulberry32(xmur3('tango-selftest')());
  const pf = [], mk = [];
  for (let t = 0; t < 60; t++) {
    const p = genPuzzle(rng);
    pf.push(p.prefilled.filter(v => v >= 0).length);
    mk.push(p.markers.length);
    assert(puzzleSolved(p.solution, []), 'generated solution violates rules (#' + t + ')');
    for (const m of p.markers) {
      const a = idx(m.r, m.c), b = m.dir === 0 ? idx(m.r, m.c + 1) : idx(m.r + 1, m.c);
      assert((p.solution[a] === p.solution[b]) === (m.type === '='), 'marker contradicts solution (#' + t + ')');
    }
    for (let i = 0; i < CELLS; i++) {
      if (p.prefilled[i] >= 0) assert(p.prefilled[i] === p.solution[i], 'prefilled cell wrong (#' + t + ')');
    }
    const res = closure(p.prefilled, p.markers);
    assert(res !== null && res.every((v, i) => v === p.solution[i]), 'puzzle not logically solvable (#' + t + ')');
    assert(countSolutions(p.prefilled, p.markers, 2) === 1, 'puzzle has multiple solutions (#' + t + ')');
  }
  const avg = a => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(1);
  console.log('self-test: ' + (process.exitCode ? 'FAILED' : '60/60 puzzles OK'));
  console.log('prefilled cells  min ' + Math.min(...pf) + '  max ' + Math.max(...pf) + '  avg ' + avg(pf));
  console.log('markers          min ' + Math.min(...mk) + '  max ' + Math.max(...mk) + '  avg ' + avg(mk));
}

/* ============ UI ============ */

const $ = s => document.querySelector(s);
let puzzle, cells, elapsed, level, gridEl;
let cellEls = [], symEls = [];
let timerInterval = null;

const stateKey = lvl => 'tango:state:' + lvl;
function getLevel() {
  try {
    const v = parseInt(localStorage.getItem('tango:level'), 10);
    return Number.isInteger(v) && v >= 1 ? v : 1;
  } catch { return 1; }
}
function setLevel(n) {
  try { localStorage.setItem('tango:level', n); } catch { }
}
function loadState() {
  try {
    const raw = localStorage.getItem(stateKey(level));
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
function saveState() {
  try { localStorage.setItem(stateKey(level), JSON.stringify({ cells, elapsed })); } catch { }
}
function clearState() {
  try { localStorage.removeItem(stateKey(level)); } catch { }
}

function startGame(lvl) {
  level = lvl;
  const rng = mulberry32(xmur3('level:' + lvl)());
  puzzle = genPuzzle(rng);
  const saved = loadState();
  cells = puzzle.prefilled.slice();
  elapsed = 0;
  if (saved && Array.isArray(saved.cells) && saved.cells.length === CELLS &&
      saved.cells.every(v => v >= -1 && v <= 1) && typeof saved.elapsed === 'number' && saved.elapsed >= 0) {
    cells = saved.cells;
    elapsed = saved.elapsed;
  }
  buildGrid();
  startTimer();
  renderAll();
  $('#overlay').hidden = true;
  $('#levelLabel').textContent = 'Puzzle ' + lvl;
}

function buildGrid() {
  gridEl.innerHTML = '';
  cellEls = [];
  symEls = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cell';
    b.setAttribute('aria-label', 'Row ' + (r + 1) + ', column ' + (c + 1));
    const sym = document.createElement('span');
    sym.className = 'sym';
    b.appendChild(sym);
    const i = idx(r, c);
    if (puzzle.prefilled[i] >= 0) b.classList.add('fixed');
    b.addEventListener('click', () => onCellClick(i));
    gridEl.appendChild(b);
    cellEls.push(b);
    symEls.push(sym);
  }
  for (const m of puzzle.markers) {
    const el = document.createElement('div');
    el.className = 'marker';
    el.setAttribute('aria-hidden', 'true');
    el.textContent = m.type === '=' ? '=' : '×';
    if (m.dir === 0) { // between (r, c) and (r, c + 1)
      el.style.left = ((m.c + 1) / N * 100) + '%';
      el.style.top = ((m.r + 0.5) / N * 100) + '%';
    } else {           // between (r, c) and (r + 1, c)
      el.style.left = ((m.c + 0.5) / N * 100) + '%';
      el.style.top = ((m.r + 1) / N * 100) + '%';
    }
    gridEl.appendChild(el);
  }
}

function onCellClick(i) {
  if (puzzle.prefilled[i] >= 0) return; // locked clue cell
  setCell(i, cells[i] === SUN ? MOON : cells[i] === MOON ? EMPTY : SUN);
}

function setCell(i, v) {
  if (cells[i] === v) return;
  cells[i] = v;
  renderAll();
  saveState();
  if (cells.every(x => x >= 0)) checkWin();
}

function checkWin() {
  if (puzzleSolved(cells, puzzle.markers)) win();
  else toast('Some cells break the rules; check the highlighted ones.');
}

function win() {
  stopTimer();
  const solved = level;
  clearState();
  setLevel(solved + 1);
  const m = Math.floor(elapsed / 60), s = elapsed % 60;
  $('#winTime').textContent = 'Puzzle ' + solved + ' · Solved in ' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  $('#overlay').hidden = false;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) confetti();
}

function confetti() {
  const colors = ['#f43f5e', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7', '#facc15'];
  for (let i = 0; i < 36; i++) {
    const el = document.createElement('div');
    el.className = 'confetti';
    const dur = 2.4 + Math.random() * 1.6, delay = Math.random() * 0.7;
    el.style.left = Math.random() * 100 + 'vw';
    el.style.background = colors[i % colors.length];
    el.style.animationDuration = dur + 's';
    el.style.animationDelay = delay + 's';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), (dur + delay + 0.2) * 1000);
  }
}

function renderAll() {
  for (let i = 0; i < CELLS; i++) {
    symEls[i].textContent = cells[i] === SUN ? '🌞' : cells[i] === MOON ? '🌚' : '';
  }
  renderConflicts();
}

function renderConflicts() {
  for (const b of cellEls) b.classList.remove('bad');
  const bad = new Set();
  for (const m of puzzle.markers) {
    const a = idx(m.r, m.c), b = m.dir === 0 ? idx(m.r, m.c + 1) : idx(m.r + 1, m.c);
    if (cells[a] < 0 || cells[b] < 0) continue;
    if ((cells[a] === cells[b]) !== (m.type === '=')) { bad.add(a); bad.add(b); }
  }
  for (let r = 0; r < N; r++) for (let c = 0; c <= N - 3; c++) {
    const v = cells[idx(r, c)];
    if (v >= 0 && v === cells[idx(r, c + 1)] && v === cells[idx(r, c + 2)]) {
      bad.add(idx(r, c)); bad.add(idx(r, c + 1)); bad.add(idx(r, c + 2));
    }
  }
  for (let c = 0; c < N; c++) for (let r = 0; r <= N - 3; r++) {
    const v = cells[idx(r, c)];
    if (v >= 0 && v === cells[idx(r + 1, c)] && v === cells[idx(r + 2, c)]) {
      bad.add(idx(r, c)); bad.add(idx(r + 1, c)); bad.add(idx(r + 2, c));
    }
  }
  for (let li = 0; li < 2 * N; li++) {
    const line = lineCells(li);
    if (!line.every(i => cells[i] >= 0)) continue;
    if (line.filter(i => cells[i] === SUN).length !== 3) for (const i of line) bad.add(i);
  }
  for (const i of bad) cellEls[i].classList.add('bad');
}

function startTimer() {
  stopTimer();
  timerInterval = setInterval(() => {
    elapsed++;
    renderTime();
    if (elapsed % 10 === 0) saveState();
  }, 1000);
  renderTime();
}
function stopTimer() {
  if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
}
function renderTime() {
  const m = Math.floor(elapsed / 60), s = elapsed % 60;
  $('#timer').textContent = String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}

if (typeof document !== 'undefined') {
  gridEl = document.getElementById('grid');
  $('#clearBtn').addEventListener('click', () => {
    clearState();
    elapsed = 0;
    cells = puzzle.prefilled.slice();
    renderAll();
    renderTime();
  });
  $('#playAgainBtn').addEventListener('click', () => startGame(getLevel()));
  startGame(getLevel());
}
