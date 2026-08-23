'use strict';

/* ============ game logic (no DOM) ============ */

const ADJ = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
// Board shapes: rows x cols, wall cells (flat indices), and word-length
// configs that tile the letter cells (no 3-letter words; lengths 4-6).
const LAYOUTS = [
  { rows: 5, cols: 4, walls: [], configs: [[4,4,4,4,4],[4,4,6,6],[4,5,5,6],[5,5,5,5]] },
  { rows: 5, cols: 5, walls: [0, 24, 12, 1, 23], configs: [[4,4,4,4,4],[4,4,6,6],[4,5,5,6],[5,5,5,5]] },
  { rows: 5, cols: 5, walls: [0, 24, 1, 23], configs: [[4,4,4,4,5],[4,5,6,6],[5,5,5,6]] },
  { rows: 6, cols: 5, walls: [], configs: [[4,4,4,4,4,4,6],[5,5,5,5,5,5],[4,4,5,5,6,6],[4,4,4,6,6,6]] },
  { rows: 4, cols: 6, walls: [], configs: [[4,4,4,4,4,4],[4,4,4,6,6],[4,5,5,5,5],[4,4,5,5,6]] },
  { rows: 5, cols: 6, walls: [], configs: [[4,4,4,4,4,4,6],[5,5,5,5,5,5],[4,4,5,5,6,6],[4,4,4,6,6,6]] },
  { rows: 5, cols: 5, walls: [6,7,8,11,12,13,16,17,18], configs: [[4,4,4,4],[4,6,6]] },
  { rows: 6, cols: 6, walls: [7,8,9,10,13,14,15,16,19,20,21,22,25,26,27,28], configs: [[4,4,4,4,4],[4,5,5,6],[4,4,6,6],[5,5,5,5]] },
  { rows: 5, cols: 5, walls: [0,1,5,6,18,19,23,24], configs: [[4,4,4,5],[5,6,6]] },
  { rows: 6, cols: 6, walls: [14,15,20,21], configs: [[4,4,4,4,4,4,4,4],[4,4,4,4,4,6,6],[4,4,5,5,5,5,4],[4,5,5,6,6,6]] },
];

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

function byLength(list) {
  const m = {};
  for (const w of list) (m[w.length] || (m[w.length] = [])).push(w);
  return m;
}

// Hamiltonian path over the non-wall cells via backtracking. Returns flat
// cell indices in path order, or null if this shape has no path.
function hamiltonianPath(rng, rows, cols, wallSet) {
  const cells = rows * cols;
  const letterCells = [];
  for (let i = 0; i < cells; i++) if (!wallSet.has(i)) letterCells.push(i);
  const visited = new Uint8Array(cells);
  const path = [];
  const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
  function dfs(i) {
    visited[i] = 1;
    path.push(i);
    if (path.length === letterCells.length) return true;
    const r = (i / cols) | 0, c = i % cols;
    for (const [dr, dc] of shuffle(dirs, rng)) {
      const nr = r + dr, nc = c + dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;
      const n = nr * cols + nc;
      if (!wallSet.has(n) && !visited[n] && dfs(n)) return true;
    }
    path.pop();
    visited[i] = 0;
    return false;
  }
  for (const s of shuffle(letterCells, rng)) {
    if (dfs(s)) return path;
  }
  return null;
}

// Build a level's puzzle: pick hidden words, lay them end to end along a
// random Hamiltonian path so their letters tile every non-wall cell.
function makePuzzle(rng, list) {
  const pool = byLength(list);
  for (let attempt = 0; attempt < 50; attempt++) {
    const layout = LAYOUTS[(rng() * LAYOUTS.length) | 0];
    const rows = layout.rows, cols = layout.cols;
    const wallSet = new Set(layout.walls);
    const config = layout.configs[(rng() * layout.configs.length) | 0];
    const words = [];
    for (const L of config) {
      const opts = pool[L].filter(w => !words.includes(w));
      words.push(opts[(rng() * opts.length) | 0]);
    }
    const path = hamiltonianPath(rng, rows, cols, wallSet);
    if (!path) continue;
    const letters = words.join('');
    const grid = new Array(rows * cols);
    path.forEach((cell, i) => { grid[cell] = letters[i]; });
    const wordCells = [];
    let pos = 0;
    for (const w of words) {
      wordCells.push(path.slice(pos, pos + w.length));
      pos += w.length;
    }
    return { rows, cols, walls: layout.walls, grid, words, config, wordCells };
  }
  throw new Error('could not generate a puzzle');
}

