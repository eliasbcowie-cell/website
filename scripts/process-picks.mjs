import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const [picksJson, outDir, prefix] = process.argv.slice(2);
const picks = JSON.parse(fs.readFileSync(picksJson, 'utf-8').replace(/^\uFEFF/, ''));
fs.mkdirSync(outDir, { recursive: true });

let n = 0;
for (const p of picks) {
  n++;
  const out = path.join(outDir, `${prefix}${String(n).padStart(2, '0')}.jpg`);
  const info = await sharp(p.path)
    .rotate()
    .resize(1800, 1800, { fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 82, progressive: true })
    .toFile(out);
  console.log(`${out}  ${info.width}x${info.height}  ${Math.round(info.size/1024)}KB   <- ${p.name}`);
}
console.log('done', n);
