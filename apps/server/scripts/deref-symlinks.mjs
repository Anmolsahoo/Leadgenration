import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const nodeModulesDir = path.resolve(__dirname, '../node_modules');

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
      } else if (stats.isDirectory() && entry.startsWith('@')) {
        dereferenceDirectory(fullPath);
      }
    } catch (err) {
      console.warn(`Failed for ${entry}:`, err.message);
    }
  }
}

dereferenceDirectory(nodeModulesDir);