function neighbors(cell, board, unused) {
  const r = (cell / board.cols) | 0, c = cell % board.cols;
  const out = [];
  for (const [dr, dc] of ADJ) {
    const nr = r + dr, nc = c + dc;
    if (nr >= 0 && nr < board.rows && nc >= 0 && nc < board.cols && unused.has(nr * board.cols + nc)) out.push(nr * board.cols + nc);
  }
  return out;
}

// All paths through unused cells that spell `word`.
function spellings(word, board, unused) {
  const out = [];
  const walk = (cell, i, path) => {
    if (i === word.length) { out.push(path.slice()); return; }
    for (const n of neighbors(cell, board, unused)) {
      if (board.grid[n] === word[i]) { path.push(n); walk(n, i + 1, path); path.pop(); }
    }
  };
  for (const cell of unused) {
    if (board.grid[cell] === word[0]) walk(cell, 1, [cell]);
  }
  return out;
}

// Can all `words` still be placed as disjoint paths in the unused cells?
function completable(words, board, unused) {
  if (words.length === 0) return true;
  const all = words
    .map(w => spellings(w, board, unused))
    .filter(s => s.length > 0)
    .sort((a, b) => a.length - b.length); // fewest spellings first
  if (all.length !== words.length) return false;
  const taken = new Set();
  function rec(i) {
    if (i === all.length) return true;
    for (const path of all[i]) {
      if (path.some(c => taken.has(c))) continue;
      for (const c of path) taken.add(c);
      if (rec(i + 1)) return true;
      for (const c of path) taken.delete(c);
    }
    return false;
  }
  return rec(0);
}

/* ============ self-test (run with: node game.js) ============ */

if (typeof window === 'undefined') {
  const WORDS = require('./words.js');
  const assert = (cond, msg) => {
    if (!cond) { console.error('FAIL: ' + msg); process.exitCode = 1; }
  };
  assert(WORDS.length > 500, 'word list too small');
  assert(WORDS.every(w => /^[a-z]{4,6}$/.test(w)), 'words must be 4-6 lowercase letters');
  const pool = byLength(WORDS);
  for (const L of [4, 5, 6]) assert((pool[L] || []).length > 20, 'not enough words of length ' + L);
  for (const layout of LAYOUTS) {
    const letterCount = layout.rows * layout.cols - layout.walls.length;
    for (const c of layout.configs) {
      assert(c.reduce((a, b) => a + b, 0) === letterCount, 'config ' + JSON.stringify(c) + ' must tile layout ' + layout.rows + 'x' + layout.cols);
      assert(c.every(L => L >= 4 && L <= 6), 'config lengths must be 4-6: ' + JSON.stringify(c));
    }
    assert(hamiltonianPath(mulberry32(1), layout.rows, layout.cols, new Set(layout.walls)) !== null,
      'layout must admit a Hamiltonian path: ' + layout.rows + 'x' + layout.cols + ' walls ' + JSON.stringify(layout.walls));
  }
  const rng = mulberry32(xmur3('wend-selftest')());
  for (let t = 0; t < 200; t++) {
    const p = makePuzzle(rng, WORDS);
    const board = { rows: p.rows, cols: p.cols, grid: p.grid };
    const all = new Set(range(p.rows * p.cols));
    for (const w of p.walls) all.delete(w);
    assert(all.size === p.words.join('').length, 'letter count must match total word length (#' + t + ')');
    for (const w of p.words) assert(WORDS.includes(w), 'word must come from the list: ' + w + ' (#' + t + ')');
    assert(completable(p.words, board, all), 'fresh puzzle must be solvable (#' + t + ')');
    for (let k = 0; k < p.words.length; k++) {
      const sp = spellings(p.words[k], board, all);
      assert(sp.some(path => path.join(',') === p.wordCells[k].join(',')), 'generated placement must be a valid spelling: ' + p.words[k] + ' (#' + t + ')');
      for (const cell of p.wordCells[k]) {
        assert(!p.walls.includes(cell), 'word cells must never be walls (#' + t + ')');
        all.delete(cell);
      }
      assert(completable(p.words.slice(k + 1), board, all), 'remaining words must stay solvable after each lock (#' + t + ')');
    }
    assert(p.wordCells.flat().every(c => /^[a-z]$/.test(p.grid[c])), 'every letter cell must hold a letter (#' + t + ')');
  }
  const a = makePuzzle(mulberry32(xmur3('level:7')()), WORDS);
  const b = makePuzzle(mulberry32(xmur3('level:7')()), WORDS);
  assert(JSON.stringify(a) === JSON.stringify(b), 'level seed must be deterministic');
  const ga = new Array(9).fill('a');
  assert(completable(['zzzz'], { rows: 3, cols: 3, grid: ga }, new Set(range(9))) === false, 'completable must reject absent words');
  assert(completable(['aaaa'], { rows: 3, cols: 3, grid: ga }, new Set(range(9))) === true, 'completable must accept present words');
  console.log('self-test: ' + (process.exitCode ? 'FAILED' : 'OK') + ' (200 puzzles + determinism)');
}

