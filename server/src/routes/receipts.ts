import { RoleType } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { authenticate } from '../middleware/auth.js';
import { canAccessStudent, resolveBranchFilter } from '../middleware/rbac.js';
import { buildReceiptPdfBuffer } from '../services/receiptPdf.js';
import { createRouter } from '../utils/createRouter.js';

const router = createRouter();

router.get('/', authenticate, async (req, res) => {
  const { branchId, studentId, search } = req.query as Record<string, string | undefined>;
  const where: Record<string, unknown> = {};

  if (req.user!.roleType === RoleType.STUDENT) {
    where.studentId = req.user!.studentId;
  } else if (req.user!.roleType === RoleType.PARENT) {
    where.studentId =
      studentId && req.user!.linkedStudentIds.includes(studentId)
        ? studentId
        : { in: req.user!.linkedStudentIds };
  } else if (req.user!.roleType === RoleType.TEACHER) {
    res.status(403).json({ error: 'Teachers do not have access to fee receipts' });
    return;
  } else {
    const scopedBranchId = resolveBranchFilter(req.user!, branchId);
    if (scopedBranchId) where.branchId = scopedBranchId;
    if (studentId) where.studentId = studentId;
  }

  if (search) {
    where.OR = [
      { receiptNumber: { contains: search, mode: 'insensitive' } },
      { studentName: { contains: search, mode: 'insensitive' } },
      { studentCode: { contains: search, mode: 'insensitive' } },
      { transactionRef: { contains: search, mode: 'insensitive' } },
    ];
  }

  const receipts = await prisma.receipt.findMany({
    where,
    include: {
      branch: true,
    },
    orderBy: [{ paymentDate: 'desc' }, { createdAt: 'desc' }],
  });

  res.json(receipts);
});

router.get('/:id', authenticate, async (req, res) => {
  const id = String(req.params.id);
  const receipt = await prisma.receipt.findUnique({
    where: { id },
    include: { branch: true },
  });

  if (!receipt) {
    res.status(404).json({ error: 'Receipt not found' });
    return;
  }

  const allowed = await canAccessStudent(req.user!, receipt.studentId);
  if (!allowed || req.user!.roleType === RoleType.TEACHER) {
    res.status(403).json({ error: 'Access denied to this receipt' });
    return;
  }

  const settings = await prisma.academySettings.findUnique({ where: { id: 'default' } });
  res.json({ receipt, settings });
});

router.get('/:id/pdf', authenticate, async (req, res) => {
  const id = String(req.params.id);
  const receipt = await prisma.receipt.findUnique({
    where: { id },
    include: { branch: true },
  });

  if (!receipt) {
    res.status(404).json({ error: 'Receipt not found' });
    return;
  }

  const allowed = await canAccessStudent(req.user!, receipt.studentId);
  if (!allowed || req.user!.roleType === RoleType.TEACHER) {
    res.status(403).json({ error: 'Access denied to this receipt' });
    return;
  }

  const settings =
    (await prisma.academySettings.findUnique({ where: { id: 'default' } })) ??
    ({
      id: 'default',
      academyName: 'Lakshya Academy',
      tagline: 'Precision Learning & Academic Excellence',
      logoUrl: null,
      email: 'admissions@lakshyaacademy.edu.in',
      phone: '+91 20 2553 8400',
      website: 'https://lakshyaacademy.edu.in',
      address: 'Pune',
      gstNumber: null,
      receiptPrefix: 'LA-RCP',
      receiptFooterNote: 'Official fee receipt from Lakshya Academy.',
      authorizedSignatory: 'Controller of Finance',
      defaultLateFee: 0,
      reminderDaysBefore: 5,
      reminderOnDueDate: true,
      reminderDaysAfter: 3,
      enableSmsReminders: false,
      enableWhatsappReminders: false,
      updatedAt: new Date(),
    } as never);

  const pdfBuffer = await buildReceiptPdfBuffer({
    receipt,
    branch: receipt.branch,
    settings,
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${receipt.receiptNumber}.pdf"`);
  res.send(pdfBuffer);
});

export default router;
