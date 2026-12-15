const URL_ = 'https://zenodo.org/api/records/8010312/files/UEyes_dataset.zip/content';
const SIZE = 12912746325;
import { execFileSync } from 'node:child_process';
const range = async (a, b) => execFileSync('curl', ['-sfL', '-r', `${a}-${b}`, URL_], { maxBuffer: 1 << 30 });
const tail = await range(SIZE - 65536, SIZE - 1);
const loc = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 0x06, 0x07]));
let cdOff, cdSize;
if (loc >= 0) { const z64 = Number(tail.readBigUInt64LE(loc + 8)); const rec = z64 >= SIZE - 65536 ? tail.subarray(z64 - (SIZE - 65536)) : await range(z64, z64 + 100); cdSize = Number(rec.readBigUInt64LE(40)); cdOff = Number(rec.readBigUInt64LE(48)); }
else { const e = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06])); cdSize = tail.readUInt32LE(e + 12); cdOff = tail.readUInt32LE(e + 16); }
console.log('central directory', cdOff, cdSize);
const cd = await range(cdOff, cdOff + cdSize - 1);
const files = []; let o = 0;
while (o < cd.length && cd.readUInt32LE(o) === 0x02014b50) {
  const nl = cd.readUInt16LE(o + 28), ex = cd.readUInt16LE(o + 30), cm = cd.readUInt16LE(o + 32);
  let cs = cd.readUInt32LE(o + 20), us = cd.readUInt32LE(o + 24), lo = cd.readUInt32LE(o + 42);
  const name = cd.toString('utf8', o + 46, o + 46 + nl);
  let e = o + 46 + nl; const end = e + ex;
  while (e < end) { const id = cd.readUInt16LE(e), sz = cd.readUInt16LE(e + 2); if (id === 1) { let p = e + 4; if (us === 0xffffffff) { us = Number(cd.readBigUInt64LE(p)); p += 8; } if (cs === 0xffffffff) { cs = Number(cd.readBigUInt64LE(p)); p += 8; } if (lo === 0xffffffff) { lo = Number(cd.readBigUInt64LE(p)); p += 8; } } e += 4 + sz; }
  files.push({ name, cs, us, lo, method: cd.readUInt16LE(o + 10) }); o = end + cm;
}
(await import('node:fs')).writeFileSync(process.argv[2], JSON.stringify(files));
const dirs = {}; for (const f of files) { const d = f.name.split('/').slice(0, 3).join('/'); dirs[d] = dirs[d] || [0, 0]; dirs[d][0]++; dirs[d][1] += f.cs; }
for (const [d, [n, s]] of Object.entries(dirs).sort()) if (n > 1) console.log(d, n, (s / 1e6).toFixed(1) + 'MB');
