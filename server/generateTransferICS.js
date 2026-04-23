import carbone from 'carbone';
import path from 'path';
import { fileURLToPath } from 'url';
import { execFile } from 'child_process';
import fs from 'fs';
import { promisify } from 'util';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const execFileAsync = promisify(execFile);

const TEMPLATE_PATH = path.join(__dirname, '../storage/templates/ICS_transfer_template.odt');
const OUTPUT_DIR = path.join(__dirname, '../storage/properties');
const LIBRE_OFFICE = 'C:\\Program Files\\LibreOffice\\program\\soffice.exe';

export async function generateTransferICSPdf(data) {
  const unitCostNum = parseFloat(data.unitCost) || 0;
  const qty = parseInt(data.quantity) || 1;

  const templateData = {
    tICS_quantity: qty,
    tICS_unit: data.unit ?? '',
    tICS_unitCost: unitCostNum ? `PHP ${unitCostNum.toLocaleString('en-PH', { minimumFractionDigits: 2 })}` : '',
    tICS_totalCost: (unitCostNum * qty) ? `PHP ${(unitCostNum * qty).toLocaleString('en-PH', { minimumFractionDigits: 2 })}` : '',
    tICS_description: data.descriptions ?? '',
    tICS_inventoryNo: data.inventoryItemNumber ?? '',
    tICS_Est: data.estimatedUsefulLife ?? '',
    tICS_senderName: data.senderName ?? '',
    tICS_senderPosition: data.senderPosition ?? '',
    tICS_recieverName: data.receiverName ?? '',
    tICS_receiverPosition: data.receiverPosition ?? '',
    tICS_date: data.transferDate
      ? new Date(data.transferDate).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
      : new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' }),
  };

  const timestamp = Date.now();
  const filledOdtPath = path.join(OUTPUT_DIR, `TICS-${timestamp}.odt`);

  await new Promise((resolve, reject) => {
    carbone.render(TEMPLATE_PATH, templateData, (err, result) => {
      if (err) return reject(err);
      fs.writeFile(filledOdtPath, result, (e) => e ? reject(e) : resolve());
    });
  });

  try {
    await execFileAsync(LIBRE_OFFICE, ['--headless', '--convert-to', 'pdf', '--outdir', OUTPUT_DIR, filledOdtPath]);
  } catch (err) {
    fs.unlink(filledOdtPath, () => {});
    throw new Error(`LibreOffice conversion failed: ${err.message}`);
  }

  fs.unlink(filledOdtPath, () => {});

  const pdfFilename = `TICS-${timestamp}.pdf`;
  if (!fs.existsSync(path.join(OUTPUT_DIR, pdfFilename))) {
    throw new Error('Transfer ICS PDF was not generated');
  }

  return `/storage/properties/${pdfFilename}`;
}
