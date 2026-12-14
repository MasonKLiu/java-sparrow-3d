import fs from 'node:fs';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { KHRONOS_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';

const MAX_FILE_BYTES = 2.0 * 1024 * 1024; // 2.0 MB
const MAX_TRIANGLES = 8000;

const REQUIRED_MESHES = ['Mesh_Body', 'Mesh_Beak', 'Mesh_Eyes', 'Mesh_Legs'];
const OPTIONAL_MESHES = ['Mesh_FeatherCards'];
const REQUIRED_CLIPS = ['Idle', 'Hop', 'Peck', 'Mochi'];
const REQUIRED_MORPHS = ['Mochi_Puff', 'Eye_Close'];

function countPrimitiveTriangles(primitive) {
  const mode = primitive.getMode();
  // TRIANGLES = 4, TRIANGLE_STRIP = 5, TRIANGLE_FAN = 6
  const indices = primitive.getIndices();
  const count = indices
    ? indices.getCount()
    : (primitive.getAttribute('POSITION')?.getCount() ?? 0);

  if (mode === 4) return Math.floor(count / 3);
  if (mode === 5 || mode === 6) return Math.max(0, count - 2);
  return 0;
}

async function main() {
  const targetArg = process.argv[2] ?? 'public/models/java_sparrow.glb';
  const filePath = path.resolve(process.cwd(), targetArg);

  console.log('=========================================');
  console.log(' Java Sparrow 3D — GLB QA Gatekeeper');
  console.log('=========================================');
  console.log(`Target: ${filePath}`);

  if (!fs.existsSync(filePath)) {
    console.error(`[FAIL] Model file not found: ${filePath}`);
    console.error('       Place a processed GLB at public/models/java_sparrow.glb or run "npm run build:assets".');
    process.exit(1);
  }

  const stat = fs.statSync(filePath);
  const sizeMB = stat.size / (1024 * 1024);

  const io = new NodeIO()
    .registerExtensions(KHRONOS_EXTENSIONS)
    .registerDependencies({
      'draco3d.decoder': await draco3d.createDecoderModule(),
      'draco3d.encoder': await draco3d.createEncoderModule(),
    });

  const doc = await io.read(filePath);
  const root = doc.getRoot();

  const errors = [];
  const warnings = [];

  // 1. File size budget
  if (stat.size > MAX_FILE_BYTES) {
    errors.push(`File size ${sizeMB.toFixed(2)} MB exceeds budget (<= 2.00 MB).`);
  }

  // 2. Mesh names & triangle count
  const foundMeshes = new Set();
  const foundMorphs = new Set();
  let totalTris = 0;

  for (const node of root.listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    if (node.getName()) foundMeshes.add(node.getName());
    if (mesh.getName()) foundMeshes.add(mesh.getName());
  }

  for (const mesh of root.listMeshes()) {
    if (mesh.getName()) foundMeshes.add(mesh.getName());
    const extras = mesh.getExtras();
    if (Array.isArray(extras?.targetNames)) {
      for (const name of extras.targetNames) {
        if (typeof name === 'string') foundMorphs.add(name);
      }
    }
    for (const prim of mesh.listPrimitives()) {
      totalTris += countPrimitiveTriangles(prim);
      for (const target of prim.listTargets()) {
        if (target.getName()) foundMorphs.add(target.getName());
      }
    }
  }

  if (totalTris > MAX_TRIANGLES) {
    errors.push(`Triangle count ${totalTris} exceeds budget (<= ${MAX_TRIANGLES} Tris).`);
  }

  for (const reqMesh of REQUIRED_MESHES) {
    if (!foundMeshes.has(reqMesh)) {
      errors.push(`Missing required mesh: ${reqMesh}`);
    }
  }

  for (const optMesh of OPTIONAL_MESHES) {
    if (!foundMeshes.has(optMesh)) {
      warnings.push(`Optional mesh not present: ${optMesh}`);
    }
  }

  // 3. Required animations
  const foundClips = new Set(root.listAnimations().map((a) => a.getName()));
  for (const reqClip of REQUIRED_CLIPS) {
    if (!foundClips.has(reqClip)) {
      errors.push(`Missing required animation clip: ${reqClip}`);
    }
  }

  // 4. Required morph targets
  for (const reqMorph of REQUIRED_MORPHS) {
    if (!foundMorphs.has(reqMorph)) {
      errors.push(`Missing required morph target: ${reqMorph}`);
    }
  }

  console.log(`Size:       ${sizeMB.toFixed(2)} MB (budget <= 2.00 MB)`);
  console.log(`Triangles:  ${totalTris} (budget <= ${MAX_TRIANGLES})`);
  console.log(`Meshes:     ${[...foundMeshes].join(', ') || '(none)'}`);
  console.log(`Animations: ${[...foundClips].join(', ') || '(none)'}`);
  console.log(`Morphs:     ${[...foundMorphs].join(', ') || '(none)'}`);

  if (warnings.length > 0) {
    console.log('\nWarnings:');
    for (const w of warnings) console.warn(`  [WARN] ${w}`);
  }

  if (errors.length > 0) {
    console.log('\nFailures:');
    for (const err of errors) console.error(`  [FAIL] ${err}`);
    process.exit(1);
  }

  console.log('\n[PASS] GLB meets all Java Sparrow 3D performance & contract checks!');
}

main().catch((err) => {
  console.error('[FAIL] Unexpected validator error:', err);
  process.exit(1);
});
