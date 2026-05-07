/* =========================================================================
   OLED FACE LAB — 128x64 Robot Expression Designer
   Pixel-perfect editor with frame animation and Arduino code export.
   ========================================================================= */

const W = 128, H = 64;
const SCALE = 8; // editor displays at 8× = 1024×512
const DEFAULT_DURATION = 167; // ms (≈ 6 fps) — must be declared before `state`

// ----- State -----
const state = {
  frames: [createBlankFrame()],
  current: 0,
  tool: 'pen',
  symmetry: false,
  drawing: false,
  startPos: null,
  lastPos: null,
  shapePreview: null, // pixels[][] for line/rect/ellipse preview
  armedPreset: null, // {category, key, bitmap, w, h}
  selection: null, // {x0, y0, x1, y1} sorted (top-left to bottom-right) — region for "save as user preset"
  selectionPreview: null, // {x0, y0, x1, y1} during drag (NOT sorted)
  hoverPos: null,
  selection: null, // {x0, y0, x1, y1} — committed rectangular selection in pixel coords
  selectPreview: null, // {x0, y0, x1, y1} — live preview while dragging select tool
  history: [], // stack of {frameIdx, pixels}
  historyFuture: [],
  onionSkin: false,
  animPlaying: false,
  animFrame: 0,
  animTimer: null,
  defaultDuration: DEFAULT_DURATION,
  presetCategory: 'eyes',
};

function createBlankFrame(duration = DEFAULT_DURATION) {
  return {
    pixels: Array.from({length: H}, () => new Uint8Array(W)),
    duration,
  };
}
function cloneFrame(f) {
  return {
    pixels: f.pixels.map(row => new Uint8Array(row)),
    duration: f.duration ?? DEFAULT_DURATION,
  };
}
function currentFrame() { return state.frames[state.current]; }

/* =========================================================================
   PRESETS — bitmap stamps for face features
   '#' = on, '.' = off
   ========================================================================= */

function parseStamp(str) {
  const lines = str.trim().split('\n').map(l => l.replace(/\s/g, ''));
  const h = lines.length;
  const w = Math.max(...lines.map(l => l.length));
  const bits = [];
  for (let y = 0; y < h; y++) {
    const row = new Uint8Array(w);
    for (let x = 0; x < (lines[y]||'').length; x++) {
      row[x] = lines[y][x] === '#' ? 1 : 0;
    }
    bits.push(row);
  }
  return { w, h, bits };
}

const PRESETS = {
  eyes: {
    '원형_큰': parseStamp(`
      ..######..
      .########.
      ##########
      ##########
      ##########
      ##########
      ##########
      ##########
      .########.
      ..######..
    `),
    '원형_보통': parseStamp(`
      .####.
      ######
      ######
      ######
      ######
      .####.
    `),
    '원형_작은': parseStamp(`
      .##.
      ####
      ####
      .##.
    `),
    '사각': parseStamp(`
      ########
      ########
      ########
      ########
      ########
      ########
    `),
    '둥근사각': parseStamp(`
      .######.
      ########
      ########
      ########
      ########
      .######.
    `),
    '세로_긴': parseStamp(`
      .####.
      ######
      ######
      ######
      ######
      ######
      ######
      ######
      .####.
    `),
    '감은눈_웃음': parseStamp(`
      .#....#.
      ..#..#..
      ...##...
    `),
    '감은눈_위로': parseStamp(`
      ...##...
      ..#..#..
      .#....#.
    `),
    '감은눈_직선': parseStamp(`
      ########
    `),
    '졸린눈': parseStamp(`
      ########
      ########
      ........
      ........
    `),
    '윙크_왼쪽': parseStamp(`
      .#....#.
      ..#..#..
      ...##...
    `),
    '하트': parseStamp(`
      .##..##.
      ########
      ########
      .######.
      ..####..
      ...##...
    `),
    'X자': parseStamp(`
      #......#
      .#....#.
      ..#..#..
      ...##...
      ...##...
      ..#..#..
      .#....#.
      #......#
    `),
    '놀람': parseStamp(`
      ..####..
      .######.
      ########
      ##.##.##
      ##.##.##
      ########
      .######.
      ..####..
    `),
    '동공_점': parseStamp(`
      .######.
      ########
      ##.##.##
      ##.##.##
      ########
      .######.
    `),
    '째려보기': parseStamp(`
      ........
      .######.
      ########
      ########
    `),
    '_>': parseStamp(`
      #.....
      .#....
      ..#...
      ...#..
      ..#...
      .#....
      #.....
    `),
    '나선': parseStamp(`
      .######.
      #......#
      #.####.#
      #.#..#.#
      #.####.#
      #......#
      .######.
    `),
    '열린눈': parseStamp(`
      .######.
      #......#
      #..##..#
      #..##..#
      #......#
      .######.
    `),
  },

  mouths: {
    '미소_작은': parseStamp(`
      #........#
      .########.
    `),
    '미소_큰': parseStamp(`
      #..........#
      .##........##
      ..############
      ...##########.
    `),
    '웃음_벌린': parseStamp(`
      .##########.
      ############
      ############
      .##########.
      ..########..
    `),
    '직선': parseStamp(`
      ########
    `),
    '슬픔': parseStamp(`
      ..########..
      .##......##.
      ##........##
    `),
    '오므림': parseStamp(`
      .####.
      ######
      .####.
    `),
    '놀람_O': parseStamp(`
      ..####..
      .######.
      ########
      ########
      .######.
      ..####..
    `),
    '히죽': parseStamp(`
      #..........
      .##........
      ..#######..
      ...######..
    `),
    '입_3': parseStamp(`
      .##....##.
      ##.####.##
      ..#....#..
    `),
    '혀': parseStamp(`
      ##########
      ##########
      ...####...
      ...####...
    `),
    '치아': parseStamp(`
      ############
      ##.#.#.#.#.#
      ############
    `),
    '평평': parseStamp(`
      ........
      ########
      ........
    `),
    '튀어나옴': parseStamp(`
      .##.
      ####
      ####
      ####
      .##.
    `),
    '_v_': parseStamp(`
      ##......##
      .##....##.
      ..######..
    `),
    '진지': parseStamp(`
      ........
      ########
      ........
      ........
    `),
    '울음': parseStamp(`
      ..######..
      .########.
      ##########
      ##.####.##
      ##########
      .########.
      ..######..
    `),
  },

  brows: {
    '평_보통': parseStamp(`
      ##########
      ##########
    `),
    '평_두꺼운': parseStamp(`
      ##########
      ##########
      ##########
    `),
    '화남_사선': parseStamp(`
      .........#
      .......###
      .....###..
      ...###....
      .###......
      ###.......
    `),
    '화남_사선_R': parseStamp(`
      #.........
      ###.......
      ..###.....
      ....###...
      ......###.
      .......###
    `),
    '슬픔_사선': parseStamp(`
      ###.......
      .###......
      ...###....
      .....###..
      .......###
    `),
    '슬픔_사선_R': parseStamp(`
      .......###
      ......###.
      ....###...
      ..###.....
      ###.......
    `),
    '놀람_치켜': parseStamp(`
      ..######..
      .########.
    `),
    '점': parseStamp(`
      ##
      ##
    `),
  },

  extras: {
    '볼터치': parseStamp(`
      .##.
      ####
      .##.
    `),    '땀방울': parseStamp(`
      ..#..
      .###.
      .###.
      #####
      .###.
    `),
    '느낌표': parseStamp(`
      ##
      ##
      ##
      ##
      ##
      ..
      ##
    `),
    '물음표': parseStamp(`
      .####.
      ##..##
      ....##
      ..###.
      ..#...
      ......
      ..#...
    `),
    '하트_작': parseStamp(`
      .#.#.
      #####
      .###.
      ..#..
    `),
    '음표': parseStamp(`
      ...##
      ...##
      ...##
      ...##
      ##.##
      ##.##
      ####.
      ##...
    `),
    '별': parseStamp(`
      ...#...
      ...#...
      #######
      .#####.
      .#####.
      ##...##
    `),
    '점선': parseStamp(`
      ##.##.##
    `),
  },

  // User-defined presets — populated at runtime from localStorage
  user: {},
};

