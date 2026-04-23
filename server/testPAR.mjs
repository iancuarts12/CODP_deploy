import fs from 'fs';
import path from 'path';
import pool from './db.js';
import { generatePARPdf } from './generatePAR.js';

const conn = await pool.getConnection();
const [emps] = await conn.query(`SELECT firstName, lastName, position FROM employeemanagement LIMIT 1`);
conn.release();

if (!emps.length) { console.log('No employees found'); process.exit(1); }

const emp = emps[0];
const fullName = `${emp.firstName} ${emp.lastName}`.trim();
console.log(`Employee: ${fullName} | ${emp.position}`);

const result = await generatePARPdf({
  quantity: 1,
  unit: 'pcs',
  description: 'Test Laptop',
  propertyName: 'Test Laptop',
  propertyID: 'PROP-2026-TEST',
  dateAcquired: '2026-01-15',
  unitCost: '75000',
  poNo: 'PO-001',
  invoiceNo: 'INV-001',
  supplier: 'Test Supplier',
  employeePAR: fullName,
  employeePosition: emp.position || 'N/A',
});

console.log('✓ PDF generated:', result);
const pdfPath = path.join('storage/properties', path.basename(result));
console.log('✓ File exists:', fs.existsSync(pdfPath));
console.log('✓ File size:', fs.statSync(pdfPath).size, 'bytes');
process.exit(0);
