/**
 * Pure-JS Zero-Dependency ISO/IEC 18004 QR Code Generator & Canvas Renderer (v6.1.0)
 * - 비용 0원, 외부 CDN/API 의존성 0% (오프라인/로컬에서도 TV 연결 QR 즉시 생성)
 * - Byte Mode, Error Correction Level L, Versions 1~6 지원 (최대 134 UTF-8 바이트 URL 인코딩)
 */

const QR_VERSIONS = [
  null,
  { ver: 1, size: 21, dataBytes: 19,  ecPerBlock: 7,  blocks: 1, align: [] },
  { ver: 2, size: 25, dataBytes: 34,  ecPerBlock: 10, blocks: 1, align: [6, 18] },
  { ver: 3, size: 29, dataBytes: 55,  ecPerBlock: 15, blocks: 1, align: [6, 22] },
  { ver: 4, size: 33, dataBytes: 80,  ecPerBlock: 20, blocks: 1, align: [6, 26] },
  { ver: 5, size: 37, dataBytes: 108, ecPerBlock: 26, blocks: 1, align: [6, 30] },
  { ver: 6, size: 41, dataBytes: 136, ecPerBlock: 18, blocks: 2, align: [6, 34] }
];

// GF(256) tables with primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11d)
const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array(poly.length + 1).fill(0);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

export function rsComputeRemainder(data, ecCount) {
  const gen = rsGeneratorPoly(ecCount);
  const rem = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0];
    for (let j = 0; j < ecCount - 1; j++) {
      rem[j] = rem[j + 1] ^ gfMul(gen[j + 1], factor);
    }
    rem[ecCount - 1] = gfMul(gen[ecCount], factor);
  }
  return rem;
}

export function computeFormatBitsL(maskId) {
  // ECC Level L = 01
  const data5 = (0b01 << 3) | (maskId & 7);
  let rem = data5 << 10;
  for (let bit = 14; bit >= 10; bit--) {
    if ((rem >> bit) & 1) {
      rem ^= (0x537 << (bit - 10));
    }
  }
  return ((data5 << 10) | rem) ^ 0x5412;
}

function encodeUtf8Bytes(str) {
  if (typeof TextEncoder !== "undefined") {
    return Array.from(new TextEncoder().encode(str));
  }
  const out = [];
  for (let i = 0; i < str.length; i++) {
    out.push(str.charCodeAt(i) & 0xff);
  }
  return out;
}

function maskBit(maskId, r, c) {
  switch (maskId) {
    case 0: return ((r + c) & 1) === 0;
    case 1: return (r & 1) === 0;
    case 2: return (c % 3) === 0;
    case 3: return ((r + c) % 3) === 0;
    case 4: return (((r >> 1) + Math.floor(c / 3)) & 1) === 0;
    case 5: return ((r * c) % 2 + (r * c) % 3) === 0;
    case 6: return ((((r * c) % 2 + (r * c) % 3) & 1) === 0);
    case 7: return (((((r + c) & 1) + (r * c) % 3) & 1) === 0);
    default: return false;
  }
}

