import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

// args: <jsonPath> <outDir> <startDate> <endDate> [perSheet] [thumbW]
const [jsonPath, outDir, startDate, endDate, perSheetArg, thumbWArg] = process.argv.slice(2);
const perSheet = parseInt(perSheetArg || '48', 10);
const thumbW = parseInt(thumbWArg || '180', 10);
const cols = parseInt(process.env.COLS || '8', 10);
const labelH = 16;
const pad = 4;

const all = JSON.parse(fs.readFileSync(jsonPath, 'utf-8').replace(/^\uFEFF/, ''));
const inRange = all.filter(r => r.date && r.date >= startDate && r.date <= endDate + ' 23:59:59');
console.log(`In range ${startDate}..${endDate}: ${inRange.length}`);

fs.mkdirSync(outDir, { recursive: true });

const cellW = thumbW + pad * 2;
const thumbH = Math.round(thumbW * 0.75); // 4:3 cells
const cellH = thumbH + labelH + pad * 2;

function esc(s){return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}

let sheetIdx = 0;
for (let i = 0; i < inRange.length; i += perSheet) {
  const batch = inRange.slice(i, i + perSheet);
  const rows = Math.ceil(batch.length / cols);
  const W = cols * cellW;
  const H = rows * cellH;
  const composites = [];
  for (let j = 0; j < batch.length; j++) {
    const r = batch[j];
    const gx = (j % cols) * cellW;
    const gy = Math.floor(j / cols) * cellH;
    const globalIdx = i + j; // index within range
    try {
      const buf = await sharp(r.path)
        .rotate()
        .resize(thumbW, thumbH, { fit: 'cover' })
        .jpeg({ quality: 70 })
        .toBuffer();
      composites.push({ input: buf, left: gx + pad, top: gy + pad });
    } catch (e) {
      // placeholder for undecodable (e.g. HEIC)
      const ph = Buffer.from(`<svg width="${thumbW}" height="${thumbH}"><rect width="100%" height="100%" fill="#333"/><text x="50%" y="50%" fill="#fff" font-size="12" text-anchor="middle">no preview</text></svg>`);
      composites.push({ input: await sharp(ph).png().toBuffer(), left: gx + pad, top: gy + pad });
    }
    const label = `${globalIdx} ${r.name} ${r.date.slice(5,10)}`;
    const svg = Buffer.from(`<svg width="${cellW}" height="${labelH}"><rect width="100%" height="100%" fill="#000"/><text x="2" y="12" fill="#0f0" font-size="11" font-family="monospace">${esc(label)}</text></svg>`);
    composites.push({ input: svg, left: gx, top: gy + pad + thumbH + pad });
  }
  const sheetPath = path.join(outDir, `sheet_${String(sheetIdx).padStart(2,'0')}_${i}-${i+batch.length-1}.jpg`);
  await sharp({ create: { width: W, height: H, channels: 3, background: '#111' } })
    .composite(composites)
    .jpeg({ quality: 72 })
    .toFile(sheetPath);
  console.log(`wrote ${sheetPath} (${batch.length} imgs, idx ${i}-${i+batch.length-1})`);
  sheetIdx++;
}
console.log('done');
