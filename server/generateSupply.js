import path from 'path';
import { fileURLToPath } from 'url';
import { execFile } from 'child_process';
import fs from 'fs';
import { promisify } from 'util';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const JSZip = require('jszip');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const execFileAsync = promisify(execFile);

const TEMPLATE_PATH = path.join(__dirname, '../storage/templates/supply_template.odt');
const OUTPUT_DIR = path.join(__dirname, '../storage/supplies');
const LIBRE_OFFICE = 'C:\\Program Files\\LibreOffice\\program\\soffice.exe';

function escapeXml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildItemRow(item, paraStyle) {
  const qty  = escapeXml(item.supplyQuantity);
  const unit = escapeXml(item.supplyUnit);
  const desc = escapeXml(item.supplyDescription);
  return (
    `<table:table-row table:style-name="Table1.2">` +
    `<table:table-cell table:style-name="Table1.A3" office:value-type="string">` +
    `<text:p text:style-name="${paraStyle}">${qty}</text:p></table:table-cell>` +
    `<table:table-cell table:style-name="Table1.B3" office:value-type="string">` +
    `<text:p text:style-name="${paraStyle}">${unit}</text:p></table:table-cell>` +
    `<table:table-cell table:style-name="Table1.C3" table:number-columns-spanned="2" office:value-type="string">` +
    `<text:p text:style-name="${paraStyle}">${desc}</text:p></table:table-cell>` +
    `<table:covered-table-cell/>` +
    `</table:table-row>`
  );
}

/**
 * Pick a paragraph style with the right font size based on item count.
 * We inject a custom style only when we need to shrink.
 * ≤8 items  → P4 (11pt, normal)
 * ≤15 items → inject P4sm (8pt)
 * ≤25 items → inject P4sm (6pt)
 * >25 items → inject P4sm (5pt)
 */
function getFontSize(itemCount) {
  if (itemCount <= 8)  return null;   // use existing P4
  if (itemCount <= 15) return '8pt';
  if (itemCount <= 25) return '6pt';
  return '5pt';
}

export async function generateSupplyPdf(data) {
  if (!fs.existsSync(OUTPUT_DIR)) fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const dateStr = data.supplyDateIssued
    ? new Date(data.supplyDateIssued).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
    : new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  const items = data.items || [];
  const customFontSize = getFontSize(items.length);
  const paraStyle = customFontSize ? 'P4sm' : 'P4';

  const templateBuf = fs.readFileSync(TEMPLATE_PATH);
  const zip = await JSZip.loadAsync(templateBuf);
  let xml = await zip.file('content.xml').async('string');

  // 1. Inject a smaller paragraph style when needed
  if (customFontSize) {
    const smallStyle = `<style:style style:name="P4sm" style:family="paragraph" style:parent-style-name="Standard">` +
      `<style:paragraph-properties fo:text-align="center" style:justify-single-word="false"/>` +
      `<style:text-properties fo:font-size="${customFontSize}" style:font-size-asian="${customFontSize}" ` +
      `style:font-size-complex="${customFontSize}" style:font-name="Liberation Serif"/>` +
      `</style:style>`;
    xml = xml.replace('</office:automatic-styles>', smallStyle + '</office:automatic-styles>');
  }

  // 2. Scalar placeholders
  xml = xml.replace(/\{d\.supplyIssuedBy\}/g,           escapeXml(data.supplyIssuedBy));
  xml = xml.replace(/\{d\.supplyIssuedByPosition\}/g,   escapeXml(data.supplyIssuedByPosition));
  xml = xml.replace(/\{d\.supplyReceivedBy\}/g,         escapeXml(data.supplyReceivedBy));
  xml = xml.replace(/\{d\.supplyReceivedByposition\}/g, escapeXml(data.supplyReceivedByposition));
  xml = xml.replace(/\{d\.supplyDateIssued\}/g,         escapeXml(dateStr));

  // 3. Fix receiver position — split inline position onto its own paragraph
  xml = xml.replace(
    /<text:p text:style-name="P10"><text:s\/>Signature Over Printed Name <text:span text:style-name="T5"><text:s text:c="3"\/>([^<]*)<\/text:span><\/text:p>/,
    `<text:p text:style-name="P10">Signature Over Printed Name</text:p><text:p text:style-name="P11">$1</text:p>`
  );

  // 4. Replace template data row with one row per item
  const dataRowRegex = /<table:table-row[^>]*>(?:(?!<table:table-row).)*\{d\.supplyQuantity\}(?:(?!<table:table-row).)*<\/table:table-row>/s;
  const dataRowMatch = xml.match(dataRowRegex);
  if (dataRowMatch) {
    const newRows = items.length
      ? items.map(item => buildItemRow(item, paraStyle)).join('')
      : buildItemRow({ supplyQuantity: '', supplyUnit: '', supplyDescription: '' }, paraStyle);
    xml = xml.replace(dataRowMatch[0], newRows);
  }

  // 5. Remove empty filler rows (Table1.2 with no real content) — but NOT the border row (has A8/B8/C8 cells)
  xml = xml.replace(
    /<table:table-row table:style-name="Table1\.2">(?:<table:table-cell table:style-name="Table1\.[ABC]3"[^>]*>(?:<text:p[^/>][^>]*\/>|<text:p[^>]*>\s*<\/text:p>|<text:p[^>]*><text:s[^>]*\/><\/text:p>)<\/table:table-cell>|<table:covered-table-cell\/>)*<\/table:table-row>/g,
    ''
  );

  zip.file('content.xml', xml);

  // Switch to long bond paper (8.5×13in portrait) when items > 8
  if (items.length > 8) {
    const stylesXml = await zip.file('styles.xml').async('string');
    const patchedStyles = stylesXml
      .replace(/(fo:page-width=")[^"]*(" fo:page-height=")[^"]*(")/,  '$18.5in$213in$3')
      .replace(/style:print-orientation="landscape"/g, 'style:print-orientation="portrait"');
    zip.file('styles.xml', patchedStyles);

    // Adjust table width to fit portrait usable width (~6.93in) and reset negative margin
    xml = xml
      .replace(/style:width="8\.0076in"/, 'style:width="6.9252in"')
      .replace(/fo:margin-left="-0\.5528in"/, 'fo:margin-left="0in"');
    zip.file('content.xml', xml);  // re-save with portrait table adjustments
  }

  const timestamp = Date.now();
  const filledOdtPath = path.join(OUTPUT_DIR, `SUPPLY-${timestamp}.odt`);
  const filledBuf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  fs.writeFileSync(filledOdtPath, filledBuf);

  try {
    await execFileAsync(LIBRE_OFFICE, [
      '--headless', '--convert-to', 'pdf',
      '--outdir', OUTPUT_DIR,
      filledOdtPath,
    ]);
  } catch (err) {
    fs.unlink(filledOdtPath, () => {});
    throw new Error(`LibreOffice PDF conversion failed: ${err.message}`);
  }

  fs.unlink(filledOdtPath, () => {});

  const pdfFilename = `SUPPLY-${timestamp}.pdf`;
  if (!fs.existsSync(path.join(OUTPUT_DIR, pdfFilename))) {
    throw new Error('Supply PDF was not generated by LibreOffice');
  }

  return `/storage/supplies/${pdfFilename}`;
}
