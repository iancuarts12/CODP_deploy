/**
 * Supply Issuance Template Processor
 *
 * WORKFLOW:
 * 1. Edit supply_template_source.odt in LibreOffice
 * 2. Run: node server/processSupplyTemplate.mjs
 * 3. supply_template.odt is regenerated — DO NOT edit supply_template.odt directly
 *
 * The data row must contain these plain-text placeholders (one row, one item):
 *   {d.supplyQuantity}, {d.supplyUnit}, {d.supplyDescription}
 *
 * Row repetition is handled directly in generateSupply.js (not via Carbone arrays).
 */

import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const JSZip = require('jszip');

const SOURCE = 'storage/templates/supply_template_source.odt';
const OUTPUT = 'storage/templates/supply_template.odt';

if (!fs.existsSync(SOURCE)) {
  console.error(`Source template not found: ${SOURCE}`);
  process.exit(1);
}

const zip = await JSZip.loadAsync(fs.readFileSync(SOURCE));
let xml = await zip.file('content.xml').async('string');

// --- Step 1: Fix vertical alignments ---
const midCount = (xml.match(/style:vertical-align="middle"/g) || []).length;
const botCount = (xml.match(/style:vertical-align="bottom"/g) || []).length;
xml = xml.split('style:vertical-align="middle"').join('style:vertical-align="top"');
xml = xml.split('style:vertical-align="bottom"').join('style:vertical-align="top"');
if (midCount + botCount > 0) console.log(`  ✓ Fixed ${midCount + botCount} vertical alignments`);

// --- Step 2: Remove form controls section ---
xml = xml.replace(/<office:forms[\s\S]*?<\/office:forms>/, '<office:forms form:automatic-focus="false" form:apply-design-mode="false"/>');

// --- Step 3: Save ---
zip.file('content.xml', xml);
const buf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
fs.writeFileSync(OUTPUT, buf);

// --- Step 4: Verify ---
const v = await JSZip.loadAsync(fs.readFileSync(OUTPUT));
const vx = await v.file('content.xml').async('string');
const found = [...vx.matchAll(/\{d\.[^}]+\}/g)].map(m => m[0]).filter((v, i, a) => a.indexOf(v) === i).sort();

console.log('\n✅ Done!');
console.log(`   Output: ${OUTPUT}`);
console.log(`   Placeholders (${found.length}): ${found.join(', ')}`);
