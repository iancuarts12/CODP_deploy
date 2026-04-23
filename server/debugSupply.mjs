import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire(import.meta.url);
const JSZip = require('jszip');

const zip = await JSZip.loadAsync(fs.readFileSync('storage/templates/supply_template.odt'));
const xml = await zip.file('content.xml').async('string');

// Find all table rows and show which have A8 cells
const rows = [...xml.matchAll(/<table:table-row[^>]*>([\s\S]*?)<\/table:table-row>/g)];
console.log(`Total rows: ${rows.length}\n`);

rows.forEach((r, i) => {
  const hasA8 = r[1].includes('Table1.A8');
  const hasB8 = r[1].includes('Table1.B8');
  const hasC8 = r[1].includes('Table1.C8');
  const text = r[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().substring(0, 80);
  if (hasA8 || hasB8 || hasC8) {
    console.log(`Row ${i+1} (BORDER ROW): ${text}`);
    console.log('  XML:', r[0].substring(0, 300));
  }
});