const PRESET_LABELS = {
  '원형_큰': '원형 (대)',
  '원형_보통': '원형 (중)',
  '원형_작은': '원형 (소)',
  '사각': '사각',
  '둥근사각': '둥근사각',
  '세로_긴': '세로 긴',
  '감은눈_웃음': '웃음 (^^)',
  '감은눈_위로': '위로 (vv)',
  '감은눈_직선': '직선',
  '졸린눈': '졸린눈',
  '윙크_왼쪽': '윙크',
  '하트': '하트',
  'X자': 'X자',
  '놀람': '놀람',
  '동공_점': '동공',
  '째려보기': '째려',
  '_>': '꺾쇠 >',
  '나선': '나선',
  '열린눈': '열린눈',
  '미소_작은': '미소 (소)',
  '미소_큰': '미소 (대)',
  '웃음_벌린': '웃음',
  '직선': '직선',
  '슬픔': '슬픔',
  '오므림': '오므림',
  '놀람_O': '놀람 (O)',
  '히죽': '히죽',
  '입_3': '입 (3)',
  '혀': '혀',
  '치아': '치아',
  '평평': '평평',
  '튀어나옴': '튀어',
  '_v_': '_v_',
  '진지': '진지',
  '울음': '울음',
  '평_보통': '평 (중)',
  '평_두꺼운': '평 (두꺼움)',
  '화남_사선': '화남 L',
  '화남_사선_R': '화남 R',
  '슬픔_사선': '슬픔 L',
  '슬픔_사선_R': '슬픔 R',
  '놀람_치켜': '놀람',
  '점': '점',
  '볼터치': '볼터치',
  '땀방울': '땀방울',
  '느낌표': '!',
  '물음표': '?',
  '하트_작': '하트 (소)',
  '음표': '♪',
  '별': '별',
  '점선': '점선',
};

/* =========================================================================
   DRAWING PRIMITIVES — operate on a pixel grid (Uint8Array[][])
   ========================================================================= */

function setPx(grid, x, y, v) {
  if (x < 0 || x >= W || y < 0 || y >= H) return;
  grid[y][x] = v ? 1 : 0;
}
function getPx(grid, x, y) {
  if (x < 0 || x >= W || y < 0 || y >= H) return 0;
  return grid[y][x];
}

function drawLine(grid, x0, y0, x1, y1, v) {
  // Bresenham
  x0 = x0|0; y0 = y0|0; x1 = x1|0; y1 = y1|0;
  const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
  const dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  while (true) {
    setPx(grid, x0, y0, v);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

function drawRect(grid, x0, y0, x1, y1, v, filled) {
  const xa = Math.min(x0, x1), xb = Math.max(x0, x1);
  const ya = Math.min(y0, y1), yb = Math.max(y0, y1);
  if (filled) {
    for (let y = ya; y <= yb; y++)
      for (let x = xa; x <= xb; x++)
        setPx(grid, x, y, v);
  } else {
    for (let x = xa; x <= xb; x++) { setPx(grid, x, ya, v); setPx(grid, x, yb, v); }
    for (let y = ya; y <= yb; y++) { setPx(grid, xa, y, v); setPx(grid, xb, y, v); }
  }
}

function drawEllipse(grid, x0, y0, x1, y1, v, filled) {
  const xa = Math.min(x0, x1), xb = Math.max(x0, x1);
  const ya = Math.min(y0, y1), yb = Math.max(y0, y1);
  const rx = (xb - xa) / 2;
  const ry = (yb - ya) / 2;
  const cx = (xa + xb) / 2;
  const cy = (ya + yb) / 2;
  if (rx <= 0 || ry <= 0) {
    setPx(grid, Math.round(cx), Math.round(cy), v);
    return;
  }
  // For each row, compute x extent
  for (let y = ya; y <= yb; y++) {
    const dy = (y - cy) / ry;
    if (Math.abs(dy) > 1) continue;
    const dx = Math.sqrt(1 - dy*dy) * rx;
    const xL = Math.round(cx - dx);
    const xR = Math.round(cx + dx);
    if (filled) {
      for (let x = xL; x <= xR; x++) setPx(grid, x, y, v);
    } else {
      setPx(grid, xL, y, v);
      setPx(grid, xR, y, v);
    }
  }
  if (!filled) {
    // Add top/bottom caps via vertical sweep too
    for (let x = xa; x <= xb; x++) {
      const ddx = (x - cx) / rx;
      if (Math.abs(ddx) > 1) continue;
      const ddy = Math.sqrt(1 - ddx*ddx) * ry;
      setPx(grid, x, Math.round(cy - ddy), v);
      setPx(grid, x, Math.round(cy + ddy), v);
    }
  }
}

function floodFill(grid, sx, sy, v) {
  if (sx < 0 || sx >= W || sy < 0 || sy >= H) return;
  const target = grid[sy][sx];
  if (target === (v ? 1 : 0)) return;
  const stack = [[sx, sy]];
  while (stack.length) {
    const [x, y] = stack.pop();
    if (x < 0 || x >= W || y < 0 || y >= H) continue;
    if (grid[y][x] !== target) continue;
    grid[y][x] = v ? 1 : 0;
    stack.push([x+1,y], [x-1,y], [x,y+1], [x,y-1]);
  }
}

function stampPreset(grid, preset, cx, cy, v=1) {
  const ox = cx - Math.floor(preset.w / 2);
  const oy = cy - Math.floor(preset.h / 2);
  for (let y = 0; y < preset.h; y++) {
    for (let x = 0; x < preset.w; x++) {
      if (preset.bits[y][x]) {
        setPx(grid, ox + x, oy + y, v);
      }
    }
  }
}

function applySymmetric(grid, fn) {
  // Apply fn on a snapshot grid for both left and mirrored side
  fn(grid);
  // The fn already mutates grid; for symmetric draw we need to also draw mirrored.
  // Better: capture changes by diff. For simplicity, we run fn into a temp grid and union it mirrored.
}

/* Symmetric line/etc helpers: instead apply original op then mirrored op */
function mirrorX(x) { return W - 1 - x; }

/* =========================================================================
   RENDERING
   ========================================================================= */

const editorCanvas = document.getElementById('editor-canvas');
const overlayCanvas = document.getElementById('overlay-canvas');
const editorCtx = editorCanvas.getContext('2d');
const overlayCtx = overlayCanvas.getContext('2d');
const preview1xCanvas = document.getElementById('preview-1x');
const preview2xCanvas = document.getElementById('preview-2x');
const preview1xCtx = preview1xCanvas.getContext('2d');
const preview2xCtx = preview2xCanvas.getContext('2d');

editorCtx.imageSmoothingEnabled = false;
overlayCtx.imageSmoothingEnabled = false;
preview1xCtx.imageSmoothingEnabled = false;
preview2xCtx.imageSmoothingEnabled = false;

function renderEditor() {
  // Background grid
  editorCtx.fillStyle = '#06080b';
  editorCtx.fillRect(0, 0, W*SCALE, H*SCALE);

  // Subtle pixel grid
  editorCtx.strokeStyle = 'rgba(245,165,36,0.06)';
  editorCtx.lineWidth = 1;
  editorCtx.beginPath();
  for (let x = 0; x <= W; x++) {
    editorCtx.moveTo(x*SCALE + 0.5, 0);
    editorCtx.lineTo(x*SCALE + 0.5, H*SCALE);
  }
  for (let y = 0; y <= H; y++) {
    editorCtx.moveTo(0, y*SCALE + 0.5);
    editorCtx.lineTo(W*SCALE, y*SCALE + 0.5);
  }
  editorCtx.stroke();

  // Major grid every 8px
  editorCtx.strokeStyle = 'rgba(245,165,36,0.16)';
  editorCtx.beginPath();
  for (let x = 0; x <= W; x += 8) {
    editorCtx.moveTo(x*SCALE + 0.5, 0);
    editorCtx.lineTo(x*SCALE + 0.5, H*SCALE);
  }
  for (let y = 0; y <= H; y += 8) {
    editorCtx.moveTo(0, y*SCALE + 0.5);
    editorCtx.lineTo(W*SCALE, y*SCALE + 0.5);
  }
  editorCtx.stroke();

  // Center symmetry line
  if (state.symmetry) {
    editorCtx.strokeStyle = 'rgba(245,165,36,0.5)';
    editorCtx.setLineDash([4, 4]);
    editorCtx.beginPath();
    editorCtx.moveTo(W*SCALE/2, 0);
    editorCtx.lineTo(W*SCALE/2, H*SCALE);
    editorCtx.stroke();
    editorCtx.setLineDash([]);
  }

  // Onion skin (previous frame, dimmed)
  if (state.onionSkin && state.frames.length > 1) {
    const prev = state.frames[(state.current - 1 + state.frames.length) % state.frames.length];
    editorCtx.fillStyle = 'rgba(245,165,36,0.18)';
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (prev.pixels[y][x]) {
          editorCtx.fillRect(x*SCALE+1, y*SCALE+1, SCALE-1, SCALE-1);
        }
      }
    }
  }

  // Current frame pixels — drawn in OLED-on color
  const grid = currentFrame().pixels;
  editorCtx.fillStyle = '#cfeaf2';
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (grid[y][x]) {
        editorCtx.fillRect(x*SCALE+1, y*SCALE+1, SCALE-1, SCALE-1);
      }
    }
  }

  renderPreviews();
  renderFramesList();
  updateBytes();
}

