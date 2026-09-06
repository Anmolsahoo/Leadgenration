import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const nodeModulesDir = path.resolve(__dirname, '../node_modules');
const leadsphereDir = path.join(nodeModulesDir, '@leadsphere');

// 1. Explicitly ensure workspace packages are copied directly into node_modules/@leadsphere
const workspacePackages = [
  { name: 'config', source: path.resolve(__dirname, '../../../packages/config') },
  { name: 'contracts', source: path.resolve(__dirname, '../../../packages/contracts') },
];

fs.mkdirSync(leadsphereDir, { recursive: true });

for (const pkg of workspacePackages) {
  const target = path.join(leadsphereDir, pkg.name);
  try {
    if (fs.existsSync(target)) {
      const stats = fs.lstatSync(target);
      if (stats.isSymbolicLink()) {
        fs.unlinkSync(target);
      } else {
        fs.rmSync(target, { recursive: true, force: true });
      }
    }
    if (fs.existsSync(pkg.source)) {
      fs.cpSync(pkg.source, target, { recursive: true, dereference: true });
      console.log(`Copied workspace package: @leadsphere/${pkg.name}`);
    }
  } catch (err) {
    console.warn(`Failed to copy @leadsphere/${pkg.name}:`, err.message);
  }
}

// 2. Dereference all other symlinks in node_modules
function dereferenceDirectory(dir) {
  if (!fs.existsSync(dir)) return;
  const entries = fs.readdirSync(dir);
  for (const entry of entries) {
    if (entry.startsWith('.')) continue;
    const fullPath = path.join(dir, entry);
    try {
      const stats = fs.lstatSync(fullPath);
      if (stats.isSymbolicLink()) {
        const realTarget = fs.realpathSync(fullPath);
        fs.unlinkSync(fullPath);
        fs.cpSync(realTarget, fullPath, { recursive: true, dereference: true });
        console.log(`Dereferenced: ${path.relative(nodeModulesDir, fullPath)}`);
      } else if (stats.isDirectory() && entry.startsWith('@') && entry !== '@leadsphere') {
        dereferenceDirectory(fullPath);
      }
    } catch (err) {
      console.warn(`Failed for ${entry}:`, err.message);
    }
  }
}

dereferenceDirectory(nodeModulesDir);
