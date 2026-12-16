/**
 * Synthesizes 1024x1024 layered feather-scale albedo WebP maps + matching tangent-space normal map:
 *   - public/textures/morph_white.webp    (白文鳥)
 *   - public/textures/morph_sakura.webp   (櫻文鳥)
 *   - public/textures/morph_silver.webp   (銀文鳥)
 *   - public/textures/feather_normal.webp (1024x1024 tangent-space feather normal map)
 *
 * Seamless bilateral side-profile UV convention (matches create_starter_blend.py):
 *   u in [0..1]: front/face (0) -> back/tail tip (1)
 *   v in [0..1]: lower belly (0) -> top of crown (1)
 */

import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const SIZE = 1024;
const OUT_DIR = path.resolve(process.cwd(), 'public/textures');

function clamp(v, lo = 0, hi = 255) {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function hash2d(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

/**
 * Evaluates a layered overlapping bird-feather heightfield in [0..1] + subtle crevice AO.
 * Returns { height, ao } where:
 *   - head (u < 0.35, v > 0.55): fine dense velvety feathers
 *   - wing (0.34 < u < 0.78, 0.28 < v < 0.66): larger elongated overlapping covert/primary feathers
 *   - tail (u > 0.72, v < 0.54): long parallel vane barbs
 *   - body/belly: soft medium contour feathers
 */
function sampleFeatherField(u, v) {
  const wingWeight =
    smoothstep(0.30, 0.42, u) *
    smoothstep(0.82, 0.68, u) *
    smoothstep(0.24, 0.34, v) *
    smoothstep(0.68, 0.56, v);

  const headWeight = smoothstep(0.42, 0.28, u) * smoothstep(0.52, 0.64, v);
  const tailWeight = smoothstep(0.68, 0.78, u) * smoothstep(0.58, 0.44, v);

  // Feather tiling frequency varies naturally by anatomical region
  const freqU = lerp(lerp(30, 17, wingWeight), 48, headWeight);
  const freqV = lerp(lerp(42, 26, wingWeight), 64, headWeight);

  // Flow angle slightly tilts downward toward tail (+u, -v)
  const flowU = u * freqU - v * 2.5;
  const flowV = v * freqV + u * 3.0;

  const row = Math.floor(flowV);
  const colOffset = (row % 2) * 0.5;
  const localU = flowU + colOffset - Math.floor(flowU + colOffset); // 0..1 along feather length
  const localV = flowV - row; // 0..1 across feather width

  // Rounded teardrop feather scale shape
  const centeredV = (localV - 0.5) * 2.0; // -1..1
  const tipCurve = Math.sqrt(Math.max(0, 1.0 - centeredV * centeredV * 0.92));
  const insideScale = smoothstep(tipCurve + 0.08, tipCurve - 0.12, localU);

  // Central rachis (quill shaft) + fine diagonal V-shaped feather barbs
  const shaft = Math.exp(-centeredV * centeredV * 36.0) * 0.22;
  const barbPhase = (localU * 14.0 - Math.abs(centeredV) * 6.5) * Math.PI * 2.0;
  const barbs = (Math.sin(barbPhase) * 0.5 + 0.5) * 0.18;

  // Overlapping tile height: raised near tip, shadowed right under next feather edge
  const scaleHeight = (0.35 + 0.45 * localU + shaft + barbs) * insideScale;
  const overlapShadow = 0.86 + 0.14 * insideScale;

  // Tail parallel vane grooves
  const tailVanes = Math.sin(v * 240.0) * 0.5 + 0.5;
  const tailBarbs = Math.sin((u * 180.0 - v * 70.0) * Math.PI) * 0.5 + 0.5;
  const tailHeight = 0.42 + tailVanes * 0.28 + tailBarbs * 0.14;

  const jitter = (hash2d(Math.floor(u * 256), Math.floor(v * 256)) - 0.5) * 0.06;
  const height = lerp(scaleHeight, tailHeight, tailWeight) + jitter;
  const ao = lerp(overlapShadow, 0.92 + tailVanes * 0.08, tailWeight);

  return { height, ao };
}

const MORPHS = {
  white: {
    cap: [252, 250, 246],
    cheek: [255, 255, 255],
    back: [248, 245, 240],
    belly: [253, 250, 246],
    wing: [240, 236, 230],
    tail: [236, 232, 226],
  },
  sakura: {
    cap: [28, 29, 34],       // velvety charcoal-black head cap & chin bib
    cheek: [253, 253, 253],  // crisp snow-white oval cheek patch
    back: [148, 155, 166],   // smooth blue-grey back & breast
    belly: [218, 182, 186],  // warm sakura pinkish-buff lower belly
    wing: [118, 125, 138],   // deeper slate folded wings
    tail: [26, 27, 32],      // solid dark tail feathers
  },
  silver: {
    cap: [130, 138, 150],    // soft silver-ash cap
    cheek: [254, 254, 255],  // crisp white cheek patch
    back: [204, 210, 220],   // dove silver-grey back
    belly: [236, 229, 232],  // warm pearl-ivory belly
    wing: [178, 186, 198],   // cool silver folded wings
    tail: [116, 124, 138],   // muted pewter-silver tail
  },
};

function sampleMorphColor(palette, u, v, feather) {
  let r = palette.back[0];
  let g = palette.back[1];
  let b = palette.back[2];

  // Lower belly tint
  const bellyU = smoothstep(0.16, 0.32, u) * smoothstep(0.76, 0.56, u);
  const bellyV = smoothstep(0.46, 0.14, v);
  const bellyMask = bellyU * bellyV;
  r = lerp(r, palette.belly[0], bellyMask);
  g = lerp(g, palette.belly[1], bellyMask);
  b = lerp(b, palette.belly[2], bellyMask);

  // Folded wing region
  const wingU = smoothstep(0.32, 0.44, u) * smoothstep(0.80, 0.66, u);
  const wingV = smoothstep(0.24, 0.36, v) * smoothstep(0.68, 0.54, v);
  const wingMask = wingU * wingV * 0.92;
  r = lerp(r, palette.wing[0], wingMask);
  g = lerp(g, palette.wing[1], wingMask);
  b = lerp(b, palette.wing[2], wingMask);

  // Solid dark tail region
  const tailMask = smoothstep(0.68, 0.77, u) * smoothstep(0.56, 0.42, v);
  r = lerp(r, palette.tail[0], tailMask);
  g = lerp(g, palette.tail[1], tailMask);
  b = lerp(b, palette.tail[2], tailMask);

  // Head cap & throat bib
  const capU = smoothstep(0.47, 0.36, u);
  const capV = smoothstep(0.54, 0.65, v);
  const capMask = capU * capV;
  r = lerp(r, palette.cap[0], capMask);
  g = lerp(g, palette.cap[1], capMask);
  b = lerp(b, palette.cap[2], capMask);

  // Iconic Java Sparrow oval white cheek patch below/behind the eye
  const dx = (u - 0.17) / 0.095;
  const dy = (v - 0.72) / 0.085;
  const cheekDist = Math.hypot(dx, dy);
  const cheekMask = smoothstep(1.04, 0.72, cheekDist);
  r = lerp(r, palette.cheek[0], cheekMask);
  g = lerp(g, palette.cheek[1], cheekMask);
  b = lerp(b, palette.cheek[2], cheekMask);

  // Apply subtle feather overlap AO & micro-highlight for realistic plumage depth
  const shade = feather.ao * (0.95 + feather.height * 0.1);
  return [clamp(r * shade), clamp(g * shade), clamp(b * shade)];
}

async function generateAll() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // Precompute shared 1024x1024 feather heightfield + AO once
  const heights = new Float32Array(SIZE * SIZE);
  const aos = new Float32Array(SIZE * SIZE);

  for (let y = 0; y < SIZE; y++) {
    const v = 1 - y / (SIZE - 1);
    for (let x = 0; x < SIZE; x++) {
      const u = x / (SIZE - 1);
      const idx = y * SIZE + x;
      const f = sampleFeatherField(u, v);
      heights[idx] = f.height;
      aos[idx] = f.ao;
    }
  }

  // 1. Generate 3 morph albedo WebP maps
  for (const [name, palette] of Object.entries(MORPHS)) {
    const buf = Buffer.alloc(SIZE * SIZE * 3);
    let ptr = 0;
    for (let y = 0; y < SIZE; y++) {
      const v = 1 - y / (SIZE - 1);
      for (let x = 0; x < SIZE; x++) {
        const u = x / (SIZE - 1);
        const idx = y * SIZE + x;
        const [r, g, b] = sampleMorphColor(palette, u, v, {
          height: heights[idx],
          ao: aos[idx],
        });
        buf[ptr++] = r;
        buf[ptr++] = g;
        buf[ptr++] = b;
      }
    }

    const outPath = path.join(OUT_DIR, `morph_${name}.webp`);
    await sharp(buf, { raw: { width: SIZE, height: SIZE, channels: 3 } })
      .webp({ quality: 88 })
      .toFile(outPath);
    const kb = (fs.statSync(outPath).size / 1024).toFixed(1);
    console.log(`[generate_morph_textures] Created ${outPath} (${kb} KB)`);
  }

  // 2. Generate 1024x1024 tangent-space feather normal map via Sobel filter
  const normalBuf = Buffer.alloc(SIZE * SIZE * 3);
  const strength = 2.4;
  let nPtr = 0;

  for (let y = 0; y < SIZE; y++) {
    const ym = Math.max(0, y - 1);
    const yp = Math.min(SIZE - 1, y + 1);
    for (let x = 0; x < SIZE; x++) {
      const xm = Math.max(0, x - 1);
      const xp = Math.min(SIZE - 1, x + 1);

      const tl = heights[ym * SIZE + xm];
      const t = heights[ym * SIZE + x];
      const tr = heights[ym * SIZE + xp];
      const l = heights[y * SIZE + xm];
      const r = heights[y * SIZE + xp];
      const bl = heights[yp * SIZE + xm];
      const b = heights[yp * SIZE + x];
      const br = heights[yp * SIZE + xp];

      const dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dy = (bl + 2 * b + br) - (tl + 2 * t + tr);

      let nx = -dx * strength;
      let ny = -dy * strength;
      let nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;

      normalBuf[nPtr++] = clamp((nx * 0.5 + 0.5) * 255);
      normalBuf[nPtr++] = clamp((ny * 0.5 + 0.5) * 255);
      normalBuf[nPtr++] = clamp((nz * 0.5 + 0.5) * 255);
    }
  }

  const normalPath = path.join(OUT_DIR, 'feather_normal.webp');
  await sharp(normalBuf, { raw: { width: SIZE, height: SIZE, channels: 3 } })
    .webp({ quality: 90 })
    .toFile(normalPath);
  const nKb = (fs.statSync(normalPath).size / 1024).toFixed(1);
  console.log(`[generate_morph_textures] Created ${normalPath} (${nKb} KB)`);
}

generateAll().catch((err) => {
  console.error(err);
  process.exit(1);
});
