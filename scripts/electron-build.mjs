// Post-build script: copies public/ and .next/static/ into the correct standalone location
// Run after: next build
import { cpSync, existsSync, readdirSync } from 'fs';
import { join } from 'path';

const root = process.cwd();
const standaloneRoot = join(root, '.next', 'standalone');

if (!existsSync(standaloneRoot)) {
  console.error('ERROR: .next/standalone not found. Run "next build" first.');
  process.exit(1);
}

// Find the nested project dir containing server.js (Next.js nests it by project path, up to 3 levels deep)
function findServerDir(dir, depth = 0) {
  if (depth > 3) return null;
  if (existsSync(join(dir, 'server.js'))) return dir;
  try {
    const entries = readdirSync(dir, { withFileTypes: true });
    for (const e of entries) {
      if (e.isDirectory() && e.name !== 'node_modules') {
        const found = findServerDir(join(dir, e.name), depth + 1);
        if (found) return found;
      }
    }
  } catch { /* ignore */ }
  return null;
}

const serverDir = findServerDir(standaloneRoot);
if (!serverDir) {
  console.error('ERROR: Could not find server.js in standalone output.');
  process.exit(1);
}
console.log(`✓ Server dir: ${serverDir}`);

// Copy public/ → <serverDir>/public/
const publicSrc = join(root, 'public');
if (existsSync(publicSrc)) {
  cpSync(publicSrc, join(serverDir, 'public'), { recursive: true });
  console.log('✓ Copied public/');
}

// Copy .next/static/ → <serverDir>/.next/static/
cpSync(
  join(root, '.next', 'static'),
  join(serverDir, '.next', 'static'),
  { recursive: true }
);
console.log('✓ Copied .next/static/');

// Copy missing client-reference-manifest files (Next.js bug with spaces in path)
import { readdirSync as rds2, mkdirSync, copyFileSync } from 'fs';
import { dirname } from 'path';
const serverAppSrc = join(root, '.next', 'server', 'app');
const serverAppDst = join(serverDir, '.next', 'server', 'app');
function copyManifests(srcDir, dstDir) {
  try {
    const entries = rds2(srcDir, { withFileTypes: true });
    for (const e of entries) {
      const s = join(srcDir, e.name);
      const d = join(dstDir, e.name);
      if (e.isDirectory()) { copyManifests(s, d); }
      else if (e.name.includes('client-reference-manifest')) {
        mkdirSync(dirname(d), { recursive: true });
        copyFileSync(s, d);
      }
    }
  } catch { /* ignore */ }
}
copyManifests(serverAppSrc, serverAppDst);
console.log('✓ Copied client-reference-manifest files.');
console.log('✓ Standalone bundle ready.');
