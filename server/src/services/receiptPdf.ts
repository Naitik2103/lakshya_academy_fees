import PDFDocument from 'pdfkit';
import type { AcademySettings, Branch, Receipt } from '@prisma/client';

function formatInr(amount: number): string {
  return `INR ${amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function buildReceiptPdfBuffer(params: {
  receipt: Receipt;
  branch: Branch;
  settings: AcademySettings;
}): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const { receipt, branch, settings } = params;
    const doc = new PDFDocument({ size: 'A4', margin: 44 });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', (err: Error) => reject(err));

    const navy = '#142B4A';
    const royal = '#3157C8';
    const softBlue = '#EEF3FF';
    const slate = '#64748B';
    const dark = '#182230';
    const border = '#CBD5E1';

    // Top accent bar
    doc.rect(0, 0, doc.page.width, 8).fill(navy);

    // Logo Emblem (geometric crest)
    doc.save();
    doc.roundedRect(44, 36, 40, 40, 8).fill(navy);
    doc.path('M 54 64 L 64 46 L 74 64 L 68 64 L 64 56 L 60 64 Z').fill('#FFFFFF');
    doc.circle(64, 49, 2.5).fill(royal);
    doc.restore();

    // Academy Header
    doc.fillColor(navy).font('Helvetica-Bold').fontSize(18).text(settings.academyName.toUpperCase(), 96, 36);
    doc.fillColor(slate).font('Helvetica').fontSize(9.5).text(settings.tagline, 96, 58);
    doc.fillColor(slate).fontSize(8.5).text(`${branch.name} • ${branch.address}, ${branch.city} ${branch.pincode}`, 96, 72);
    doc.text(`Phone: ${branch.phone} • Email: ${branch.email}${settings.gstNumber ? ` • GSTIN: ${settings.gstNumber}` : ''}`, 96, 84);

    // Official Receipt Badge
    doc.roundedRect(408, 36, 143, 52, 6).fill(softBlue);
    doc.fillColor(royal).font('Helvetica-Bold').fontSize(9).text('OFFICIAL FEE RECEIPT', 418, 45);
    doc.fillColor(navy).font('Helvetica-Bold').fontSize(11).text(receipt.receiptNumber, 418, 60);
    doc.fillColor(slate).font('Helvetica').fontSize(8).text(`Issued: ${new Date(receipt.paymentDate).toLocaleDateString('en-IN')}`, 418, 75);

    doc.moveTo(44, 108).lineTo(551, 108).strokeColor(border).lineWidth(1).stroke();

    // Student & Payment Metadata Box
    doc.roundedRect(44, 124, 507, 102, 6).strokeColor(border).lineWidth(1).stroke();
    doc.fillColor(navy).font('Helvetica-Bold').fontSize(9.5).text('STUDENT & ACADEMIC DETAILS', 58, 136);

    const leftX = 58;
    const rightX = 315;
    let y = 156;

    doc.font('Helvetica').fontSize(9).fillColor(slate).text('Student Name', leftX, y);
    doc.font('Helvetica-Bold').fillColor(dark).text(receipt.studentName, leftX + 88, y);
    doc.font('Helvetica').fillColor(slate).text('Student ID', rightX, y);
    doc.font('Helvetica-Bold').fillColor(dark).text(receipt.studentCode, rightX + 84, y);

    y += 20;
    doc.font('Helvetica').fillColor(slate).text('Course', leftX, y);
    doc.font('Helvetica-Bold').fillColor(dark).text(receipt.courseName, leftX + 88, y, { width: 155 });
    doc.font('Helvetica').fillColor(slate).text('Class / Batch', rightX, y);
    doc.font('Helvetica-Bold').fillColor(dark).text(receipt.className, rightX + 84, y);

    y += 22;
    doc.font('Helvetica').fillColor(slate).text('Payment Method', leftX, y);
    doc.font('Helvetica-Bold').fillColor(dark).text(receipt.paymentMethod.replace(/_/g, ' '), leftX + 88, y);
    doc.font('Helvetica').fillColor(slate).text('Transaction ID', rightX, y);
    doc.font('Helvetica-Bold').fillColor(dark).text(receipt.transactionRef || receipt.feePaymentId.slice(0, 14), rightX + 84, y);

    // Financial Breakdown Table
    const tableTop = 248;
    doc.roundedRect(44, tableTop, 507, 28, 4).fill(navy);
    doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(9.5);
    doc.text('DESCRIPTION', 60, tableTop + 9);
    doc.text('AMOUNT', 430, tableTop + 9, { width: 105, align: 'right' });

    const rowY1 = tableTop + 42;
    doc.fillColor(dark).font('Helvetica').fontSize(10).text('Previous Outstanding Balance', 60, rowY1);
    doc.font('Helvetica-Bold').text(formatInr(Number(receipt.previousBalance)), 410, rowY1, { width: 125, align: 'right' });

    doc.moveTo(58, rowY1 + 20).lineTo(537, rowY1 + 20).strokeColor('#E2E8F0').stroke();

    const rowY2 = rowY1 + 32;
    doc.fillColor(dark).font('Helvetica-Bold').fontSize(10.5).text(`Amount Paid (${receipt.paymentMethod.replace(/_/g, ' ')})`, 60, rowY2);
    doc.fillColor('#059669').font('Helvetica-Bold').fontSize(11).text(formatInr(Number(receipt.amountPaid)), 410, rowY2, { width: 125, align: 'right' });

    doc.moveTo(58, rowY2 + 22).lineTo(537, rowY2 + 22).strokeColor('#E2E8F0').stroke();

    const rowY3 = rowY2 + 34;
    doc.roundedRect(44, rowY3 - 8, 507, 32, 4).fill('#F3F5F8');
    doc.fillColor(navy).font('Helvetica-Bold').fontSize(10.5).text('Remaining Fee Balance', 60, rowY3 + 2);
    doc.fillColor(navy).font('Helvetica-Bold').fontSize(11).text(formatInr(Number(receipt.remainingBalance)), 410, rowY3 + 2, { width: 125, align: 'right' });

    // Status stamp
    const statusLabel = Number(receipt.remainingBalance) <= 0 ? 'PAID IN FULL' : 'PARTIAL PAYMENT VERIFIED';
    doc.roundedRect(44, rowY3 + 44, 185, 26, 4).fill(softBlue);
    doc.fillColor(royal).font('Helvetica-Bold').fontSize(9).text(statusLabel, 56, rowY3 + 52);

    // Signature Block
    const sigY = rowY3 + 95;
    doc.moveTo(375, sigY).lineTo(535, sigY).strokeColor(navy).lineWidth(1).stroke();
    doc.fillColor(navy).font('Helvetica-Bold').fontSize(9.5).text(settings.authorizedSignatory, 360, sigY + 8, { width: 190, align: 'center' });
    doc.fillColor(slate).font('Helvetica').fontSize(8.5).text(`Issued by: ${receipt.issuedBy}`, 360, sigY + 22, { width: 190, align: 'center' });

    // Footer
    doc.moveTo(44, 748).lineTo(551, 748).strokeColor(border).lineWidth(0.75).stroke();
    doc.fillColor(slate).font('Helvetica').fontSize(8).text(settings.receiptFooterNote, 44, 758, { width: 507, align: 'center' });

    doc.end();
  });
}
