// Fingerprint of everything in assets/js, stored in the built files so a test can tell when they
// are out of date. Line endings are normalised so Windows and Linux checkouts agree.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';

const ROOT = new URL('../assets/js/', import.meta.url);
export function sourceHash() {
  const files = readdirSync(ROOT, { recursive: true }).map(f => f.replaceAll('\\', '/')).filter(f => f.endsWith('.js')).sort();
  const h = createHash('sha256');
  for (const f of files) h.update(f + '\0' + readFileSync(new URL(f, ROOT), 'utf8').replaceAll('\r\n', '\n') + '\0');
  return h.digest('hex').slice(0, 16);
}
