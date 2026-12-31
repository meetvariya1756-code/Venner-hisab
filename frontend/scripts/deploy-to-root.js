import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const distDir = path.resolve(__dirname, '../dist');
const rootDir = path.resolve(__dirname, '../../');

if (!fs.existsSync(distDir)) {
  console.error('[deploy-to-root] dist directory does not exist!');
  process.exit(1);
}

console.log('[deploy-to-root] Deploying built frontend from dist to web root:', rootDir);

// 1. Clean up old root assets directory to prevent stale hashed chunks from lingering
const rootAssetsDir = path.join(rootDir, 'assets');
const distAssetsDir = path.join(distDir, 'assets');

if (fs.existsSync(distAssetsDir)) {
  if (fs.existsSync(rootAssetsDir)) {
    fs.rmSync(rootAssetsDir, { recursive: true, force: true });
  }
  fs.cpSync(distAssetsDir, rootAssetsDir, { recursive: true });
  console.log('[deploy-to-root] Synced assets/ directory.');
}

// 2. Copy all other root dist files (index.html, manifest.webmanifest, registerSW.js, sw.js, svg icons, etc.)
const items = fs.readdirSync(distDir);
for (const item of items) {
  if (item === 'assets') continue;
  const src = path.join(distDir, item);
  const dest = path.join(rootDir, item);
  fs.cpSync(src, dest, { recursive: true, force: true });
  console.log(`[deploy-to-root] Copied ${item} -> root/${item}`);
}

console.log('[deploy-to-root] Deployment to web root completed successfully!');
