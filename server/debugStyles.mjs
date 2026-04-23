import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const require = createRequire(import.meta.url);
const JSZip = require('jszip');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const templatePath = path.join(__dirname, '../storage/templates/supply_template.odt');

const zip = await JSZip.loadAsync(fs.readFileSync(templatePath));
const styles = await zip.file('styles.xml').async('string');

// Find the page-layout-properties
const match = styles.match(/<style:page-layout-properties[^>]*/);
console.log('Page layout props:', match?.[0]);
