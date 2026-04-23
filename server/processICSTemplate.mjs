/**
 * ICS Template Processor
 *
 * WORKFLOW:
 * 1. Edit ICS_template_source.odt in LibreOffice (change titles, names, layout)
 * 2. Run: node server/processICSTemplate.mjs
 * 3. ICS_template.odt is regenerated with all placeholders intact
 *
 * ICS_template_source.odt = your editable design file (use form controls for dynamic fields)
 * ICS_template.odt        = the processed file used by the server (DO NOT edit directly)
 *
 * For the Transfer ICS template:
 * 1. Edit ICS_transfer_template_source.odt in LibreOffice
 * 2. Run: node server/processICSTemplate.mjs --transfer
 * 3. ICS_transfer_template.odt is regenerated
 */

import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const JSZip = require('jszip');

const isTransfer = process.argv.includes('--transfer');
const SOURCE = isTransfer
  ? 'storage/templates/ICS_transfer_template_source.odt'
  : 'storage/templates/ICS_template_source.odt';
const OUTPUT = isTransfer
  ? 'storage/templates/ICS_transfer_template.odt'
  : 'storage/templates/ICS_template.odt';

console.log(`Processing: ${SOURCE} -> ${OUTPUT}`);

if (!fs.existsSync(SOURCE)) {
  console.error(`Source template not found: ${SOURCE}`);
  process.exit(1);
}

const zip = await JSZip.loadAsync(fs.readFileSync(SOURCE));
let xml = await zip.file('content.xml').async('string');

// --- Step 1: Replace form controls with Carbone placeholders ---
const formBlock = xml.match(/<office:forms[\s\S]*?<\/office:forms>/)?.[0] || '';
const controls = [...formBlock.matchAll(/<form:\w+\s+form:name="([^"]+)"[^>]*(?:xml:id|form:id)="([^"]+)"/g)];

if (controls.length === 0) {
  console.log('No form controls found — template may already have plain-text placeholders.');
} else {
  console.log(`Found ${controls.length} form control(s):`);
  for (const m of controls) {
    const ctrlId = m[2];
    const fieldName = m[1];
    const placeholder = `{d.${fieldName}}`;

    const pRe = new RegExp(`(<text:p[^>]*>)((?:[^<]|<(?!/?text:p)[^>]*>)*?)<draw:control[^>]*draw:control="${ctrlId}"[^/]*/>([^<]*</text:p>)`, 'gs');
    let matched = false;
    xml = xml.replace(pRe, (match, open, before, after) => {
      matched = true;
      const label = before.replace(/<[^>]+>/g, '').trim();
      const suffix = after.replace(/<\/text:p>/, '').replace(/<[^>]+>/g, '').trim();
      return `${open}${[label, placeholder, suffix].filter(Boolean).join('')}</text:p>`;
    });
    if (!matched) {
      xml = xml.replace(new RegExp(`<draw:control[^>]*draw:control="${ctrlId}"[^/]*/>`, 'g'), placeholder);
    }
    console.log(`  ✓ ${ctrlId} (${fieldName}) -> ${placeholder}`);
  }
}

// --- Step 2: For ICS main template — fill empty data row cells ---
if (!isTransfer) {
  const cellMap = { 0: '{d.icsQuantity}', 1: '{d.icsUnit}', 4: '{d.icsDescription}', 5: '{d.icsInventoryItem}', 6: '{d.icsEstUsageLife}' };
  const cellStyleMap = { 4: 'P1' };
  xml = xml.replace(/(<table:table-row[^>]*>)((?:(?!<table:table-row).)*\{d\.icsUnitCost\}(?:(?!<table:table-row).)*<\/table:table-row>)/s, (m, rowOpen, rowContent) => {
    let i = 0;
    return rowOpen + rowContent.replace(/<table:table-cell([^>]*)>(.*?)<\/table:table-cell>/gs, (cm, attrs, content) => {
      const ph = cellMap[i];
      const style = cellStyleMap[i] || 'P3';
      i++;
      if (ph && content.replace(/<[^>]+>/g, '').trim() === '')
        return `<table:table-cell${attrs}><text:p text:style-name="${style}">${ph}</text:p></table:table-cell>`;
      return cm;
    });
  });

  // Center-align dateICS
  xml = xml.replace(/(<text:p)[^>]*>(\{d\.dateICS\})<\/text:p>/, '<text:p text:style-name="P1">{d.dateICS}</text:p>');
  // Left-align description
  xml = xml.replace(/(<text:p)[^>]*>(\{d\.icsDescription\})<\/text:p>/, '<text:p text:style-name="P3">{d.icsDescription}</text:p>');
}

// --- Step 3: Fix all vertical alignments to top ---
const midCount = (xml.match(/style:vertical-align="middle"/g) || []).length;
const botCount = (xml.match(/style:vertical-align="bottom"/g) || []).length;
xml = xml.split('style:vertical-align="middle"').join('style:vertical-align="top"');
xml = xml.split('style:vertical-align="bottom"').join('style:vertical-align="top"');
if (midCount + botCount > 0) console.log(`  ✓ Fixed ${midCount + botCount} vertical alignments to top`);

// --- Step 4: Remove form controls section ---
xml = xml.replace(/<office:forms[\s\S]*?<\/office:forms>/, '<office:forms form:automatic-focus="false" form:apply-design-mode="false"/>');

// --- Step 5: Save ---
zip.file('content.xml', xml);
const buf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
fs.writeFileSync(OUTPUT, buf);

// --- Step 6: Verify ---
const v = await JSZip.loadAsync(fs.readFileSync(OUTPUT));
const vx = await v.file('content.xml').async('string');
const found = [...vx.matchAll(/\{d\.[^}]+\}/g)].map(m => m[0]).filter((v, i, a) => a.indexOf(v) === i).sort();

console.log('\n✅ Done!');
console.log(`   Source: ${SOURCE}`);
console.log(`   Output: ${OUTPUT}`);
console.log(`   Placeholders (${found.length}): ${found.join(', ')}`);
