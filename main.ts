import { existsSync, readFileSync, mkdirSync, copyFileSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const dir = dirname(fileURLToPath(import.meta.url));
const src = join(dir, "entry.jpg");
if (!existsSync(src)) { console.error("entry.jpg missing"); process.exit(1); }
const b = readFileSync(src);
const srcStat = statSync(src);
if (!srcStat.isFile()) { console.error("entry.jpg is not a regular file"); process.exit(1); }
if (srcStat.size !== b.length) { console.error(`entry.jpg size mismatch: stat ${srcStat.size} bytes, buffer ${b.length} bytes`); process.exit(1); }
const MIN_FILE_BYTES = 100_000;
if (b.length < MIN_FILE_BYTES) { console.error(`entry.jpg too small: ${b.length} bytes (minimum ${MIN_FILE_BYTES})`); process.exit(1); }
if (b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) { console.error("not JPEG (magic)"); process.exit(1); }
if (b[b.length-2] !== 0xff || b[b.length-1] !== 0xd9) { console.error("not JPEG (end marker)"); process.exit(1); }
// Parse JPEG segments; a Start-Of-Frame (SOF) segment carrying the
// dimensions must be found before the scan data — it is not optional.
let w=0,h=0;
for (let i=2;i<b.length-9;) {
  if (b[i]!==0xff){ console.error(`invalid JPEG segment marker at offset ${i}`); process.exit(1); }
  const m=b[i+1];
  if (m===0xd9||m===0xda) break;
  const len=b.readUInt16BE(i+2);
  if (len<2 || i+2+len>b.length) { console.error(`invalid JPEG segment length ${len} at offset ${i}`); process.exit(1); }
  if ([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(m)) {
    if (len<7) { console.error("JPEG SOF segment too short"); process.exit(1); }
    h=b.readUInt16BE(i+5); w=b.readUInt16BE(i+7); break;
  }
  i+=2+len;
}
if (!w || !h) { console.error("JPEG SOF parse failed: no dimensions found"); process.exit(1); }
if (w!==h) { console.error(`entry.jpg must be square, got ${w}x${h}`); process.exit(1); }
if (w<1024||h<1024) { console.error(`too small ${w}x${h}`); process.exit(1); }
const outDir = process.env.OUTPUT_DIR || "/output";
mkdirSync(outDir,{recursive:true});
const dest = join(outDir,"entry.jpg");
copyFileSync(src,dest);
const outSize = statSync(dest).size;
if (outSize !== b.length) { console.error(`output size mismatch: source ${b.length} bytes, output ${outSize} bytes`); process.exit(1); }
console.log(`entry.jpg ${w}x${h} ${outSize} bytes -> ${dest}`);