function renderPreview(ctx, scale) {
  const c = ctx.canvas;
  ctx.fillStyle = '#06080b';
  ctx.fillRect(0, 0, c.width, c.height);
  const grid = currentFrame().pixels;
  ctx.fillStyle = '#cfeaf2';
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (grid[y][x]) ctx.fillRect(x*scale, y*scale, scale, scale);
    }
  }
}

function renderPreviewFrame(ctx, scale, frame) {
  const c = ctx.canvas;
  ctx.fillStyle = '#06080b';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#cfeaf2';
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (frame.pixels[y][x]) ctx.fillRect(x*scale, y*scale, scale, scale);
    }
  }
}

function renderPreviews() {
  if (state.animPlaying) {
    const f = state.frames[state.animFrame];
    renderPreviewFrame(preview1xCtx, 1, f);
    renderPreviewFrame(preview2xCtx, 2, f);
  } else {
    renderPreview(preview1xCtx, 1);
    renderPreview(preview2xCtx, 2);
  }
}

/* Overlay = ghosts, hover indicator, shape preview */
function renderOverlay() {
  overlayCtx.clearRect(0, 0, W*SCALE, H*SCALE);

  // Shape preview (line/rect/ellipse during drag)
  if (state.shapePreview) {
    overlayCtx.fillStyle = 'rgba(245,165,36,0.55)';
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (state.shapePreview[y][x]) {
          overlayCtx.fillRect(x*SCALE+1, y*SCALE+1, SCALE-1, SCALE-1);
        }
      }
    }
  }

  // Preset stamp ghost
  if (state.armedPreset && state.hoverPos) {
    const p = state.armedPreset;
    const cx = state.hoverPos.x;
    const cy = state.hoverPos.y;
    drawGhostStamp(p, cx, cy);
    if (state.symmetry) {
      drawGhostStamp(p, mirrorX(cx), cy);
    }
  }

  // Hover crosshair
  if (state.hoverPos && !state.armedPreset) {
    const {x, y} = state.hoverPos;
    overlayCtx.strokeStyle = 'rgba(245,165,36,0.45)';
    overlayCtx.lineWidth = 1;
    overlayCtx.strokeRect(x*SCALE + 0.5, y*SCALE + 0.5, SCALE-1, SCALE-1);
    if (state.symmetry) {
      const mx = mirrorX(x);
      overlayCtx.strokeStyle = 'rgba(245,165,36,0.25)';
      overlayCtx.strokeRect(mx*SCALE + 0.5, y*SCALE + 0.5, SCALE-1, SCALE-1);
    }
  }

  // Selection marquee (committed selection or in-progress preview)
  const sel = state.selectionPreview || state.selection;
  if (sel) {
    const x0 = Math.min(sel.x0, sel.x1);
    const y0 = Math.min(sel.y0, sel.y1);
    const x1 = Math.max(sel.x0, sel.x1);
    const y1 = Math.max(sel.y0, sel.y1);
    const w = x1 - x0 + 1;
    const h = y1 - y0 + 1;

    // Dashed yellow outline
    overlayCtx.strokeStyle = '#f5a524';
    overlayCtx.lineWidth = 2;
    overlayCtx.setLineDash([6, 4]);
    overlayCtx.strokeRect(
      x0 * SCALE - 1,
      y0 * SCALE - 1,
      w * SCALE + 2,
      h * SCALE + 2
    );
    overlayCtx.setLineDash([]);

    // Size label "WxH" near top-left of selection
    overlayCtx.font = '12px "DM Mono", monospace';
    const label = `${w}×${h}`;
    const labelW = overlayCtx.measureText(label).width + 10;
    const labelH = 16;
    const labelX = x0 * SCALE;
    const labelY = y0 * SCALE - labelH - 2;
    if (labelY >= 0) {
      overlayCtx.fillStyle = '#1a1208';
      overlayCtx.fillRect(labelX, labelY, labelW, labelH);
      overlayCtx.fillStyle = '#f5a524';
      overlayCtx.fillText(label, labelX + 5, labelY + 12);
    } else {
      // Selection touches the top — put label inside
      overlayCtx.fillStyle = 'rgba(26,18,8,0.85)';
      overlayCtx.fillRect(labelX, y0 * SCALE, labelW, labelH);
      overlayCtx.fillStyle = '#f5a524';
      overlayCtx.fillText(label, labelX + 5, y0 * SCALE + 12);
    }
  }
}

function drawGhostStamp(preset, cx, cy) {
  const ox = cx - Math.floor(preset.w / 2);
  const oy = cy - Math.floor(preset.h / 2);
  overlayCtx.fillStyle = 'rgba(245,165,36,0.55)';
  for (let y = 0; y < preset.h; y++) {
    for (let x = 0; x < preset.w; x++) {
      if (preset.bits[y][x]) {
        const px = ox + x, py = oy + y;
        if (px>=0 && px<W && py>=0 && py<H) {
          overlayCtx.fillRect(px*SCALE+1, py*SCALE+1, SCALE-1, SCALE-1);
        }
      }
    }
  }
}

/* =========================================================================
   FRAME LIST UI
   ========================================================================= */
const framesListEl = document.getElementById('frames-list');

function renderFramesList() {
  framesListEl.innerHTML = '';
  state.frames.forEach((f, i) => {
    const card = document.createElement('div');
    card.className = 'frame-card';
    card.draggable = true;
    card.dataset.idx = i;

    const item = document.createElement('div');
    item.className = 'frame-item' + (i === state.current ? ' active' : '');
    item.innerHTML = `<canvas width="128" height="64"></canvas><div class="frame-num">${i+1}</div>`;
    const c = item.querySelector('canvas');
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    renderPreviewFrame(ctx, 1, f);
    item.addEventListener('click', (e) => {
      // Suppress click that fires immediately after a drag end
      if (card.dataset.justDragged === '1') {
        delete card.dataset.justDragged;
        return;
      }
      switchFrame(i);
    });

    const ms = document.createElement('input');
    ms.type = 'number';
    ms.className = 'frame-ms';
    ms.value = f.duration;
    ms.min = 20;
    ms.max = 9999;
    ms.title = `프레임 ${i+1} 재생 시간 (ms) — 약 ${Math.round(1000/f.duration)} fps`;
    ms.addEventListener('change', () => {
      const v = parseInt(ms.value, 10);
      if (!isNaN(v) && v >= 20 && v <= 9999) {
        f.duration = v;
        ms.title = `프레임 ${i+1} 재생 시간 (ms) — 약 ${Math.round(1000/v)} fps`;
      } else {
        ms.value = f.duration;
      }
    });
    ms.addEventListener('click', e => e.stopPropagation());
    ms.addEventListener('keydown', e => e.stopPropagation());
    // Don't start a drag when interacting with the ms input
    ms.addEventListener('mousedown', e => e.stopPropagation());
    ms.draggable = false;

    // ----- Drag-and-drop reorder -----
    card.addEventListener('dragstart', (e) => {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', String(i));
      card.classList.add('dragging');
    });
    card.addEventListener('dragend', () => {
      card.classList.remove('dragging');
      card.dataset.justDragged = '1';
      // Clear any drop indicators
      framesListEl.querySelectorAll('.frame-card').forEach(el => {
        el.classList.remove('drop-before', 'drop-after');
      });
    });
    card.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      const rect = card.getBoundingClientRect();
      const before = (e.clientX - rect.left) < rect.width / 2;
      // Clear indicators on all other cards
      framesListEl.querySelectorAll('.frame-card').forEach(el => {
        if (el !== card) el.classList.remove('drop-before', 'drop-after');
      });
      card.classList.toggle('drop-before', before);
      card.classList.toggle('drop-after', !before);
    });
    card.addEventListener('dragleave', (e) => {
      // Only clear if leaving to outside this card
      if (!card.contains(e.relatedTarget)) {
        card.classList.remove('drop-before', 'drop-after');
      }
    });
    card.addEventListener('drop', (e) => {
      e.preventDefault();
      const fromIdx = parseInt(e.dataTransfer.getData('text/plain'), 10);
      const toIdx = parseInt(card.dataset.idx, 10);
      const rect = card.getBoundingClientRect();
      const before = (e.clientX - rect.left) < rect.width / 2;
      let insertAt = before ? toIdx : toIdx + 1;
      reorderFrame(fromIdx, insertAt);
    });

    card.appendChild(item);
    card.appendChild(ms);
    framesListEl.appendChild(card);
  });
  // Add "+" button
  const add = document.createElement('button');
  add.className = 'frame-add';
  add.textContent = '+';
  add.title = '새 프레임';
  add.addEventListener('click', () => {
    pushHistory();
    state.frames.push(createBlankFrame(state.defaultDuration));
    state.current = state.frames.length - 1;
    renderEditor();
  });
  framesListEl.appendChild(add);
  document.getElementById('frame-count').textContent = state.frames.length;
}

