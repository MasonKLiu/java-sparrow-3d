/**
 * Generates 1024x1024 WebP feather-patterned morph textures for Java Sparrow 3D:
 *   - public/textures/morph_white.webp  (白文鳥)
 *   - public/textures/morph_sakura.webp (櫻文鳥)
 *   - public/textures/morph_silver.webp (銀文鳥)
 *
 * Seamless bilateral side-profile UV convention (zero back/front UV seam):
 *   u in [0..1]: front-to-back along bird's length (0 = front/face, 1 = back/tail tip)
 *   v in [0..1]: bottom-to-top height (0 = lower belly, 1 = top of crown)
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
  const barb = Math.sin(v * 380 + u * 65 + Math.sin(u * 45) * 1.2) * 0.5 + 0.5;
  const grain = hash2d(Math.floor(u * 256), Math.floor(v * 256));
  return (barb * 0.6 + grain * 0.4 - 0.5) * 11;
}

const MORPHS = {
  white: {
    cap: [252, 250, 246],
    cheek: [255, 255, 255],
    back: [248, 245, 240],
    belly: [253, 250, 246],
    wing: [242, 238, 232],
    tail: [238, 234, 228],
  },
  sakura: {
    cap: [30, 31, 36],       // crisp charcoal-black head cap & chin bib
    cheek: [253, 253, 253],  // iconic snow-white oval cheek patch
    back: [150, 157, 168],   // smooth blue-grey back & breast
    belly: [218, 184, 188],  // warm sakura pinkish-buff lower belly
    wing: [122, 129, 141],   // deeper slate folded wings
    tail: [28, 29, 34],      // solid dark tail feathers
  },
  silver: {
    cap: [132, 140, 152],    // soft silver-ash cap
    cheek: [254, 254, 255],  // crisp white cheek patch
    back: [204, 210, 219],   // dove silver-grey back
    belly: [235, 228, 231],  // warm pearl-ivory belly
    wing: [182, 190, 202],   // slightly deeper silver wings
    tail: [118, 126, 140],   // muted charcoal-silver tail
  },
};

function sampleMorphColor(palette, u, v) {
  // Base body: smooth blue-grey / white / silver
  let r = palette.back[0];
  let g = palette.back[1];
  let b = palette.back[2];

  // Lower belly tint (mid-front to mid-back, lower v < 0.42)
  const bellyU = smoothstep(0.16, 0.32, u) * smoothstep(0.76, 0.56, u);
  const bellyV = smoothstep(0.46, 0.14, v);
  const bellyMask = bellyU * bellyV;
  r = lerp(r, palette.belly[0], bellyMask);
  g = lerp(g, palette.belly[1], bellyMask);
  b = lerp(b, palette.belly[2], bellyMask);

  // Folded wing region on mid-side (u in 0.36..0.76, v in 0.28..0.64)
  const wingU = smoothstep(0.32, 0.44, u) * smoothstep(0.80, 0.66, u);
  const wingV = smoothstep(0.24, 0.36, v) * smoothstep(0.68, 0.54, v);
  const wingMask = wingU * wingV * 0.9;
  r = lerp(r, palette.wing[0], wingMask);
  g = lerp(g, palette.wing[1], wingMask);
  b = lerp(b, palette.wing[2], wingMask);

  // Solid dark tail region (u > 0.72, lower-mid v < 0.52)
  const tailMask = smoothstep(0.68, 0.77, u) * smoothstep(0.56, 0.42, v);
  r = lerp(r, palette.tail[0], tailMask);
  g = lerp(g, palette.tail[1], tailMask);
  b = lerp(b, palette.tail[2], tailMask);

  // Head cap & throat bib: front head region (u < 0.43, v > 0.58)
  const capU = smoothstep(0.47, 0.36, u);
  const capV = smoothstep(0.54, 0.65, v);
  const capMask = capU * capV;
  r = lerp(r, palette.cap[0], capMask);
  g = lerp(g, palette.cap[1], capMask);
  b = lerp(b, palette.cap[2], capMask);

  // Iconic Java Sparrow oval white cheek patch right below the eye!
  // With lofted mesh y_min ~ -0.168, y_max ~ 0.288: eye is around u ~ 0.11, cheek sits at u ~ 0.17, v ~ 0.72
  const dx = (u - 0.17) / 0.095;
  const dy = (v - 0.72) / 0.085;
  const cheekDist = Math.hypot(dx, dy);
  const cheekMask = smoothstep(1.04, 0.72, cheekDist);
  r = lerp(r, palette.cheek[0], cheekMask);
  g = lerp(g, palette.cheek[1], cheekMask);
  b = lerp(b, palette.cheek[2], cheekMask);

  const n = featherNoise(u, v);
  return [clamp(r + n), clamp(g + n), clamp(b + n)];
}

async function generateOne(name, palette) {
  const buf = Buffer.alloc(SIZE * SIZE * 3);
  let ptr = 0;

  for (let y = 0; y < SIZE; y++) {
    // Top of image (y=0) = crown (v=1); matches Blender v=1 -> glTF v_gltf=0 with flipY=false
    const v = 1 - y / (SIZE - 1);
    for (let x = 0; x < SIZE; x++) {
      const u = x / (SIZE - 1);
      const [r, g, b] = sampleMorphColor(palette, u, v);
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
