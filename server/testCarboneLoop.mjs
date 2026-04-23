/**
 * Minimal test: create a tiny ODT with a table row loop and render it with Carbone
 * to verify Carbone ODT row repetition works at all.
 */
import carbone from 'carbone';
import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire(import.meta.url);
const JSZip = require('jszip');

// Minimal ODT content.xml with a 2-column table and one data row using Carbone array syntax
const contentXml = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content
  xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
  xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0"
  xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"
  xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0"
  office:version="1.3">
<office:body><office:text>
<table:table table:name="T1">
  <table:table-column/>
  <table:table-column/>
  <table:table-row>
    <table:table-cell><text:p>Name</text:p></table:table-cell>
    <table:table-cell><text:p>Value</text:p></table:table-cell>
  </table:table-row>
  <table:table-row>
    <table:table-cell><text:p>{d.rows[i].name}</text:p></table:table-cell>
    <table:table-cell><text:p>{d.rows[i+1].value}</text:p></table:table-cell>
  </table:table-row>
</table:table>
</office:text></office:body>
</office:document-content>`;

// Build a minimal ODT zip
const zip = new JSZip();
zip.file('mimetype', 'application/vnd.oasis.opendocument.text');
zip.file('content.xml', contentXml);
zip.file('META-INF/manifest.xml', `<?xml version="1.0" encoding="UTF-8"?>
<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0">
  <manifest:file-entry manifest:full-path="/" manifest:media-type="application/vnd.oasis.opendocument.text"/>
  <manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>
</manifest:manifest>`);

const odtBuf = await zip.generateAsync({ type: 'nodebuffer' });
const templatePath = 'storage/supplies/TEST-template.odt';
const outputPath = 'storage/supplies/TEST-output.odt';
fs.writeFileSync(templatePath, odtBuf);

const data = {
  rows: [
    { name: 'Bond Paper', value: '5 pcs' },
    { name: 'Ballpen',    value: '2 box' },
    { name: 'Folder',     value: '10 pcs' },
  ]
};

carbone.render(templatePath, data, async (err, result) => {
  if (err) { console.error('Carbone error:', err); return; }
  fs.writeFileSync(outputPath, result);

  // Inspect result
  const outZip = await JSZip.loadAsync(result);
  const xml = await outZip.file('content.xml').async('string');
  const rows = [...xml.matchAll(/<table:table-row>([\s\S]*?)<\/table:table-row>/g)];
  console.log(`Rows in output: ${rows.length}`);
  rows.forEach((r, i) => {
    const text = r[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    console.log(`  Row ${i+1}: ${text}`);
  });
});