function reorderFrame(fromIdx, insertAt) {
  if (isNaN(fromIdx) || isNaN(insertAt)) return;
  // Adjust insertAt if removing fromIdx shifts indices
  let target = insertAt;
  if (fromIdx < insertAt) target -= 1;
  if (target === fromIdx) return; // no-op
  if (fromIdx < 0 || fromIdx >= state.frames.length) return;
  pushHistory();
  const [moved] = state.frames.splice(fromIdx, 1);
  state.frames.splice(target, 0, moved);
  // Keep the same current frame focused, even though its index moved
  if (state.current === fromIdx) {
    state.current = target;
  } else if (fromIdx < state.current && target >= state.current) {
    state.current -= 1;
  } else if (fromIdx > state.current && target <= state.current) {
    state.current += 1;
  }
  renderEditor();
}

function switchFrame(i) {
  state.current = i;
  renderEditor();
}

/* =========================================================================
   PRESET PANEL UI
   ========================================================================= */
const presetGrid = document.getElementById('preset-grid');
const USER_PRESETS_KEY = 'oledFaceLab.userPresets';
const USER_PRESETS_FILE = 'presets.json';

/* Tauri detection — when the app is wrapped in Tauri, window.__TAURI__ exists
   and we use the native filesystem. Otherwise (e.g. running the bare HTML in
   a browser for dev/testing), we fall back to localStorage. */
const isTauri = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

/* Tauri exposes plugin APIs as globals when `withGlobalTauri: true` is set.
   We use these instead of bare imports so no bundler is needed. */
function tauriFs() { return window.__TAURI__?.fs; }
function tauriPath() { return window.__TAURI__?.path; }
function tauriEvent() { return window.__TAURI__?.event; }
function tauriCore() { return window.__TAURI__?.core; }

/* Serialize PRESETS.user to a JSON-safe shape:
   { name: { w, h, rows: ["010", "111", ...] } } */
function serializeUserPresets() {
  const out = {};
  for (const name in PRESETS.user) {
    const p = PRESETS.user[name];
    const rows = [];
    for (let y = 0; y < p.h; y++) {
      let s = '';
      for (let x = 0; x < p.w; x++) s += p.bits[y][x] ? '1' : '0';
      rows.push(s);
    }
    out[name] = { w: p.w, h: p.h, rows };
  }
  return out;
}

function deserializeUserPresetsInto(data) {
  for (const name in data) {
    const d = data[name];
    const bits = d.rows.map(row => {
      const arr = new Uint8Array(d.w);
      for (let x = 0; x < d.w; x++) arr[x] = row[x] === '1' ? 1 : 0;
      return arr;
    });
    PRESETS.user[name] = { w: d.w, h: d.h, bits };
  }
}

/* Persist user presets to disk (Tauri) or localStorage (browser fallback).
   Fire-and-forget: callers don't need to await. */
async function saveUserPresets() {
  const data = serializeUserPresets();
  const json = JSON.stringify(data, null, 2);

  if (isTauri) {
    try {
      const fs = tauriFs();
      // Make sure the dir exists first.
      try {
        await fs.mkdir('', { baseDir: fs.BaseDirectory.AppData, recursive: true });
      } catch (_) { /* already exists */ }
      await fs.writeTextFile(USER_PRESETS_FILE, json, { baseDir: fs.BaseDirectory.AppData });
    } catch (err) {
      console.error('Tauri save failed:', err);
      showToast('프리셋 저장 실패: ' + err);
    }
  } else {
    try {
      localStorage.setItem(USER_PRESETS_KEY, json);
    } catch (err) {
      console.warn('localStorage save failed:', err);
    }
  }
}

async function loadUserPresets() {
  if (isTauri) {
    try {
      const fs = tauriFs();
      const exists = await fs.exists(USER_PRESETS_FILE, { baseDir: fs.BaseDirectory.AppData });
      if (!exists) return;
      const raw = await fs.readTextFile(USER_PRESETS_FILE, { baseDir: fs.BaseDirectory.AppData });
      const data = JSON.parse(raw);
      deserializeUserPresetsInto(data);
    } catch (err) {
      console.error('Tauri load failed:', err);
    }
  } else {
    try {
      const raw = localStorage.getItem(USER_PRESETS_KEY);
      if (!raw) return;
      deserializeUserPresetsInto(JSON.parse(raw));
    } catch (err) {
      console.warn('localStorage load failed:', err);
    }
  }
}

/* Where are the presets stored? Used by the Help menu. */
async function getUserPresetsPath() {
  if (!isTauri) return '(브라우저 localStorage)';
  try {
    const path = tauriPath();
    const dir = await path.appDataDir();
    return `${dir}/${USER_PRESETS_FILE}`;
  } catch (err) {
    return '(경로 확인 실패)';
  }
}

/* Extract a stamp { w, h, bits } from the user's selected region.
   Returns null if there is no selection. */
function extractStampFromSelection() {
  if (!state.selection) return null;
  const { x0, y0, x1, y1 } = state.selection;
  const grid = currentFrame().pixels;
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  const bits = [];
  for (let y = 0; y < h; y++) {
    const row = new Uint8Array(w);
    for (let x = 0; x < w; x++) {
      row[x] = grid[y0 + y][x0 + x];
    }
    bits.push(row);
  }
  return { w, h, bits };
}

function uniqueUserPresetName(base) {
  if (!PRESETS.user[base]) return base;
  let i = 2;
  while (PRESETS.user[`${base} ${i}`]) i++;
  return `${base} ${i}`;
}

function addUserPreset(name, stamp) {
  PRESETS.user[name] = stamp;
  saveUserPresets();
}

function deleteUserPreset(name) {
  delete PRESETS.user[name];
  // If the deleted one was armed, unarm it
  if (state.armedPreset && state.armedPreset.category === 'user' && state.armedPreset.key === name) {
    state.armedPreset = null;
  }
  saveUserPresets();
}

