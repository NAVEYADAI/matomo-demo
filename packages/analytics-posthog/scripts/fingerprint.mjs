import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const pkg = fileURLToPath(new URL('..', import.meta.url));
export const approvedFile = join(pkg, 'docs', '.source-fingerprint');

/** Hash of the library source, used to notice code changes the docs were not checked against */
export function fingerprint() {
  const hash = createHash('sha256');
  const src = join(pkg, 'src');
  for (const file of readdirSync(src, { recursive: true }).filter((f) => /\.tsx?$/.test(f)).sort()) {
    hash.update(file).update(readFileSync(join(src, file), 'utf8').replace(/\r\n/g, '\n'));
  }
  return hash.digest('hex');
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  writeFileSync(approvedFile, fingerprint() + '\n');
  console.log('Documentation marked as up to date with src/');
}
