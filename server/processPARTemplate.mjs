/**
 * PAR Template Processor
 * 
 * WORKFLOW:
 * 1. Edit PAR_template_source.odt in LibreOffice (change titles, names, layout)
 * 2. Run: node server/processPARTemplate.mjs
 * 3. The script reads the source, injects Carbone placeholders, saves to PAR_template.odt
 * 
 * PAR_template_source.odt = your editable design file (use form controls for dynamic fields)
 * PAR_template.odt        = the processed file used by the server (DO NOT edit directly)
 */

import fs from 'fs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const JSZip = require('jszip');

const SOURCE = 'storage/templates/PAR_template_source.odt';
const OUTPUT = 'storage/templates/PAR_template.odt';

if (!fs.existsSync(SOURCE)) {
  console.error(`Source template not found: ${SOURCE}`);
  console.error('Copy your design template to PAR_template_source.odt first.');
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

// --- Step 2: Replace static remarks text with conditional placeholder ---
const remarksParaRe = /<text:p[^>]*>(?:[^<]|<(?!\/text:p)[^>]*>)*For the official use of[\s\S]*?<\/text:p>/g;
const remarksMatches = xml.match(remarksParaRe);
if (remarksMatches) {
  remarksMatches.forEach(m => {
    const styleMatch = m.match(/text:style-name="([^"]+)"/);
    const style = styleMatch ? styleMatch[1] : 'P3';
    xml = xml.replace(m, `<text:p text:style-name="${style}">{d.PAR_transferRemarks}</text:p>`);
  });
  console.log('  ✓ Replaced static remarks with {d.PAR_transferRemarks}');
}

// --- Step 3: Fix all vertical alignments to top ---
const midCount = (xml.match(/style:vertical-align="middle"/g) || []).length;
const botCount = (xml.match(/style:vertical-align="bottom"/g) || []).length;
xml = xml.split('style:vertical-align="middle"').join('style:vertical-align="top"');
xml = xml.split('style:vertical-align="bottom"').join('style:vertical-align="top"');
if (midCount + botCount > 0) console.log(`  ✓ Fixed ${midCount + botCount} vertical alignments to top`);

// --- Step 4: Remove form controls section ---
xml = xml.replace(/<office:forms[\s\S]*?<\/office:forms>/, '<office:forms form:automatic-focus="false" form:apply-design-mode="false"/>');

// --- Step 5: Save to output ---
zip.file('content.xml', xml);
const buf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
fs.writeFileSync(OUTPUT, buf);

// --- Step 6: Verify ---
const v = await JSZip.loadAsync(fs.readFileSync(OUTPUT));
const vx = await v.file('content.xml').async('string');
const found = [...vx.matchAll(/\{d\.[^}]+\}/g)].map(m => m[0]).filter((v, i, a) => a.indexOf(v) === i).sort();
const staticRemains = vx.includes('For the official use of');

console.log('\n✅ Done!');
console.log(`   Source: ${SOURCE}`);
console.log(`   Output: ${OUTPUT}`);
console.log(`   Placeholders (${found.length}): ${found.join(', ')}`);
if (staticRemains) console.warn('   ⚠ Static remarks text still present — check template');
