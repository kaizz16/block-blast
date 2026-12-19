const GRID_SIZE = 8;
const STORAGE_BEST_KEY = 'block_blast_best_v1';
const COLORS = [
  '#ef4444', // red
  '#f97316', // orange
  '#eab308', // yellow
  '#22c55e', // green
  '#06b6d4', // cyan
  '#3b82f6', // blue
  '#a855f7', // purple
  '#ec4899'  // pink
];
const SHAPES = [
  { cells: [[0,0]], weight: 4 },
  { cells: [[0,0],[0,1]], weight: 6 },
  { cells: [[0,0],[1,0]], weight: 6 },
  { cells: [[0,0],[0,1],[0,2]], weight: 7 },
  { cells: [[0,0],[1,0],[2,0]], weight: 7 },
  { cells: [[0,0],[0,1],[0,2],[0,3]], weight: 5 },
  { cells: [[0,0],[1,0],[2,0],[3,0]], weight: 5 },
  { cells: [[0,0],[0,1],[0,2],[0,3],[0,4]], weight: 3 },
  { cells: [[0,0],[1,0],[2,0],[3,0],[4,0]], weight: 3 },
  { cells: [[0,0],[0,1],[1,0],[1,1]], weight: 8 },
  { cells: [[0,0],[0,1],[0,2],[1,0],[1,1],[1,2]], weight: 4 },
  { cells: [[0,0],[0,1],[1,0],[1,1],[2,0],[2,1]], weight: 4 },
  { cells: [[0,0],[0,1],[0,2],[1,0],[1,1],[1,2],[2,0],[2,1],[2,2]], weight: 3 },
  { cells: [[0,0],[1,0],[1,1]], weight: 5 },
  { cells: [[0,1],[1,0],[1,1]], weight: 5 },
  { cells: [[0,0],[0,1],[1,0]], weight: 5 },
  { cells: [[0,0],[0,1],[1,1]], weight: 5 },
  { cells: [[0,0],[1,0],[2,0],[2,1]], weight: 5 },
  { cells: [[0,1],[1,1],[2,0],[2,1]], weight: 5 },
  { cells: [[0,0],[0,1],[1,0],[2,0]], weight: 5 },
  { cells: [[0,0],[0,1],[1,1],[2,1]], weight: 5 },
  { cells: [[0,0],[1,0],[1,1],[1,2]], weight: 5 },
  { cells: [[0,2],[1,0],[1,1],[1,2]], weight: 5 },
  { cells: [[0,0],[0,1],[0,2],[1,0]], weight: 5 },
  { cells: [[0,0],[0,1],[0,2],[1,2]], weight: 5 },
  { cells: [[0,0],[0,1],[0,2],[1,1]], weight: 5 },
  { cells: [[0,1],[1,0],[1,1],[1,2]], weight: 5 },
  { cells: [[0,0],[1,0],[2,0],[1,1]], weight: 5 },
  { cells: [[0,1],[1,0],[1,1],[2,1]], weight: 5 },
  { cells: [[0,0],[0,1],[1,1],[1,2]], weight: 4 },
  { cells: [[0,1],[0,2],[1,0],[1,1]], weight: 4 },
  { cells: [[0,0],[1,0],[1,1],[2,1]], weight: 4 },
  { cells: [[0,1],[1,0],[1,1],[2,0]], weight: 4 },
  { cells: [[0,0],[1,0],[2,0],[2,1],[2,2]], weight: 3 },
  { cells: [[0,2],[1,2],[2,0],[2,1],[2,2]], weight: 3 },
  { cells: [[0,0],[0,1],[0,2],[1,0],[2,0]], weight: 3 },
  { cells: [[0,0],[0,1],[0,2],[1,2],[2,2]], weight: 3 }
];

class SoundFX {
  constructor() {
    this.muted = false;
    this.ctx = null;
  }
  ensureCtx() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }
  tone(freq, duration, type = 'sine', vol = 0.12, delay = 0) {
    if (this.muted) return;
    this.ensureCtx();
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }
  pickup() { this.tone(360, 0.06, 'triangle', 0.08); }
  place() { this.tone(240, 0.09, 'sine', 0.14); this.tone(320, 0.07, 'triangle', 0.08, 0.03); }
  clear(combo) {
    const base = 440 + Math.min(combo, 6) * 55;
    this.tone(base, 0.14, 'triangle', 0.14, 0);
    this.tone(base * 1.25, 0.16, 'triangle', 0.14, 0.06);
    this.tone(base * 1.5, 0.22, 'sine', 0.15, 0.12);
  }
  gameOver() {
    this.tone(300, 0.18, 'sawtooth', 0.08, 0);
    this.tone(220, 0.22, 'sawtooth', 0.08, 0.16);
    this.tone(160, 0.35, 'sawtooth', 0.08, 0.34);
  }
}