function renderPresets() {
  presetGrid.innerHTML = '';
  const cat = state.presetCategory;
  const items = PRESETS[cat];
  const isUserCat = cat === 'user';

  // For the user category, always show the "+ add" tile first
  if (isUserCat) {
    const addTile = document.createElement('button');
    addTile.className = 'preset-add-tile';
    const hasSel = !!state.selection;
    if (!hasSel) addTile.classList.add('disabled');
    addTile.title = hasSel
      ? '선택 영역을 새 프리셋으로 저장'
      : '먼저 [영역 선택] 도구(S)로 캔버스에서 사각형 영역을 드래그한 후 클릭하세요';
    if (hasSel) {
      const { x0, y0, x1, y1 } = state.selection;
      const w = x1 - x0 + 1, h = y1 - y0 + 1;
      addTile.innerHTML = `<div class="plus">+</div><div>선택 영역 저장</div><div class="hint">${w}×${h}</div>`;
    } else {
      addTile.innerHTML = `<div class="plus">+</div><div>선택 영역 저장</div><div class="hint">영역 선택 필요</div>`;
    }
    addTile.addEventListener('click', captureCurrentAsPreset);
    presetGrid.appendChild(addTile);
  }

  const keys = Object.keys(items);
  if (isUserCat && keys.length === 0) {
    const msg = document.createElement('div');
    msg.className = 'preset-empty-msg';
    msg.innerHTML = `저장된 프리셋이 없습니다.<br>1) 캔버스에 그림 그리기<br>2) [영역 선택] 도구(S)로 영역 지정<br>3) 위쪽 + 타일 클릭`;
    presetGrid.appendChild(msg);
    return;
  }

  for (const key of keys) {
    const preset = items[key];
    const div = document.createElement('div');
    div.className = 'preset-item';
    div.dataset.key = key;
    div.dataset.cat = cat;
    const displayName = isUserCat ? key : (PRESET_LABELS[key] || key);
    div.title = isUserCat
      ? `${displayName}\n(더블클릭으로 이름 변경)`
      : displayName;
    div.innerHTML = `<canvas></canvas><div class="preset-name">${escapeHtml(displayName)}</div>`;
    const c = div.querySelector('canvas');
    c.width = preset.w;
    c.height = preset.h;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#06080b';
    ctx.fillRect(0, 0, preset.w, preset.h);
    ctx.fillStyle = '#cfeaf2';
    for (let y = 0; y < preset.h; y++)
      for (let x = 0; x < preset.w; x++)
        if (preset.bits[y][x]) ctx.fillRect(x, y, 1, 1);

    if (state.armedPreset && state.armedPreset.key === key && state.armedPreset.category === cat) {
      div.classList.add('armed');
    }

    div.addEventListener('click', () => {
      if (state.armedPreset && state.armedPreset.key === key && state.armedPreset.category === cat) {
        state.armedPreset = null;
      } else {
        state.armedPreset = { key, category: cat, ...preset };
      }
      renderPresets();
      renderOverlay();
    });

    if (isUserCat) {
      // Delete button (X) — appears on hover
      const delBtn = document.createElement('button');
      delBtn.className = 'preset-delete';
      delBtn.textContent = '×';
      delBtn.title = `"${displayName}" 삭제`;
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (!confirm(`프리셋 "${displayName}"을(를) 삭제할까요?`)) return;
        deleteUserPreset(key);
        renderPresets();
        renderOverlay();
        showToast(`프리셋 "${displayName}" 삭제됨`);
      });
      div.appendChild(delBtn);

      // Double-click to rename
      div.addEventListener('dblclick', (e) => {
        e.stopPropagation();
        const newName = prompt('새 이름:', key);
        if (!newName || newName === key) return;
        if (PRESETS.user[newName]) {
          showToast('이미 같은 이름의 프리셋이 있습니다');
          return;
        }
        // Rename: preserve order by rebuilding
        const old = PRESETS.user;
        const rebuilt = {};
        for (const k of Object.keys(old)) {
          rebuilt[k === key ? newName : k] = old[k];
        }
        PRESETS.user = rebuilt;
        if (state.armedPreset && state.armedPreset.category === 'user' && state.armedPreset.key === key) {
          state.armedPreset.key = newName;
        }
        saveUserPresets();
        renderPresets();
      });
    }

    presetGrid.appendChild(div);
  }
}

function captureCurrentAsPreset() {
  if (!state.selection) {
    showToast('먼저 [영역 선택] 도구(S)로 저장할 영역을 지정하세요');
    // Auto-switch to select tool to make the workflow obvious
    if (state.tool !== 'select') setTool('select');
    return;
  }
  const stamp = extractStampFromSelection();
  if (!stamp) return;

  // If selection has no on-pixels, ask before saving an empty stamp
  let onCount = 0;
  for (let y = 0; y < stamp.h; y++) {
    for (let x = 0; x < stamp.w; x++) {
      if (stamp.bits[y][x]) onCount++;
    }
  }
  if (onCount === 0) {
    if (!confirm('선택 영역에 켜진 픽셀이 없습니다. 그래도 저장할까요?')) return;
  }

  const suggested = uniqueUserPresetName('내 프리셋');
  const name = prompt(
    `프리셋 이름을 입력하세요\n(${stamp.w}×${stamp.h} 픽셀 영역, 켜진 픽셀 ${onCount}개)`,
    suggested
  );
  if (!name) return;
  const trimmed = name.trim();
  if (!trimmed) return;
  if (PRESETS.user[trimmed]) {
    if (!confirm(`"${trimmed}" 프리셋이 이미 있습니다. 덮어쓸까요?`)) return;
  }
  addUserPreset(trimmed, stamp);
  // Arm the new preset for immediate use, and clear selection so the marquee disappears
  state.armedPreset = { key: trimmed, category: 'user', ...stamp };
  state.selection = null;
  renderPresets();
  renderOverlay();
  showToast(`프리셋 "${trimmed}" 저장됨 (${stamp.w}×${stamp.h})`);
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

document.querySelectorAll('.preset-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.preset-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    state.presetCategory = tab.dataset.cat;
    renderPresets();
  });
});

/* =========================================================================
   TOOLS — interaction handling
   ========================================================================= */

function getCanvasPixel(evt) {
  const rect = editorCanvas.getBoundingClientRect();
  const x = Math.floor((evt.clientX - rect.left) / rect.width * W);
  const y = Math.floor((evt.clientY - rect.top) / rect.height * H);
  return { x, y };
}

function pushHistory() {
  state.history.push({
    framesSnapshot: state.frames.map(cloneFrame),
    current: state.current,
  });
  if (state.history.length > 50) state.history.shift();
  state.historyFuture = [];
}

function undo() {
  if (!state.history.length) return;
  state.historyFuture.push({
    framesSnapshot: state.frames.map(cloneFrame),
    current: state.current,
  });
  const prev = state.history.pop();
  state.frames = prev.framesSnapshot.map(cloneFrame);
  state.current = Math.min(prev.current, state.frames.length - 1);
  renderEditor();
}

function redo() {
  if (!state.historyFuture.length) return;
  state.history.push({
    framesSnapshot: state.frames.map(cloneFrame),
    current: state.current,
  });
  const next = state.historyFuture.pop();
  state.frames = next.framesSnapshot.map(cloneFrame);
  state.current = Math.min(next.current, state.frames.length - 1);
  renderEditor();
}

editorCanvas.addEventListener('mousedown', (e) => {
  const pos = getCanvasPixel(e);
  if (pos.x < 0 || pos.x >= W || pos.y < 0 || pos.y >= H) return;

  // Preset stamp mode — single click places
  if (state.armedPreset) {
    pushHistory();
    const p = state.armedPreset;
    const grid = currentFrame().pixels;
    stampPreset(grid, p, pos.x, pos.y, 1);
    if (state.symmetry) {
      stampPreset(grid, p, mirrorX(pos.x), pos.y, 1);
    }
    renderEditor();
    return;
  }

  // Select tool — no pushHistory; selection is a transient UI state, not a pixel edit
  if (state.tool === 'select') {
    state.drawing = true;
    state.startPos = pos;
    state.lastPos = pos;
    state.selectionPreview = { x0: pos.x, y0: pos.y, x1: pos.x, y1: pos.y };
    renderOverlay();
    return;
  }

  pushHistory();
  state.drawing = true;
  state.startPos = pos;
  state.lastPos = pos;

  const tool = state.tool;
  const v = (tool === 'eraser') ? 0 : 1;
  const grid = currentFrame().pixels;

  if (tool === 'pen' || tool === 'eraser') {
    setPx(grid, pos.x, pos.y, v);
    if (state.symmetry) setPx(grid, mirrorX(pos.x), pos.y, v);
    renderEditor();
  } else if (tool === 'fill') {
    floodFill(grid, pos.x, pos.y, v);
    if (state.symmetry) {
      // Apply symmetric fill at mirrored position too — but only if it makes sense
      floodFill(grid, mirrorX(pos.x), pos.y, v);
    }
    state.drawing = false;
    renderEditor();
  } else {
    // Shape tools — preview during drag
    state.shapePreview = Array.from({length: H}, () => new Uint8Array(W));
    renderOverlay();
  }
});

