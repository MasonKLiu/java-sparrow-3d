import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

function findBlenderExecutable() {
  if (process.env.BLENDER_BIN && fs.existsSync(process.env.BLENDER_BIN)) {
    return process.env.BLENDER_BIN;
  }

  // Try PATH first
  const probe = spawnSync('blender', ['--version'], {
    stdio: 'ignore',
    shell: process.platform === 'win32',
  });
  if (probe.status === 0) {
    return 'blender';
  }

  // Auto-discover on Windows
  if (process.platform === 'win32') {
    const roots = [
      'C:\\Program Files\\Blender Foundation',
      'C:\\Program Files (x86)\\Blender Foundation',
    ];
    const candidates = [];
    for (const root of roots) {
      if (!fs.existsSync(root)) continue;
      for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
        if (!entry.isDirectory()) continue;
        const exe = path.join(root, entry.name, 'blender.exe');
        if (fs.existsSync(exe)) {
          candidates.push(exe);
        }
      }
    }
    if (candidates.length > 0) {
      // Sort descending so newest version (e.g. Blender 4.5 > 4.2) is picked first
      candidates.sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
      return candidates[0];
    }
  }

  // Auto-discover on macOS
  if (process.platform === 'darwin') {
    const macExe = '/Applications/Blender.app/Contents/MacOS/Blender';
    if (fs.existsSync(macExe)) return macExe;
  }

  return null;
}

const blenderExe = findBlenderExecutable();
if (!blenderExe) {
  console.error('[run_blender] Blender executable not found.');
  console.error('  Install Blender 4.x+ or set BLENDER_BIN to your blender executable path.');
  process.exit(1);
}

const args = process.argv.slice(2);
console.log(`[run_blender] Using: ${blenderExe}`);

const result = spawnSync(blenderExe, args, {
  stdio: 'inherit',
  shell: false,
});

if (result.error) {
  console.error('[run_blender] Failed to launch Blender:', result.error.message);
  process.exit(1);
}

process.exit(result.status ?? 0);