const sfx = new SoundFX();
const boardEl = document.getElementById('board');
const boardWrapEl = document.querySelector('.board-wrap');
const trayEl = document.getElementById('tray');
const dragLayerEl = document.getElementById('drag-layer');
const floatingLayerEl = document.getElementById('floating-layer');
const scoreEl = document.getElementById('score');
const bestScoreEl = document.getElementById('best-score');
const comboTextEl = document.getElementById('combo-text');
const soundBtn = document.getElementById('sound-btn');
const restartBtn = document.getElementById('restart-btn');
const overlayEl = document.getElementById('gameover-overlay');
const finalScoreEl = document.getElementById('final-score');
const finalBestEl = document.getElementById('final-best');
const newRecordBadge = document.getElementById('new-record-badge');
const playAgainBtn = document.getElementById('play-again-btn');
const fxCanvas = document.getElementById('fx-canvas');
const fxCtx = fxCanvas.getContext('2d');

let grid = [];
let cellEls = [];
let trayPieces = [null, null, null];
let score = 0;
let displayedScore = 0;
let bestScore = Number(localStorage.getItem(STORAGE_BEST_KEY) || 0);
let combo = 0;
let movesSinceClear = 0;
let isGameOver = false;
let isNewRecord = false;
let dragState = null;
let particles = [];

function createEmptyGrid() {
  return Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));
}
function getShapeBounds(cells) {
  let maxR = 0, maxC = 0;
  for (const [r, c] of cells) {
    if (r > maxR) maxR = r;
    if (c > maxC) maxC = c;
  }
  return { rows: maxR + 1, cols: maxC + 1 };
}
function pickRandomShape() {
  const totalWeight = SHAPES.reduce((s, x) => s + x.weight, 0);
  let r = Math.random() * totalWeight;
  for (const s of SHAPES) {
    r -= s.weight;
    if (r <= 0) return s.cells;
  }
  return SHAPES[0].cells;
}
function makePiece(cells = null) {
  const shapeCells = cells || pickRandomShape();
  const { rows, cols } = getShapeBounds(shapeCells);
  const color = COLORS[Math.floor(Math.random() * COLORS.length)];
  return { cells: shapeCells, rows, cols, color };
}
function canPlace(piece, startR, startC) {
  for (const [dr, dc] of piece.cells) {
    const r = startR + dr;
    const c = startC + dc;
    if (r < 0 || r >= GRID_SIZE || c < 0 || c >= GRID_SIZE) return false;
    if (grid[r][c] !== null) return false;
  }
  return true;
}
function hasAnyValidMove(piece) {
  if (!piece) return false;
  for (let r = 0; r <= GRID_SIZE - piece.rows; r++) {
    for (let c = 0; c <= GRID_SIZE - piece.cols; c++) {
      if (canPlace(piece, r, c)) return true;
    }
  }
  return false;
}
function spawnTray() {
  const batch = [makePiece(), makePiece(), makePiece()];
  if (!batch.some(hasAnyValidMove)) {
    const fitShapes = SHAPES.filter(s => {
      const b = getShapeBounds(s.cells);
      return hasAnyValidMove({ cells: s.cells, rows: b.rows, cols: b.cols });
    });
    if (fitShapes.length > 0) {
      const pick = fitShapes[Math.floor(Math.random() * fitShapes.length)];
      batch[Math.floor(Math.random() * 3)] = makePiece(pick.cells);
    }
  }
  trayPieces = batch;
  renderTray();
}