editorCanvas.addEventListener('mousemove', (e) => {
  const pos = getCanvasPixel(e);
  if (pos.x >= 0 && pos.x < W && pos.y >= 0 && pos.y < H) {
    state.hoverPos = pos;
    document.getElementById('stat-coord').textContent = `${pos.x},${pos.y}`;
  } else {
    state.hoverPos = null;
    document.getElementById('stat-coord').textContent = '—';
  }

  if (state.drawing) {
    const tool = state.tool;
    const v = (tool === 'eraser') ? 0 : 1;
    const grid = currentFrame().pixels;

    if (tool === 'pen' || tool === 'eraser') {
      drawLine(grid, state.lastPos.x, state.lastPos.y, pos.x, pos.y, v);
      if (state.symmetry) {
        drawLine(grid, mirrorX(state.lastPos.x), state.lastPos.y, mirrorX(pos.x), pos.y, v);
      }
      state.lastPos = pos;
      renderEditor();
    } else if (tool === 'line' || tool === 'rect' || tool === 'ellipse') {
      // Update shape preview
      state.shapePreview = Array.from({length: H}, () => new Uint8Array(W));
      let endX = pos.x, endY = pos.y;
      if (e.shiftKey) {
        const dx = pos.x - state.startPos.x;
        const dy = pos.y - state.startPos.y;
        if (tool === 'line') {
          // 45deg snap
          const ang = Math.atan2(dy, dx);
          const snap = Math.round(ang / (Math.PI/4)) * (Math.PI/4);
          const len = Math.hypot(dx, dy);
          endX = Math.round(state.startPos.x + Math.cos(snap)*len);
          endY = Math.round(state.startPos.y + Math.sin(snap)*len);
        } else {
          // Square / circle
          const sz = Math.max(Math.abs(dx), Math.abs(dy));
          endX = state.startPos.x + Math.sign(dx||1) * sz;
          endY = state.startPos.y + Math.sign(dy||1) * sz;
        }
      }
      const filled = e.altKey;
      if (tool === 'line') {
        drawLine(state.shapePreview, state.startPos.x, state.startPos.y, endX, endY, 1);
        if (state.symmetry) drawLine(state.shapePreview, mirrorX(state.startPos.x), state.startPos.y, mirrorX(endX), endY, 1);
      } else if (tool === 'rect') {
        drawRect(state.shapePreview, state.startPos.x, state.startPos.y, endX, endY, 1, filled);
        if (state.symmetry) drawRect(state.shapePreview, mirrorX(state.startPos.x), state.startPos.y, mirrorX(endX), endY, 1, filled);
      } else if (tool === 'ellipse') {
        drawEllipse(state.shapePreview, state.startPos.x, state.startPos.y, endX, endY, 1, filled);
        if (state.symmetry) drawEllipse(state.shapePreview, mirrorX(state.startPos.x), state.startPos.y, mirrorX(endX), endY, 1, filled);
      }
      renderOverlay();
    } else if (tool === 'select') {
      // Update selection preview during drag — keep coords clamped to canvas
      const cx = Math.max(0, Math.min(W - 1, pos.x));
      const cy = Math.max(0, Math.min(H - 1, pos.y));
      state.selectionPreview = {
        x0: state.startPos.x, y0: state.startPos.y,
        x1: cx, y1: cy,
      };
      renderOverlay();
    }
  } else {
    renderOverlay();
  }
});

// mouseup is bound to the WINDOW so that releasing the mouse button outside
// the canvas (e.g. while dragging the marquee toward the canvas edge) still
// commits the in-progress drag.  Without this, the user sees the dashed
// selection box but `state.selection` stays null — looking exactly like the
// "preset is not getting added" symptom.
window.addEventListener('mouseup', (e) => {
  if (!state.drawing) return;
  const tool = state.tool;
  const grid = currentFrame().pixels;

  if (tool === 'line' || tool === 'rect' || tool === 'ellipse') {
    // Commit shape preview to grid
    if (state.shapePreview) {
      for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
          if (state.shapePreview[y][x]) {
            setPx(grid, x, y, 1);
          }
        }
      }
    }
    state.shapePreview = null;
  } else if (tool === 'select') {
    // Commit selection — sort coordinates to canonical (top-left, bottom-right) form
    if (state.selectionPreview) {
      const sp = state.selectionPreview;
      state.selection = {
        x0: Math.min(sp.x0, sp.x1),
        y0: Math.min(sp.y0, sp.y1),
        x1: Math.max(sp.x0, sp.x1),
        y1: Math.max(sp.y0, sp.y1),
      };
      state.selectionPreview = null;
    }
    // Refresh the preset panel so the add-tile reflects the new selection state
    renderPresets();
  }

  state.drawing = false;
  state.startPos = null;
  state.lastPos = null;
  renderEditor();
  renderOverlay();
});

editorCanvas.addEventListener('mouseleave', () => {
  state.hoverPos = null;
  document.getElementById('stat-coord').textContent = '—';
  renderOverlay();
});

// Right click cancels armed preset
editorCanvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (state.armedPreset) {
    state.armedPreset = null;
    renderPresets();
    renderOverlay();
  }
});

/* =========================================================================
   TOOLBAR BUTTONS
   ========================================================================= */
function setTool(tool) {
  state.tool = tool;
  document.querySelectorAll('.tool-btn[data-tool]').forEach(b => {
    b.classList.toggle('active', b.dataset.tool === tool);
  });
  document.getElementById('stat-tool').textContent = tool.toUpperCase();
  // Cancel armed preset when switching tools
  if (state.armedPreset) {
    state.armedPreset = null;
    renderPresets();
    renderOverlay();
  }
}

document.querySelectorAll('.tool-btn[data-tool]').forEach(b => {
  b.addEventListener('click', () => setTool(b.dataset.tool));
});
setTool('pen');

document.getElementById('btn-symmetry').addEventListener('click', () => {
  state.symmetry = !state.symmetry;
  document.getElementById('btn-symmetry').classList.toggle('active', state.symmetry);
  document.getElementById('stat-sym').textContent = state.symmetry ? 'ON' : 'OFF';
  renderEditor();
  renderOverlay();
});

document.getElementById('btn-invert').addEventListener('click', () => {
  pushHistory();
  const grid = currentFrame().pixels;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      grid[y][x] = grid[y][x] ? 0 : 1;
  renderEditor();
});

document.getElementById('btn-clear').addEventListener('click', () => {
  if (!confirm('현재 프레임을 모두 지울까요?')) return;
  pushHistory();
  const grid = currentFrame().pixels;
  for (let y = 0; y < H; y++) grid[y].fill(0);
  renderEditor();
});

document.getElementById('btn-undo').addEventListener('click', undo);
document.getElementById('btn-redo').addEventListener('click', redo);

/* =========================================================================
   FRAME / ANIMATION
   ========================================================================= */
document.getElementById('btn-duplicate-frame').addEventListener('click', () => {
  pushHistory();
  const dup = cloneFrame(currentFrame());
  state.frames.splice(state.current + 1, 0, dup);
  state.current++;
  renderEditor();
});

document.getElementById('btn-delete-frame').addEventListener('click', () => {
  if (state.frames.length <= 1) {
    showToast('최소 1개의 프레임이 필요합니다');
    return;
  }
  pushHistory();
  state.frames.splice(state.current, 1);
  if (state.current >= state.frames.length) state.current = state.frames.length - 1;
  renderEditor();
});

const defaultMsInput = document.getElementById('default-ms');
const fpsEquiv = document.getElementById('fps-equiv');
const btnApplyAll = document.getElementById('btn-apply-all');

function updateFpsEquiv() {
  const fps = Math.round(1000 / state.defaultDuration * 10) / 10;
  fpsEquiv.textContent = `≈ ${fps} fps`;
}

defaultMsInput.addEventListener('input', () => {
  const v = parseInt(defaultMsInput.value, 10);
  if (!isNaN(v) && v >= 20 && v <= 9999) {
    state.defaultDuration = v;
    updateFpsEquiv();
  }
});
defaultMsInput.addEventListener('keydown', e => e.stopPropagation());

btnApplyAll.addEventListener('click', () => {
  pushHistory();
  state.frames.forEach(f => f.duration = state.defaultDuration);
  renderFramesList();
  showToast(`모든 프레임 → ${state.defaultDuration}ms`);
});

