/**
 * Test script for supply issuance PDF generation.
 * Run: node server/testSupply.mjs
 */
import { generateSupplyPdf } from './generateSupply.js';

const testData = {
  items: [
    { supplyQuantity: 5,  supplyUnit: 'pcs', supplyDescription: 'Bond Paper A4' },
    { supplyQuantity: 2,  supplyUnit: 'box', supplyDescription: 'Ballpen Black' },
    { supplyQuantity: 10, supplyUnit: 'pcs', supplyDescription: 'Folder Long' },
    { supplyQuantity: 3,  supplyUnit: 'pcs', supplyDescription: 'Stapler' },
    { supplyQuantity: 1,  supplyUnit: 'box', supplyDescription: 'Paper Clips' },
    { supplyQuantity: 4,  supplyUnit: 'pcs', supplyDescription: 'Scotch Tape' },
    { supplyQuantity: 6,  supplyUnit: 'pcs', supplyDescription: 'Correction Tape' },
    { supplyQuantity: 2,  supplyUnit: 'box', supplyDescription: 'Staple Wire' },
    { supplyQuantity: 8,  supplyUnit: 'pcs', supplyDescription: 'Pencil No. 2' },
    { supplyQuantity: 1,  supplyUnit: 'ream', supplyDescription: 'Bond Paper Legal' },
    { supplyQuantity: 5,  supplyUnit: 'pcs', supplyDescription: 'Highlighter Yellow' },
    { supplyQuantity: 3,  supplyUnit: 'pcs', supplyDescription: 'Permanent Marker' },
    { supplyQuantity: 2,  supplyUnit: 'box', supplyDescription: 'Rubber Band' },
    { supplyQuantity: 7,  supplyUnit: 'pcs', supplyDescription: 'Sticky Notes' },
    { supplyQuantity: 4,  supplyUnit: 'pcs', supplyDescription: 'Binder Clip Large' },
  ],
  supplyIssuedBy: 'Juan Dela Cruz',
  supplyIssuedByPosition: 'Supply Officer',
  supplyReceivedBy: 'Ana Gomez',
  supplyReceivedByposition: 'Records Officer',
  supplyDateIssued: new Date(),
};

console.log('Generating supply issuance PDF with 3 items...');
try {
  const pdfPath = await generateSupplyPdf(testData);
  console.log('✅ PDF generated:', pdfPath);
} catch (err) {
  console.error('❌ Error:', err.message);
}