function initBoardDOM() {
  boardEl.innerHTML = '';
  cellEls = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    const row = [];
    for (let c = 0; c < GRID_SIZE; c++) {
      const el = document.createElement('div');
      el.className = 'cell';
      el.dataset.r = r;
      el.dataset.c = c;
      boardEl.appendChild(el);
      row.push(el);
    }
    cellEls.push(row);
  }
  resizeCanvas();
}
function resizeCanvas() {
  const rect = boardWrapEl.getBoundingClientRect();
  fxCanvas.width = rect.width;
  fxCanvas.height = rect.height;
}
function renderBoard() {
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const el = cellEls[r][c];
      const color = grid[r][c];
      el.classList.remove('ghost', 'will-clear');
      if (color) {
        el.classList.add('filled');
        el.style.backgroundColor = color;
        el.style.color = color;
      } else {
        el.classList.remove('filled');
        el.style.backgroundColor = '';
        el.style.color = '';
      }
    }
  }
}
function renderTray() {
  trayEl.innerHTML = '';
  trayPieces.forEach((piece, idx) => {
    const slot = document.createElement('div');
    slot.className = 'tray-slot';
    if (piece) {
      const playable = hasAnyValidMove(piece);
      const preview = document.createElement('div');
      preview.className = 'piece-preview' + (playable ? '' : ' disabled');
      const unitSize = piece.rows >= 4 || piece.cols >= 4 ? 17 : piece.rows === 3 || piece.cols === 3 ? 21 : 24;
      preview.style.gridTemplateColumns = `repeat(${piece.cols}, ${unitSize}px)`;
      preview.style.gridTemplateRows = `repeat(${piece.rows}, ${unitSize}px)`;
      const occupied = new Set(piece.cells.map(([r, c]) => `${r},${c}`));
      for (let r = 0; r < piece.rows; r++) {
        for (let c = 0; c < piece.cols; c++) {
          const cell = document.createElement('div');
          if (occupied.has(`${r},${c}`)) {
            cell.className = 'block-unit';
            cell.style.backgroundColor = piece.color;
          }
          preview.appendChild(cell);
        }
      }
      if (playable) {
        slot.classList.add('playable');
        slot.addEventListener('pointerdown', (e) => startDrag(e, idx, preview));
      }
      slot.appendChild(preview);
    }
    trayEl.appendChild(slot);
  });
}

function updateScoreUI() {
  scoreEl.textContent = displayedScore.toLocaleString('vi-VN');
  bestScoreEl.textContent = bestScore.toLocaleString('vi-VN');
  comboTextEl.textContent = combo >= 2 ? `COMBO x${combo} (${(1 + (combo - 1) * 0.5).toFixed(1)}x)` : '';
}
function animateScoreCounter() {
  if (displayedScore < score) {
    const step = Math.max(1, Math.ceil((score - displayedScore) / 8));
    displayedScore = Math.min(score, displayedScore + step);
    scoreEl.textContent = displayedScore.toLocaleString('vi-VN');
  }
}
function addScore(points) {
  score += points;
  if (score > bestScore) {
    bestScore = score;
    isNewRecord = true;
    localStorage.setItem(STORAGE_BEST_KEY, String(bestScore));
  }
  updateScoreUI();
}
function spawnFloatText(text, isSub = false, offsetY = 0) {
  const el = document.createElement('div');
  el.className = 'float-text' + (isSub ? ' sub' : '');
  el.textContent = text;
  el.style.top = `calc(50% + ${offsetY}px)`;
  floatingLayerEl.appendChild(el);
  el.addEventListener('animationend', () => el.remove());
}
function spawnParticlesForCell(r, c, color) {
  const wrapRect = boardWrapEl.getBoundingClientRect();
  const cellRect = cellEls[r][c].getBoundingClientRect();
  const cx = cellRect.left - wrapRect.left + cellRect.width / 2;
  const cy = cellRect.top - wrapRect.top + cellRect.height / 2;
  for (let i = 0; i < 6; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.6 + Math.random() * 3.8;
    particles.push({
      x: cx,
      y: cy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1.2,
      size: 4 + Math.random() * 5,
      color,
      life: 1
    });
  }
}
function animateParticles() {
  if (particles.length > 0) {
    fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.16;
      p.life -= 0.035;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      fxCtx.globalAlpha = p.life;
      fxCtx.fillStyle = p.color;
      fxCtx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    fxCtx.globalAlpha = 1;
  } else {
    fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
  }
  animateScoreCounter();
  requestAnimationFrame(animateParticles);
}

function getPreviewLines(piece, startR, startC) {
  const tempFilled = new Set(piece.cells.map(([dr, dc]) => `${startR + dr},${startC + dc}`));
  const fullRows = [];
  const fullCols = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    let full = true;
    for (let c = 0; c < GRID_SIZE; c++) {
      if (grid[r][c] === null && !tempFilled.has(`${r},${c}`)) { full = false; break; }
    }
    if (full) fullRows.push(r);
  }
  for (let c = 0; c < GRID_SIZE; c++) {
    let full = true;
    for (let r = 0; r < GRID_SIZE; r++) {
      if (grid[r][c] === null && !tempFilled.has(`${r},${c}`)) { full = false; break; }
    }
    if (full) fullCols.push(c);
  }
  return { fullRows, fullCols };
}
function clearGhost() {
  renderBoard();
}
function showGhost(piece, startR, startC) {
  renderBoard();
  for (const [dr, dc] of piece.cells) {
    const el = cellEls[startR + dr][startC + dc];
    el.classList.add('ghost');
    el.style.backgroundColor = piece.color;
  }
  const { fullRows, fullCols } = getPreviewLines(piece, startR, startC);
  for (const r of fullRows) {
    for (let c = 0; c < GRID_SIZE; c++) {
      cellEls[r][c].classList.add('will-clear');
      cellEls[r][c].style.color = piece.color;
    }
  }
  for (const c of fullCols) {
    for (let r = 0; r < GRID_SIZE; r++) {
      cellEls[r][c].classList.add('will-clear');
      cellEls[r][c].style.color = piece.color;
    }
  }
}