updateFpsEquiv();

const playBtn = document.getElementById('btn-play');
function playAnim() {
  if (state.frames.length < 2) {
    showToast('최소 2개 이상의 프레임이 필요합니다');
    return;
  }
  state.animPlaying = true;
  state.animFrame = 0;
  playBtn.innerHTML = `<svg class="icon" viewBox="0 0 24 24" stroke="#1a1208" fill="#1a1208" stroke-width="0"><rect x="6" y="5" width="4" height="14"/><rect x="14" y="5" width="4" height="14"/></svg> 정지`;
  renderPreviews();
  scheduleNextFrame();
}
function scheduleNextFrame() {
  if (!state.animPlaying) return;
  const dur = state.frames[state.animFrame].duration || DEFAULT_DURATION;
  state.animTimer = setTimeout(() => {
    state.animFrame = (state.animFrame + 1) % state.frames.length;
    renderPreviews();
    scheduleNextFrame();
  }, dur);
}
function stopAnim() {
  state.animPlaying = false;
  if (state.animTimer) clearTimeout(state.animTimer);
  state.animTimer = null;
  playBtn.innerHTML = `<svg class="icon" viewBox="0 0 24 24" stroke="#1a1208" fill="#1a1208"><polygon points="5 3 19 12 5 21 5 3"/></svg> 애니메이션 재생`;
  renderPreviews();
}
playBtn.addEventListener('click', () => {
  if (state.animPlaying) stopAnim(); else playAnim();
});

document.getElementById('onion-skin').addEventListener('change', (e) => {
  state.onionSkin = e.target.checked;
  renderEditor();
});

/* =========================================================================
   KEYBOARD
   ========================================================================= */
window.addEventListener('keydown', (e) => {
  // Ignore when typing in textarea/input
  if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;

  if (e.key === 'Escape') {
    if (state.armedPreset) {
      state.armedPreset = null;
      renderPresets();
      renderOverlay();
    } else if (state.selection || state.selectionPreview) {
      state.selection = null;
      state.selectionPreview = null;
      renderPresets();
      renderOverlay();
    }
    closeModal();
    return;
  }

  if (e.ctrlKey || e.metaKey) {
    if (e.key === 'z' && !e.shiftKey) { e.preventDefault(); undo(); return; }
    if ((e.key === 'z' && e.shiftKey) || e.key === 'y') { e.preventDefault(); redo(); return; }
    if (e.key === 's') { e.preventDefault(); saveJSON(); return; }
    return;
  }

  switch (e.key.toLowerCase()) {
    case 'b': setTool('pen'); break;
    case 'e': setTool('eraser'); break;
    case 'l': setTool('line'); break;
    case 'r': setTool('rect'); break;
    case 'o': setTool('ellipse'); break;
    case 'f': setTool('fill'); break;
    case 's': setTool('select'); break;
    case 'm': document.getElementById('btn-symmetry').click(); break;
    case 'arrowleft': if (state.current > 0) { state.current--; renderEditor(); } break;
    case 'arrowright': if (state.current < state.frames.length-1) { state.current++; renderEditor(); } break;
  }
});

/* =========================================================================
   EXPORT — bitmap to Arduino code
   ========================================================================= */

/* Adafruit GFX format: horizontal byte order, MSB first, row-by-row */
function frameToAdafruitBytes(frame) {
  const bytes = [];
  for (let y = 0; y < H; y++) {
    for (let bx = 0; bx < W/8; bx++) {
      let b = 0;
      for (let bit = 0; bit < 8; bit++) {
        if (frame.pixels[y][bx*8 + bit]) {
          b |= (0x80 >> bit);
        }
      }
      bytes.push(b);
    }
  }
  return bytes;
}

/* U8g2 XBM format: horizontal byte order, LSB first */
function frameToU8g2Bytes(frame) {
  const bytes = [];
  for (let y = 0; y < H; y++) {
    for (let bx = 0; bx < W/8; bx++) {
      let b = 0;
      for (let bit = 0; bit < 8; bit++) {
        if (frame.pixels[y][bx*8 + bit]) {
          b |= (1 << bit);
        }
      }
      bytes.push(b);
    }
  }
  return bytes;
}

function bytesToHexLine(bytes, perLine = 16) {
  const lines = [];
  for (let i = 0; i < bytes.length; i += perLine) {
    const chunk = bytes.slice(i, i + perLine);
    lines.push('  ' + chunk.map(b => '0x' + b.toString(16).padStart(2, '0').toUpperCase()).join(', ') + ',');
  }
  // Strip trailing comma on last line
  if (lines.length) lines[lines.length-1] = lines[lines.length-1].replace(/,$/, '');
  return lines.join('\n');
}

function generateAdafruitCode() {
  let out = `// ============================================================
// OLED Face Lab — Adafruit GFX bitmap export
// 128 x 64 monochrome (SSD1306 / SSD1309)
// Frames: ${state.frames.length}  ·  Bytes per frame: 1024
// Library: Adafruit_SSD1306 / Adafruit_GFX
// Usage:
//   display.clearDisplay();
//   display.drawBitmap(0, 0, face_frame_0, 128, 64, SSD1306_WHITE);
//   display.display();
// ============================================================
#include <Arduino.h>

`;
  state.frames.forEach((f, i) => {
    const bytes = frameToAdafruitBytes(f);
    out += `// Frame ${i+1}\n`;
    out += `const unsigned char PROGMEM face_frame_${i}[] = {\n`;
    out += bytesToHexLine(bytes);
    out += `\n};\n\n`;
  });
  if (state.frames.length > 1) {
    out += `// Frame table\n`;
    out += `const unsigned char* const face_frames[] PROGMEM = {\n`;
    out += state.frames.map((_, i) => `  face_frame_${i}`).join(',\n');
    out += `\n};\n`;
    out += `const uint8_t FACE_FRAME_COUNT = ${state.frames.length};\n\n`;
    out += `// Per-frame display duration in milliseconds\n`;
    out += `const uint16_t face_frame_durations[] PROGMEM = {\n  `;
    out += state.frames.map(f => f.duration).join(', ');
    out += `\n};\n\n`;
    out += `// Animation example (per-frame timing):
//   static uint8_t f = 0;
//   static unsigned long t = 0;
//   uint16_t dur = pgm_read_word(&face_frame_durations[f]);
//   if (millis() - t > dur) {
//     t = millis();
//     display.clearDisplay();
//     display.drawBitmap(0, 0,
//       (const uint8_t*)pgm_read_ptr(&face_frames[f]),
//       128, 64, SSD1306_WHITE);
//     display.display();
//     f = (f + 1) % FACE_FRAME_COUNT;
//   }
`;
  }
  return out;
}

function generateU8g2Code() {
  let out = `// ============================================================
// OLED Face Lab — U8g2 XBM bitmap export
// 128 x 64 monochrome (SSD1306 / SSD1309)
// Frames: ${state.frames.length}  ·  Bytes per frame: 1024
// Library: U8g2lib
// Usage:
//   u8g2.firstPage();
//   do {
//     u8g2.drawXBMP(0, 0, 128, 64, face_frame_0);
//   } while (u8g2.nextPage());
// ============================================================
#include <Arduino.h>

`;
  state.frames.forEach((f, i) => {
    const bytes = frameToU8g2Bytes(f);
    out += `// Frame ${i+1}\n`;
    out += `static const unsigned char face_frame_${i}[] U8X8_PROGMEM = {\n`;
    out += bytesToHexLine(bytes);
    out += `\n};\n\n`;
  });
  if (state.frames.length > 1) {
    out += `// Frame table\n`;
    out += `static const unsigned char* const face_frames[] U8X8_PROGMEM = {\n`;
    out += state.frames.map((_, i) => `  face_frame_${i}`).join(',\n');
    out += `\n};\n`;
    out += `const uint8_t FACE_FRAME_COUNT = ${state.frames.length};\n\n`;
    out += `// Per-frame display duration in milliseconds\n`;
    out += `static const uint16_t face_frame_durations[] U8X8_PROGMEM = {\n  `;
    out += state.frames.map(f => f.duration).join(', ');
    out += `\n};\n\n`;
    out += `// Animation example (per-frame timing):
//   static uint8_t f = 0;
//   static unsigned long t = 0;
//   uint16_t dur = pgm_read_word(&face_frame_durations[f]);
//   if (millis() - t > dur) {
//     t = millis();
//     u8g2.firstPage();
//     do {
//       u8g2.drawXBMP(0, 0, 128, 64,
//         (const uint8_t*)pgm_read_ptr(&face_frames[f]));
//     } while (u8g2.nextPage());
//     f = (f + 1) % FACE_FRAME_COUNT;
//   }
`;
  }
  return out;
}