/* ============ UI ============ */

const $ = s => document.querySelector(s);
let puzzle, lockedCells, foundWords, pathCells, elapsed, level, gridEl;
let cellEls = [];
let timerInterval = null;
let rejected = [];

const stateKey = lvl => 'wend:state:' + lvl;
// Blue (#0a66c2) is reserved for the trace selector; word colors exclude it.
const TILE_COLORS = ['#475569', '#059669', '#d97706', '#7c3aed', '#db2777', '#0d9488', '#65a30d', '#dc2626'];
let cellColors = {};
function getLevel() {
  try {
    const v = parseInt(localStorage.getItem('wend:level'), 10);
    return Number.isInteger(v) && v >= 1 ? v : 1;
  } catch { return 1; }
}
function setLevel(n) {
  try { localStorage.setItem('wend:level', n); } catch { }
}
function loadState() {
  try {
    const raw = localStorage.getItem(stateKey(level));
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
function saveState() {
  try { localStorage.setItem(stateKey(level), JSON.stringify({ lockedCells, foundWords, pathCells, elapsed, cellColors })); } catch { }
}
function clearState() {
  try { localStorage.removeItem(stateKey(level)); } catch { }
}

function startGame(lvl) {
  level = lvl;
  const rng = mulberry32(xmur3('level:' + lvl)());
  puzzle = makePuzzle(rng, WORDS);
  const cellAt = i => '[' + ((i / puzzle.cols) | 0) + ',' + (i % puzzle.cols) + ']';
  console.log('wend level ' + lvl + ' answers: ' + puzzle.words.map((w, k) => w + ' ' + puzzle.wordCells[k].map(cellAt).join('-')).join(' | '));
  const saved = loadState();
  lockedCells = [];
  foundWords = [];
  pathCells = [];
  cellColors = {};
  elapsed = 0;
  if (saved) {
    if (Array.isArray(saved.foundWords)) foundWords = saved.foundWords.filter(w => puzzle.words.includes(w));
    const cellCount = puzzle.rows * puzzle.cols;
    if (Array.isArray(saved.lockedCells) && saved.lockedCells.every(v => Number.isInteger(v) && v >= 0 && v < cellCount)) {
      lockedCells = [...new Set(saved.lockedCells)].filter(c => !puzzle.walls.includes(c));
    }
    if (foundWords.length === 0) lockedCells = []; // locked cells imply found words
    if (saved.cellColors && typeof saved.cellColors === 'object') {
      for (const [cell, idx] of Object.entries(saved.cellColors)) {
        const c = Number(cell);
        if (lockedCells.includes(c) && Number.isInteger(idx) && idx >= 0 && idx < TILE_COLORS.length) cellColors[c] = idx;
      }
    }
    if (Array.isArray(saved.pathCells) && saved.pathCells.every(v => Number.isInteger(v) && v >= 0 && v < cellCount)) {
      pathCells = [...new Set(saved.pathCells)];
    }
    if (typeof saved.elapsed === 'number' && saved.elapsed >= 0) elapsed = saved.elapsed;
  }
  buildGrid();
  startTimer();
  renderAll();
  $('#overlay').hidden = true;
  $('#levelLabel').textContent = 'Puzzle ' + lvl;
}

function buildGrid() {
  gridEl.innerHTML = '';
  gridEl.style.gridTemplateColumns = 'repeat(' + puzzle.cols + ', 1fr)';
  cellEls = [];
  for (let i = 0; i < puzzle.rows * puzzle.cols; i++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cell';
    if (puzzle.walls.includes(i)) {
      b.classList.add('wall');
      b.setAttribute('aria-hidden', 'true');
      b.tabIndex = -1;
    } else {
      b.textContent = puzzle.grid[i].toUpperCase();
      b.setAttribute('aria-label', 'Letter ' + puzzle.grid[i].toUpperCase());
      b.addEventListener('click', () => onCellClick(i));
    }
    gridEl.appendChild(b);
    cellEls.push(b);
  }
}

function onCellClick(i) {
  if (lockedCells.includes(i)) return;
  const pi = pathCells.indexOf(i);
  if (pi !== -1 && pi === pathCells.length - 1) pathCells.pop();
  else if (pi !== -1) pathCells.length = pi + 1;
  else if (pathCells.length === 0 || adjacent(pathCells[pathCells.length - 1], i)) pathCells.push(i);
  else { toast('Letters must touch'); return; }
  renderAll();
  saveState();
}

function adjacent(a, b) {
  const cols = puzzle.cols;
  const ar = (a / cols) | 0, ac = a % cols, br = (b / cols) | 0, bc = b % cols;
  return a !== b && Math.abs(ar - br) <= 1 && Math.abs(ac - bc) <= 1;
}

function submit() {
  if (pathCells.length < 2) return;
  const str = pathCells.map(i => puzzle.grid[i]).join('');
  const remaining = remainingWords();
  const rest = remaining.filter(w => w !== str);
  if (rest.length === remaining.length) { rejectWord('Not one of the hidden words'); return; }
  const locked = lockedCells.concat(pathCells);
  const unused = new Set(range(puzzle.rows * puzzle.cols));
  for (const c of locked) unused.delete(c);
  const board = { rows: puzzle.rows, cols: puzzle.cols, grid: puzzle.grid };
  if (!completable(rest, board, unused)) { rejectWord('That word leaves the rest unsolvable'); return; }
  lockedCells = locked;
  foundWords.push(str);
  const colorIdx = puzzle.words.indexOf(str);
  for (const c of pathCells) cellColors[c] = colorIdx;
  pathCells = [];
  saveState();
  renderAll();
  if (rest.length === 0) win();
}

function rejectWord(msg) {
  rejected = pathCells.slice();
  pathCells = [];
  toast(msg);
  renderAll();
  setTimeout(() => { rejected = []; renderAll(); }, 450);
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
  for (let i = 0; i < cellEls.length; i++) {
    const b = cellEls[i];
    b.classList.toggle('selected', pathCells.includes(i));
    b.classList.toggle('last', pathCells.length > 0 && pathCells[pathCells.length - 1] === i);
    b.classList.toggle('locked', lockedCells.includes(i));
    b.classList.toggle('wrong', rejected.includes(i));
    const ci = cellColors[i];
    if (ci !== undefined) {
      b.style.background = TILE_COLORS[ci];
      b.style.borderColor = TILE_COLORS[ci];
    } else {
      b.style.background = '';
      b.style.borderColor = '';
    }
  }
  renderChips();
  renderStatus();
  $('#submitBtn').disabled = pathCells.length < 2;
}

function renderChips() {
  const chipsEl = $('#chips');
  chipsEl.innerHTML = '';
  for (const L of remainingWords().map(w => w.length).sort((a, b) => a - b)) {
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.textContent = L;
    chipsEl.appendChild(chip);
  }
  $('#found').textContent = foundWords.length ? 'Found: ' + foundWords.join(' · ').toUpperCase() : '';
}

function remainingWords() {
  return puzzle.words.filter(w => !foundWords.includes(w));
}

function renderStatus() {
  $('#status').textContent = pathCells.length
    ? 'Selected: ' + pathCells.map(i => puzzle.grid[i]).join('').toUpperCase()
    : 'Click adjacent letters to trace a word';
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
    lockedCells = [];
    foundWords = [];
    pathCells = [];
    cellColors = {};
    rejected = [];
    renderAll();
    renderTime();
  });
  $('#submitBtn').addEventListener('click', submit);
  $('#playAgainBtn').addEventListener('click', () => startGame(getLevel()));
  startGame(getLevel());
}