function findSnapTarget(clientX, clientY, piece) {
  const boardRect = boardEl.getBoundingClientRect();
  const cellStep = (boardRect.width + 4) / GRID_SIZE;
  const pieceW = piece.cols * cellStep;
  const pieceH = piece.rows * cellStep;
  const exactC = (clientX - pieceW / 2 - boardRect.left) / cellStep;
  const exactR = (clientY - pieceH / 2 - boardRect.top) / cellStep;
  const baseR = Math.round(exactR);
  const baseC = Math.round(exactC);
  if (canPlace(piece, baseR, baseC)) return { r: baseR, c: baseC };
  let best = null;
  let bestDist = 0.92;
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = baseR + dr;
      const nc = baseC + dc;
      if (!canPlace(piece, nr, nc)) continue;
      const dist = Math.hypot(nr - exactR, nc - exactC);
      if (dist < bestDist) {
        bestDist = dist;
        best = { r: nr, c: nc };
      }
    }
  }
  return best;
}
function startDrag(e, idx, sourceEl) {
  if (isGameOver || dragState) return;
  const piece = trayPieces[idx];
  if (!piece) return;
  e.preventDefault();
  sfx.pickup();
  const isTouch = e.pointerType === 'touch';
  const yOffset = isTouch ? -64 : 0;
  const ghostEl = document.createElement('div');
  ghostEl.className = 'drag-piece';
  ghostEl.style.gridTemplateColumns = `repeat(${piece.cols}, var(--cell-size))`;
  ghostEl.style.gridTemplateRows = `repeat(${piece.rows}, var(--cell-size))`;
  const occupied = new Set(piece.cells.map(([r, c]) => `${r},${c}`));
  for (let r = 0; r < piece.rows; r++) {
    for (let c = 0; c < piece.cols; c++) {
      const cell = document.createElement('div');
      if (occupied.has(`${r},${c}`)) {
        cell.className = 'block-unit';
        cell.style.backgroundColor = piece.color;
      }
      ghostEl.appendChild(cell);
    }
  }
  dragLayerEl.innerHTML = '';
  dragLayerEl.appendChild(ghostEl);
  sourceEl.classList.add('dragging-source');
  dragState = { idx, piece, sourceEl, ghostEl, yOffset, target: null };
  moveDrag(e.clientX, e.clientY);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
}
function moveDrag(clientX, clientY) {
  if (!dragState) return;
  const x = clientX;
  const y = clientY + dragState.yOffset;
  dragState.ghostEl.style.left = `${x}px`;
  dragState.ghostEl.style.top = `${y}px`;
  const snap = findSnapTarget(x, y, dragState.piece);
  if (snap) {
    if (!dragState.target || dragState.target.r !== snap.r || dragState.target.c !== snap.c) {
      dragState.target = snap;
      showGhost(dragState.piece, snap.r, snap.c);
    }
  } else if (dragState.target !== null) {
    dragState.target = null;
    clearGhost();
  }
}
function onPointerMove(e) {
  moveDrag(e.clientX, e.clientY);
}
function onPointerUp() {
  if (!dragState) return;
  window.removeEventListener('pointermove', onPointerMove);
  window.removeEventListener('pointerup', onPointerUp);
  window.removeEventListener('pointercancel', onPointerUp);
  const { idx, piece, sourceEl, target } = dragState;
  dragLayerEl.innerHTML = '';
  dragState = null;
  if (target && canPlace(piece, target.r, target.c)) {
    placePiece(idx, piece, target.r, target.c);
  } else {
    sourceEl.classList.remove('dragging-source');
    clearGhost();
  }
}