function generateRawHex() {
  let out = `// Raw hex bytes — Adafruit GFX layout (horizontal MSB-first)\n`;
  out += `// 128 x 64 px ·  1024 bytes per frame\n\n`;
  state.frames.forEach((f, i) => {
    const bytes = frameToAdafruitBytes(f);
    out += `--- Frame ${i+1} ---\n`;
    out += bytesToHexLine(bytes).replace(/^  /gm, '').replace(/0x/g, '').replace(/,/g, '');
    out += `\n\n`;
  });
  return out;
}

function generateJSON() {
  const data = {
    format: 'oled-face-lab',
    version: 2,
    width: W,
    height: H,
    defaultDuration: state.defaultDuration,
    frames: state.frames.map(f => {
      // Pack as bit string per row
      const rows = [];
      for (let y = 0; y < H; y++) {
        let s = '';
        for (let x = 0; x < W; x++) s += f.pixels[y][x] ? '1' : '0';
        rows.push(s);
      }
      return { rows, duration: f.duration };
    }),
  };
  return JSON.stringify(data, null, 2);
}

function loadJSON(text) {
  try {
    const data = JSON.parse(text);
    if (data.format !== 'oled-face-lab') throw new Error('Format mismatch');
    if (data.width !== W || data.height !== H) throw new Error('Size mismatch');
    pushHistory();
    state.frames = data.frames.map(f => {
      const frame = createBlankFrame(f.duration ?? DEFAULT_DURATION);
      for (let y = 0; y < H; y++) {
        const row = f.rows[y] || '';
        for (let x = 0; x < W; x++) {
          frame.pixels[y][x] = row[x] === '1' ? 1 : 0;
        }
      }
      return frame;
    });
    state.current = 0;
    // Backward compat: v1 had global fps; v2 has defaultDuration + per-frame duration
    if (typeof data.defaultDuration === 'number') {
      state.defaultDuration = data.defaultDuration;
    } else if (typeof data.fps === 'number' && data.fps > 0) {
      state.defaultDuration = Math.round(1000 / data.fps);
    }
    // For v1 files where frames lack duration, fill in from default
    state.frames.forEach(f => {
      if (typeof f.duration !== 'number') f.duration = state.defaultDuration;
    });
    defaultMsInput.value = state.defaultDuration;
    updateFpsEquiv();
    renderEditor();
    showToast('불러오기 완료');
  } catch (err) {
    showToast('파일을 불러올 수 없습니다: ' + err.message);
  }
}

/* =========================================================================
   MODAL & EXPORT UI
   ========================================================================= */
const modal = document.getElementById('export-modal');
const codeOutput = document.getElementById('code-output');
const formatInfo = document.getElementById('format-info');
let activeFormat = 'adafruit';

const FORMAT_INFO = {
  adafruit: '<b>Adafruit GFX</b> 라이브러리용. <code>display.drawBitmap(0, 0, face_frame_0, 128, 64, SSD1306_WHITE);</code> 으로 사용.',
  u8g2: '<b>U8g2</b> 라이브러리용 (XBM 포맷). <code>u8g2.drawXBMP(0, 0, 128, 64, face_frame_0);</code> 으로 사용.',
  raw: '<b>Raw hex</b> — 다른 라이브러리에서 직접 파싱하거나 검증용. Adafruit GFX 레이아웃 (가로 8px = 1바이트, MSB가 좌측 픽셀).',
  json: '<b>JSON</b> — 이 툴에서 다시 불러올 수 있는 원본 형식. 작업 보관용으로 사용.',
};

function refreshExport() {
  let code = '';
  if (activeFormat === 'adafruit') code = generateAdafruitCode();
  else if (activeFormat === 'u8g2') code = generateU8g2Code();
  else if (activeFormat === 'raw') code = generateRawHex();
  else if (activeFormat === 'json') code = generateJSON();
  codeOutput.value = code;
  formatInfo.innerHTML = FORMAT_INFO[activeFormat];
}

document.getElementById('btn-export').addEventListener('click', () => {
  refreshExport();
  modal.classList.add('open');
});

function closeModal() { modal.classList.remove('open'); }
document.getElementById('btn-close-modal').addEventListener('click', closeModal);
modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

document.querySelectorAll('.format-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.format-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    activeFormat = tab.dataset.format;
    refreshExport();
  });
});

document.getElementById('btn-copy-code').addEventListener('click', () => {
  codeOutput.select();
  navigator.clipboard.writeText(codeOutput.value).then(() => {
    showToast('클립보드에 복사되었습니다');
  });
});

document.getElementById('btn-download-code').addEventListener('click', () => {
  const ext = activeFormat === 'json' ? 'json' :
              activeFormat === 'raw' ? 'txt' : 'h';
  const fname = `oled_face.${ext}`;
  const blob = new Blob([codeOutput.value], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fname;
  a.click();
  URL.revokeObjectURL(url);
});

/* =========================================================================
   FILE IO
   ========================================================================= */
document.getElementById('btn-new').addEventListener('click', () => {
  if (!confirm('모든 작업을 새로 시작할까요?')) return;
  state.frames = [createBlankFrame()];
  state.current = 0;
  state.history = [];
  state.historyFuture = [];
  state.selection = null;
  state.selectionPreview = null;
  state.armedPreset = null;
  renderEditor();
  renderPresets();
});

function saveJSON() {
  const blob = new Blob([generateJSON()], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'oled_face_project.json';
  a.click();
  URL.revokeObjectURL(url);
  showToast('JSON 저장 완료');
}
document.getElementById('btn-save').addEventListener('click', saveJSON);

const fileInput = document.getElementById('file-input');
document.getElementById('btn-load').addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => loadJSON(ev.target.result);
  reader.readAsText(file);
  fileInput.value = '';
});

/* =========================================================================
   TOAST + STATUS
   ========================================================================= */
const toastEl = document.getElementById('toast');
let toastTimer;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
}

function updateBytes() {
  let totalOn = 0;
  const grid = currentFrame().pixels;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (grid[y][x]) totalOn++;
  const total = state.frames.length * 1024;
  document.getElementById('stat-bytes').textContent = `${total} (${totalOn}px)`;
}

/* =========================================================================
   INIT — ship with a friendly default face so user sees something
   ========================================================================= */
function loadDefault() {
  const grid = currentFrame().pixels;
  // Eyes (round)
  stampPreset(grid, PRESETS.eyes['원형_큰'], 38, 24, 1);
  stampPreset(grid, PRESETS.eyes['원형_큰'], 90, 24, 1);
  // Mouth (smile)
  stampPreset(grid, PRESETS.mouths['미소_큰'], 64, 48, 1);
}

/* Initialize: load user presets first (async), then paint the default face
   and render. The order matters — if loadUserPresets resolves after the user
   already opens the "내 프리셋" tab, we re-render to reveal them. */
async function init() {
  loadDefault();
  renderEditor();
  renderPresets();
  await loadUserPresets();
  // Re-render presets in case the user is already on the user tab
  renderPresets();

  // Wire up native menu events when running inside Tauri
  if (isTauri) {
    try {
      const event = tauriEvent();
      await event.listen('menu', (e) => {
        const id = e.payload;
        switch (id) {
          case 'menu:new':    document.getElementById('btn-new').click(); break;
          case 'menu:open':   document.getElementById('btn-load').click(); break;
          case 'menu:save':   document.getElementById('btn-save').click(); break;
          case 'menu:export': document.getElementById('btn-export').click(); break;
          case 'menu:undo':   undo(); break;
          case 'menu:redo':   redo(); break;
          case 'menu:about':
            getUserPresetsPath().then(p =>
              alert(`OLED Face Lab v1.4.0\n128×64 OLED 로봇 표정 디자이너\n\n프리셋 저장 위치:\n${p}`)
            );
            break;
        }
      });
    } catch (err) {
      console.warn('Could not attach menu listener:', err);
    }
  }
}
init();
