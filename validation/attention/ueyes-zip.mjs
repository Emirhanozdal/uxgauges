// Fetch one member of the remote zip by range and print it (small text files only).
import { execFileSync as run } from 'node:child_process';
const execFileSync = (cmd, args, o = {}) => { for (let i = 0; ; i++) { try { return run(cmd, ['--max-time', '60', '--retry', '3', ...args], o); } catch (e) { if (i >= 3) throw e; } } };
import { readFileSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
const URL_ = 'https://zenodo.org/api/records/8010312/files/UEyes_dataset.zip/content';
const files = JSON.parse(readFileSync(new URL('./ueyes-files.json', import.meta.url)));
export function member(name) {
  const f = files.find((x) => x.name === name); if (!f) throw new Error('no ' + name);
  const head = execFileSync('curl', ['-sfL', '-r', `${f.lo}-${f.lo + 29}`, URL_]);
  const start = f.lo + 30 + head.readUInt16LE(26) + head.readUInt16LE(28);
  const d = execFileSync('curl', ['-sfL', '-r', `${start}-${start + f.cs - 1}`, URL_], { maxBuffer: 1 << 30 });
  return f.method === 8 ? inflateRawSync(d) : d;
}
if (process.argv[1]?.endsWith('get.mjs') && process.argv[2]) process.stdout.write(member(process.argv[2]));