function placePiece(idx, piece, startR, startC) {
  for (const [dr, dc] of piece.cells) {
    const r = startR + dr;
    const c = startC + dc;
    grid[r][c] = piece.color;
    const el = cellEls[r][c];
    el.classList.remove('clearing', 'pop-in');
    void el.offsetWidth;
    el.classList.add('pop-in');
  }
  trayPieces[idx] = null;
  sfx.place();
  addScore(piece.cells.length * 10);
  renderBoard();
  const cleared = checkAndClearLines();
  if (cleared === 0) {
    movesSinceClear++;
    if (movesSinceClear >= 3) combo = 0;
    updateScoreUI();
  }
  if (trayPieces.every(p => p === null)) {
    spawnTray();
  } else {
    renderTray();
  }
  checkGameOver();
}
function checkAndClearLines() {
  const fullRows = [];
  const fullCols = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    if (grid[r].every(cell => cell !== null)) fullRows.push(r);
  }
  for (let c = 0; c < GRID_SIZE; c++) {
    let full = true;
    for (let r = 0; r < GRID_SIZE; r++) {
      if (grid[r][c] === null) { full = false; break; }
    }
    if (full) fullCols.push(c);
  }
  const totalLines = fullRows.length + fullCols.length;
  if (totalLines === 0) return 0;
  combo++;
  movesSinceClear = 0;
  const toClear = new Set();
  for (const r of fullRows) {
    for (let c = 0; c < GRID_SIZE; c++) toClear.add(`${r},${c}`);
  }
  for (const c of fullCols) {
    for (let r = 0; r < GRID_SIZE; r++) toClear.add(`${r},${c}`);
  }
  toClear.forEach(key => {
    const [r, c] = key.split(',').map(Number);
    const color = grid[r][c];
    spawnParticlesForCell(r, c, color);
    cellEls[r][c].classList.add('clearing');
    grid[r][c] = null;
  });
  setTimeout(() => {
    toClear.forEach(key => {
      const [r, c] = key.split(',').map(Number);
      cellEls[r][c].classList.remove('clearing');
    });
    if (!dragState) renderBoard();
  }, 240);
  const lineBase = totalLines * (totalLines + 1) * 50;
  const comboMultiplier = 1 + (combo - 1) * 0.5;
  let totalGain = Math.round(lineBase * comboMultiplier);
  const isBoardEmpty = grid.every(row => row.every(cell => cell === null));
  if (isBoardEmpty) totalGain += 1500;
  addScore(totalGain);
  sfx.clear(combo);
  if (totalLines >= 2 || combo >= 2) {
    boardWrapEl.classList.remove('shake');
    void boardWrapEl.offsetWidth;
    boardWrapEl.classList.add('shake');
  }
  spawnFloatText(`+${totalGain.toLocaleString('vi-VN')}`, false, 0);
  if (isBoardEmpty) {
    spawnFloatText('ALL CLEAR! +1.500', true, -34);
  } else if (totalLines >= 3) {
    spawnFloatText('UNBELIEVABLE!', true, -34);
  } else if (totalLines === 2) {
    spawnFloatText('GREAT!', true, -34);
  } else if (combo >= 2) {
    spawnFloatText(`COMBO x${combo}!`, true, -34);
  }
  return totalLines;
}
function checkGameOver() {
  const remaining = trayPieces.filter(Boolean);
  if (remaining.length === 0) return;
  const canContinue = remaining.some(hasAnyValidMove);
  if (!canContinue) {
    isGameOver = true;
    sfx.gameOver();
    finalScoreEl.textContent = score.toLocaleString('vi-VN');
    finalBestEl.textContent = bestScore.toLocaleString('vi-VN');
    newRecordBadge.classList.toggle('hidden', !isNewRecord);
    setTimeout(() => overlayEl.classList.remove('hidden'), 320);
  }
}

function resetGame() {
  grid = createEmptyGrid();
  score = 0;
  displayedScore = 0;
  combo = 0;
  movesSinceClear = 0;
  isGameOver = false;
  isNewRecord = false;
  overlayEl.classList.add('hidden');
  renderBoard();
  spawnTray();
  updateScoreUI();
}

soundBtn.addEventListener('click', () => {
  sfx.muted = !sfx.muted;
  soundBtn.textContent = sfx.muted ? '🔇' : '🔊';
});
restartBtn.addEventListener('click', resetGame);
playAgainBtn.addEventListener('click', resetGame);
window.addEventListener('resize', resizeCanvas);
window.addEventListener('keydown', (e) => {
  if (e.key === 'r' || e.key === 'R') resetGame();
  if (e.key === 'm' || e.key === 'M') soundBtn.click();
});

initBoardDOM();
resetGame();
requestAnimationFrame(animateParticles);
