// Minimal offline SVG QR Code generator (Byte mode, ECC Level L, Versions 1-4)
// Supports URLs up to 78 UTF-8 bytes (e.g. http://192.168.1.42:3456/grimoire.html?room=EXAM-402)
  // GF(256) with primitive polynomial 0x11d
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  }
  const gfMul = (a, b) => (a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]]);

  function rsGenerator(deg) {
    let g = [1];
    for (let i = 0; i < deg; i++) {
      const next = new Array(g.length + 1).fill(0);
      for (let j = 0; j < g.length; j++) {
        next[j] ^= g[j];
        next[j + 1] ^= gfMul(g[j], EXP[i]);
      }
      g = next;
    }
    return g;
  }

  function rsRemainder(data, eccLen) {
    const gen = rsGenerator(eccLen);
    const res = new Uint8Array(eccLen);
    for (const byte of data) {
      const factor = byte ^ res[0];
      res.copyWithin(0, 1);
      res[eccLen - 1] = 0;
      if (factor !== 0) {
        for (let i = 0; i < eccLen; i++) {
          res[i] ^= gfMul(gen[i + 1], factor);
        }
      }
    }
    return res;
  }

  // Version specs for ECC-L (single block for versions 1-5)
  const VERSIONS = {
    1: { size: 21, dataCodewords: 19, eccCodewords: 7, align: [] },
    2: { size: 25, dataCodewords: 34, eccCodewords: 10, align: [6, 18] },
    3: { size: 29, dataCodewords: 55, eccCodewords: 15, align: [6, 22] },
    4: { size: 33, dataCodewords: 80, eccCodewords: 20, align: [6, 26] },
    5: { size: 37, dataCodewords: 108, eccCodewords: 26, align: [6, 30] }
  };

  function encodeBits(text) {
    const bytes = new TextEncoder().encode(text);
    let version = 1;
    while (version <= 5 && bytes.length + 2 > VERSIONS[version].dataCodewords) {
      version++;
    }
    if (version > 5) {
      throw new Error('URL too long for compact QR encoder');
    }
    const spec = VERSIONS[version];
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };
    pushBits(0b0100, 4); // Byte mode
    pushBits(bytes.length, 8); // char count (8 bits for v1-9)
    for (const b of bytes) pushBits(b, 8);
    const maxDataBits = spec.dataCodewords * 8;
    const termLen = Math.min(4, maxDataBits - bits.length);
    pushBits(0, termLen);
    while (bits.length % 8 !== 0) bits.push(0);

    const data = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      data.push(b);
    }
    const pads = [0xec, 0x11];
    let p = 0;
    while (data.length < spec.dataCodewords) {
      data.push(pads[p++ % 2]);
    }
    const ecc = rsRemainder(data, spec.eccCodewords);
    const all = [...data, ...ecc];
    return { version, spec, codewords: all };
  }

  function makeMatrix(spec) {
    const n = spec.size;
    const mod = Array.from({ length: n }, () => new Array(n).fill(false));
    const isFunc = Array.from({ length: n }, () => new Array(n).fill(false));

    const setFunc = (r, c, val) => {
      if (r < 0 || c < 0 || r >= n || c >= n) return;
      mod[r][c] = !!val;
      isFunc[r][c] = true;
    };

    const drawFinder = (r0, c0) => {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          const border = r === 0 || r === 6 || c === 0 || c === 6;
          const center = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          setFunc(r0 + r, c0 + c, inOuter && (border || center));
        }
      }
    };

    drawFinder(0, 0);
    drawFinder(0, n - 7);
    drawFinder(n - 7, 0);

    // Timing patterns
    for (let i = 8; i < n - 8; i++) {
      setFunc(6, i, i % 2 === 0);
      setFunc(i, 6, i % 2 === 0);
    }

    // Alignment patterns
    const pos = spec.align;
    for (const r of pos) {
      for (const c of pos) {
        if ((r === 6 && c === 6) || (r === 6 && c === n - 7) || (r === n - 7 && c === 6)) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dist = Math.max(Math.abs(dr), Math.abs(dc));
            setFunc(r + dr, c + dc, dist !== 1);
          }
        }
      }
    }

    // Reserve format info areas & dark module
    for (let i = 0; i <= 8; i++) {
      if (!isFunc[8][i]) setFunc(8, i, false);
      if (!isFunc[i][8]) setFunc(i, 8, false);
    }
    for (let i = 0; i < 8; i++) {
      setFunc(8, n - 1 - i, false);
      setFunc(n - 1 - i, 8, false);
    }
    setFunc(n - 8, 8, true); // Dark module

    return { mod, isFunc };
  }

  function formatBits(mask) {
    // ECC L = 01 (2 bits) + mask (3 bits)
    const data = (0b01 << 3) | mask;
    let rem = data;
    for (let i = 0; i < 10; i++) {
      rem = (rem << 1) ^ ((rem >> 9) * 0x537);
    }
    return ((data << 10) | rem) ^ 0x5412;
  }

  function applyFormat(mod, n, mask) {
    const bits = formatBits(mask);
    // Copy 1: around top-left finder (bit 14 = MSB at (8,0), going clockwise around corner to bit 0 at (0,8))
    const coords1 = [
      [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
      [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
    ];
    for (let i = 0; i < 15; i++) {
      const [r, c] = coords1[i];
      mod[r][c] = ((bits >> (14 - i)) & 1) === 1;
    }

    // Copy 2: bottom-left vertical (bits 14..8) and top-right horizontal (bits 7..0)
    for (let i = 0; i < 7; i++) {
      mod[n - 1 - i][8] = ((bits >> (14 - i)) & 1) === 1;
    }
    for (let i = 7; i < 15; i++) {
      mod[8][n - 15 + i] = ((bits >> (14 - i)) & 1) === 1;
    }
    mod[n - 8][8] = true; // Dark module
  }

  function generateMatrix(text) {
    const { spec, codewords } = encodeBits(text);
    const n = spec.size;
    const { mod, isFunc } = makeMatrix(spec);

    // Place data bits in zig-zag order
    const allBits = [];
    for (const cw of codewords) {
      for (let i = 7; i >= 0; i--) allBits.push((cw >> i) & 1);
    }
    let idx = 0;
    let upward = true;
    for (let right = n - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < n; vert++) {
        const r = upward ? n - 1 - vert : vert;
        for (let j = 0; j < 2; j++) {
          const c = right - j;
          if (!isFunc[r][c]) {
            const bit = idx < allBits.length ? allBits[idx++] === 1 : false;
            // Apply mask 0: (r + c) % 2 === 0
            mod[r][c] = bit !== ((r + c) % 2 === 0);
          }
        }
      }
      upward = !upward;
    }

    applyFormat(mod, n, 0);
    return mod;
  }

  export function toSVG(text, size = 180) {
    try {
      const mod = generateMatrix(text);
      const n = mod.length;
      const pad = 4;
      const total = n + pad * 2;
      let path = '';
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (mod[r][c]) {
            path += `M${c + pad},${r + pad}h1v1h-1z`;
          }
        }
      }
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${size}" height="${size}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="#fff"/><path d="${path}" fill="#1a1220"/></svg>`;
    } catch {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 180" width="${size}" height="${size}"><rect width="180" height="180" fill="#fff"/><text x="90" y="82" text-anchor="middle" fill="#111" font-size="12">QR unavailable</text><text x="90" y="102" text-anchor="middle" fill="#111" font-size="12">Copy the link below</text></svg>`;
    }
  }

  export const SimpleQR = { generateMatrix, toSVG };
