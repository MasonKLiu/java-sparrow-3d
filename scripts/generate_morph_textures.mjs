/**
 * Generates 1024x1024 WebP feather-patterned morph textures for Java Sparrow 3D:
 *   - public/textures/morph_white.webp  (白文鳥)
 *   - public/textures/morph_sakura.webp (櫻文鳥)
 *   - public/textures/morph_silver.webp (銀文鳥)
 *
 * UV convention (matches create_starter_blend.py equirectangular head-to-tail mapping):
 *   u in [0..1]: azimuth around bird's vertical axis (0.5 = front/beak, 0.25 & 0.75 = left/right cheeks & wings, 0/1 = back/tail)
 *   v in [0..1]: vertical height from bottom/belly (0) to top/crown (1)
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

/** Subtle directional feather barb micro-texture */
function featherNoise(u, v) {
  const barb = Math.sin(u * 420 + Math.sin(v * 90) * 1.4) * 0.5 + 0.5;
  const grain = hash2d(Math.floor(u * 256), Math.floor(v * 256));
  return (barb * 0.65 + grain * 0.35 - 0.5) * 14;
}

const MORPHS = {
  white: {
    cap: [252, 250, 246],
    cheek: [255, 255, 255],
    back: [248, 245, 240],
    belly: [253, 250, 246],
    wing: [242, 238, 232],
    tail: [236, 232, 226],
  },
  sakura: {
    cap: [34, 35, 40],       // iconic charcoal-black head cap & bib
    cheek: [252, 252, 252],  // crisp snow-white cheek patch
    back: [152, 158, 168],   // smooth blue-grey back
    belly: [204, 184, 186],  // soft dusty-rose sakura belly
    wing: [128, 134, 145],   // deeper slate folded wings
    tail: [32, 33, 38],      // black tail
  },
  silver: {
    cap: [134, 142, 154],    // soft silver-ash cap
    cheek: [254, 254, 255],  // crisp white cheek patch
    back: [206, 212, 220],   // dove silver-grey back
    belly: [232, 228, 230],  // warm pearl-ivory belly
    wing: [184, 192, 204],   // slightly deeper silver wings
    tail: [122, 130, 144],   // muted charcoal-silver tail
  },
};

function sampleMorphColor(palette, u, v) {
  // Mirror symmetry across left/right sides: sideDist = 0 at front (0.5), 1 at back (0 or 1)
  const frontDist = Math.abs(u - 0.5) * 2; // 0 = front, 0.5 = side, 1 = back

  // Base vertical gradient: belly (low v) -> back/body (mid v)
  const bellyMask = smoothstep(0.56, 0.18, v) * smoothstep(0.75, 0.25, frontDist);
  let r = lerp(palette.back[0], palette.belly[0], bellyMask);
  let g = lerp(palette.back[1], palette.belly[1], bellyMask);
  let b = lerp(palette.back[2], palette.belly[2], bellyMask);

  // Folded wings on sides (frontDist around 0.45..0.82, mid height v around 0.28..0.62)
  const wingX = smoothstep(0.32, 0.48, frontDist) * smoothstep(0.92, 0.74, frontDist);
  const wingY = smoothstep(0.24, 0.36, v) * smoothstep(0.68, 0.54, v);
  const wingMask = wingX * wingY * 0.85;
  r = lerp(r, palette.wing[0], wingMask);
  g = lerp(g, palette.wing[1], wingMask);
  b = lerp(b, palette.wing[2], wingMask);

  // Tail region at back-bottom (frontDist > 0.84, v < 0.45)
  const tailMask = smoothstep(0.8, 0.92, frontDist) * smoothstep(0.52, 0.22, v);
  r = lerp(r, palette.tail[0], tailMask);
  g = lerp(g, palette.tail[1], tailMask);
  b = lerp(b, palette.tail[2], tailMask);

  // Head cap & throat bib (upper v > 0.64)
  const capMask = smoothstep(0.6, 0.71, v);
  r = lerp(r, palette.cap[0], capMask);
  g = lerp(g, palette.cap[1], capMask);
  b = lerp(b, palette.cap[2], capMask);

  // Iconic Java Sparrow oval white cheek patches on left & right of head
  const cheekCenterFrontDist = 0.36;
  const cheekCenterV = 0.71;
  const dx = (frontDist - cheekCenterFrontDist) / 0.19;
  const dy = (v - cheekCenterV) / 0.085;
  const cheekDist = Math.hypot(dx, dy);
  const cheekMask = smoothstep(1.05, 0.72, cheekDist);
  r = lerp(r, palette.cheek[0], cheekMask);
  g = lerp(g, palette.cheek[1], cheekMask);
  b = lerp(b, palette.cheek[2], cheekMask);

  // Micro-feather barb noise
  const n = featherNoise(u, v);
  return [clamp(r + n), clamp(g + n), clamp(b + n)];
}

async function generateOne(name, palette) {
  const buf = Buffer.alloc(SIZE * SIZE * 3);
  let ptr = 0;

  for (let y = 0; y < SIZE; y++) {
    // Remember glTF uses flipY = false, so y=0 is v=0 (bottom) or v=1 (top) depending on UV.
    // With flipY = false, image row 0 maps to UV v = 0; let v = 1 - y / (SIZE - 1) for standard top-down preview,
    // and match UV v accordingly in Blender (v=0 top, v=1 bottom -> or flip v here so v=1 is crown at top of image).
    // Standard glTF flipY=false: UV (0,0) is top-left of image (y=0). So v = 1 - (y / (SIZE - 1)) means crown is at y=0 (UV v=0).
    // Even cleaner: let's put crown at y=0 (top of image) and map Blender UV v = 1 - normalizedHeight so flipY=false aligns naturally!
    const heightNorm = 1 - y / (SIZE - 1);
    for (let x = 0; x < SIZE; x++) {
      const u = x / (SIZE - 1);
      const [r, g, b] = sampleMorphColor(palette, u, heightNorm);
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

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const [name, palette] of Object.entries(MORPHS)) {
    await generateOne(name, palette);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
