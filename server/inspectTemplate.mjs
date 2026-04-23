import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire(import.meta.url);
const JSZip = require('jszip');

const buf = fs.readFileSync('storage/templates/supply_template.odt');
const zip = await JSZip.loadAsync(buf);
const content = await zip.file('content.xml').async('string');
const styles = await zip.file('styles.xml').async('string');

// Full automatic styles
const autoStyles = content.match(/<office:automatic-styles>([\s\S]*?)<\/office:automatic-styles>/)?.[1] ?? '';
console.log('=== AUTOMATIC STYLES ===');
console.log(autoStyles);

// Full table
const tableStart = content.indexOf('<table:table ');
const tableEnd = content.indexOf('</table:table>') + '</table:table>'.length;
console.log('\n=== TABLE XML ===');
console.log(content.substring(tableStart, tableEnd));

// Page layout from styles.xml
const pageLayout = styles.match(/<style:page-layout[\s\S]*?<\/style:page-layout>/)?.[0] ?? '';
console.log('\n=== PAGE LAYOUT ===');
console.log(pageLayout);