function evaluatePenalty(mat, size) {
  let penalty = 0;
  // Rule 1: Runs of >= 5 same-color modules in rows & cols
  for (let r = 0; r < size; r++) {
    let runColor = mat[r][0], runLen = 1;
    for (let c = 1; c < size; c++) {
      if (mat[r][c] === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = mat[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }
  for (let c = 0; c < size; c++) {
    let runColor = mat[0][c], runLen = 1;
    for (let r = 1; r < size; r++) {
      if (mat[r][c] === runColor) {
        runLen++;
      } else {
        if (runLen >= 5) penalty += 3 + (runLen - 5);
        runColor = mat[r][c];
        runLen = 1;
      }
    }
    if (runLen >= 5) penalty += 3 + (runLen - 5);
  }
  // Rule 2: 2x2 blocks of same color
  for (let r = 0; r < size - 1; r++) {
    for (let c = 0; c < size - 1; c++) {
      const v = mat[r][c];
      if (v === mat[r][c + 1] && v === mat[r + 1][c] && v === mat[r + 1][c + 1]) {
        penalty += 3;
      }
    }
  }
  // Rule 4: Balance of dark modules
  let dark = 0;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (mat[r][c]) dark++;
    }
  }
  const pct = (dark * 100) / (size * size);
  penalty += Math.floor(Math.abs(pct - 50) / 5) * 10;
  return penalty;
}

/**
 * Generates an ISO/IEC 18004 QR matrix (2D array of 0 | 1).
 * @param {string} text UTF-8 string (up to 134 bytes)
 * @returns {{ version: number, size: number, modules: number[][], mask: number }}
 */
export function generateQrMatrix(text) {
  const bytes = encodeUtf8Bytes(String(text || ""));
  // Byte mode header = 4-bit mode (0100) + 8-bit length = 12 bits (+4 terminator = 2 bytes overhead)
  let spec = null;
  for (let v = 1; v < QR_VERSIONS.length; v++) {
    if (bytes.length <= QR_VERSIONS[v].dataBytes - 2) {
      spec = QR_VERSIONS[v];
      break;
    }
  }
  if (!spec) {
    throw new Error(`QR payload too long (${bytes.length} bytes > 134 max)`);
  }

  // 1. Build data bit stream
  const bits = [];
  const pushBits = (val, count) => {
    for (let i = count - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };
  pushBits(0b0100, 4); // Byte mode
  pushBits(bytes.length, 8);
  for (const b of bytes) pushBits(b, 8);

  const capBits = spec.dataBytes * 8;
  const termLen = Math.min(4, capBits - bits.length);
  pushBits(0, termLen);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataCw = [];
  for (let i = 0; i < bits.length; i += 8) {
    let v = 0;
    for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
    dataCw.push(v);
  }
  const padBytes = [0xec, 0x11];
  let padIdx = 0;
  while (dataCw.length < spec.dataBytes) {
    dataCw.push(padBytes[padIdx & 1]);
    padIdx++;
  }

  // 2. Split into RS blocks & interleave
  const blockDataLen = Math.floor(spec.dataBytes / spec.blocks);
  const dataBlocks = [];
  const ecBlocks = [];
  for (let b = 0; b < spec.blocks; b++) {
    const slice = dataCw.slice(b * blockDataLen, (b + 1) * blockDataLen);
    dataBlocks.push(slice);
    ecBlocks.push(Array.from(rsComputeRemainder(slice, spec.ecPerBlock)));
  }

  const finalCw = [];
  for (let i = 0; i < blockDataLen; i++) {
    for (let b = 0; b < spec.blocks; b++) finalCw.push(dataBlocks[b][i]);
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (let b = 0; b < spec.blocks; b++) finalCw.push(ecBlocks[b][i]);
  }

  // Convert codewords to bit list
  const codeBits = [];
  for (const cw of finalCw) {
    for (let i = 7; i >= 0; i--) codeBits.push((cw >> i) & 1);
  }

  // 3. Place function patterns
  const size = spec.size;
  const baseMat = Array.from({ length: size }, () => new Array(size).fill(0));
  const isFunc = Array.from({ length: size }, () => new Array(size).fill(false));

  const setFunc = (r, c, val) => {
    if (r < 0 || r >= size || c < 0 || c >= size) return;
    baseMat[r][c] = val ? 1 : 0;
    isFunc[r][c] = true;
  };

  const drawFinder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr, c = c0 + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const isBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const isCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunc(r, c, inOuter && (isBorder || isCore));
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setFunc(6, i, (i & 1) === 0);
    setFunc(i, 6, (i & 1) === 0);
  }

  // Alignment patterns (skip corners overlapping finders)
  for (const ar of spec.align) {
    for (const ac of spec.align) {
      if (isFunc[ar][ac]) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setFunc(ar + dr, ac + dc, dark);
        }
      }
    }
  }

  // Reserve format info areas & dark module
  for (let i = 0; i <= 8; i++) {
    if (!isFunc[8][i]) setFunc(8, i, 0);
    if (!isFunc[i][8]) setFunc(i, 8, 0);
  }
  for (let i = size - 8; i < size; i++) {
    if (!isFunc[8][i]) setFunc(8, i, 0);
    if (!isFunc[i][8]) setFunc(i, 8, 0);
  }
  setFunc(4 * spec.ver + 9, 8, 1);

  // 4. Zigzag data placement into baseMat
  let bitIdx = 0;
  let upward = true;
  for (let col = size - 1; col >= 1; col -= 2) {
    if (col === 6) col = 5;
    for (let step = 0; step < size; step++) {
      const r = upward ? (size - 1 - step) : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (isFunc[r][c]) continue;
        baseMat[r][c] = bitIdx < codeBits.length ? codeBits[bitIdx++] : 0;
      }
    }
    upward = !upward;
  }

  // 5. Evaluate all 8 masks & pick lowest penalty
  const writeFormat = (mat, maskId) => {
    const fmt = computeFormatBitsL(maskId);
    const b = (idx) => (fmt >> idx) & 1;
    // Copy 1 (top-left)
    mat[8][0] = b(14); mat[8][1] = b(13); mat[8][2] = b(12);
    mat[8][3] = b(11); mat[8][4] = b(10); mat[8][5] = b(9);
    mat[8][7] = b(8);  mat[8][8] = b(7);  mat[7][8] = b(6);
    mat[5][8] = b(5);  mat[4][8] = b(4);  mat[3][8] = b(3);
    mat[2][8] = b(2);  mat[1][8] = b(1);  mat[0][8] = b(0);
    // Copy 2 (bottom-left & top-right)
    for (let i = 0; i < 7; i++) mat[size - 1 - i][8] = b(14 - i);
    for (let i = 0; i < 8; i++) mat[8][size - 8 + i] = b(7 - i);
    mat[4 * spec.ver + 9][8] = 1;
  };

  let bestMask = 0;
  let bestScore = Infinity;
  let bestMat = null;

  for (let m = 0; m < 8; m++) {
    const cand = baseMat.map((row, r) =>
      row.map((val, c) => (isFunc[r][c] ? val : (val ^ (maskBit(m, r, c) ? 1 : 0))))
    );
    writeFormat(cand, m);
    const score = evaluatePenalty(cand, size);
    if (score < bestScore) {
      bestScore = score;
      bestMask = m;
      bestMat = cand;
    }
  }

  return { version: spec.ver, size, modules: bestMat, mask: bestMask };
}

/**
 * Renders QR code cleanly onto an HTMLCanvasElement with 4-module white quiet zone.
 */
export function renderQrToCanvas(canvas, text, pixelSize = 220) {
  if (!canvas) return null;
  const qr = generateQrMatrix(text);
  const quiet = 4;
  const totalMods = qr.size + quiet * 2;
  const scale = Math.max(2, Math.floor(pixelSize / totalMods));
  const finalSize = totalMods * scale;

  canvas.width = finalSize;
  canvas.height = finalSize;
  const ctx = canvas.getContext("2d");
  if (!ctx) return qr;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, finalSize, finalSize);
  ctx.fillStyle = "#0b0d17";

  for (let r = 0; r < qr.size; r++) {
    for (let c = 0; c < qr.size; c++) {
      if (qr.modules[r][c]) {
        ctx.fillRect((c + quiet) * scale, (r + quiet) * scale, scale, scale);
      }
    }
  }
  return qr;
}
