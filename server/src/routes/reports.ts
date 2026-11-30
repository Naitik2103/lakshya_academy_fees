import { FeeStatus, PaymentMethod, PaymentRecordStatus, RoleType } from '@prisma/client';
import * as XLSX from 'xlsx';
import { prisma } from '../config/prisma.js';
import { authenticate } from '../middleware/auth.js';
import { requireRoles, resolveBranchFilter } from '../middleware/rbac.js';
import { createRouter } from '../utils/createRouter.js';

const router = createRouter();

function buildDateFilter(fromDate?: string, toDate?: string) {
  if (!fromDate && !toDate) return undefined;
  const range: { gte?: Date; lte?: Date } = {};
  if (fromDate) range.gte = new Date(fromDate);
  if (toDate) {
    const end = new Date(toDate);
    end.setHours(23, 59, 59, 999);
    range.lte = end;
  }
  return range;
}

router.get(
  '/summary',
  authenticate,
  requireRoles(RoleType.SUPER_ADMIN, RoleType.BRANCH_ADMIN),
  async (req, res) => {
    const { branchId, classId, batchId, paymentMethod, fromDate, toDate } = req.query as Record<
      string,
      string | undefined
    >;

    const scopedBranchId = resolveBranchFilter(req.user!, branchId);
    const dateRange = buildDateFilter(fromDate, toDate);

    const paymentWhere: Record<string, unknown> = {
      status: PaymentRecordStatus.VERIFIED,
    };
    if (scopedBranchId) paymentWhere.branchId = scopedBranchId;
    if (paymentMethod && paymentMethod !== 'ALL') {
      paymentWhere.paymentMethod = paymentMethod as PaymentMethod;
    }
    if (dateRange) paymentWhere.paymentDate = dateRange;

    if (classId && classId !== 'ALL') {
      paymentWhere.student = { ...(paymentWhere.student as object), classId };
    }
    if (batchId && batchId !== 'ALL') {
      paymentWhere.student = { ...(paymentWhere.student as object), batchId };
    }

    const assignmentWhere: Record<string, unknown> = {};
    const studentFilter: Record<string, unknown> = {};
    if (scopedBranchId) studentFilter.branchId = scopedBranchId;
    if (classId && classId !== 'ALL') studentFilter.classId = classId;
    if (batchId && batchId !== 'ALL') studentFilter.batchId = batchId;
    if (Object.keys(studentFilter).length > 0) assignmentWhere.student = studentFilter;

    const [payments, assignments, branches] = await Promise.all([
      prisma.feePayment.findMany({
        where: paymentWhere,
        include: {
          student: {
            select: {
              id: true,
              studentCode: true,
              fullName: true,
              course: { select: { name: true } },
              academicClass: { select: { name: true } },
              batch: { select: { name: true } },
            },
          },
          branch: { select: { id: true, name: true, code: true } },
        },
        orderBy: { paymentDate: 'desc' },
      }),
      prisma.studentFeeAssignment.findMany({
        where: assignmentWhere,
        include: {
          student: {
            select: {
              id: true,
              studentCode: true,
              fullName: true,
              mobile: true,
              branch: { select: { id: true, name: true } },
              course: { select: { name: true } },
              academicClass: { select: { name: true } },
              batch: { select: { name: true } },
            },
          },
        },
      }),
      prisma.branch.findMany({ where: scopedBranchId ? { id: scopedBranchId } : {} }),
    ]);

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = new Date(startOfToday);
    startOfWeek.setDate(startOfToday.getDate() - 6);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfYear = new Date(now.getFullYear(), 0, 1);

    const dailyCollection = payments
      .filter((p) => p.paymentDate >= startOfToday)
      .reduce((s, p) => s + Number(p.amount), 0);
    const weeklyCollection = payments
      .filter((p) => p.paymentDate >= startOfWeek)
      .reduce((s, p) => s + Number(p.amount), 0);
    const monthlyCollection = payments
      .filter((p) => p.paymentDate >= startOfMonth)
      .reduce((s, p) => s + Number(p.amount), 0);
    const yearlyCollection = payments
      .filter((p) => p.paymentDate >= startOfYear)
      .reduce((s, p) => s + Number(p.amount), 0);
    const totalFilteredCollection = payments.reduce((s, p) => s + Number(p.amount), 0);

    const totalPending = assignments.reduce((s, a) => s + Number(a.remainingAmount), 0);
    const totalOverdue = assignments
      .filter((a) => a.status === FeeStatus.OVERDUE)
      .reduce((s, a) => s + Number(a.remainingAmount), 0);
    const totalDiscounts = assignments.reduce(
      (s, a) => s + Number(a.discountAmount) + Number(a.scholarshipAmount),
      0
    );

    const methodMap = new Map<string, { method: string; amount: number; count: number }>();
    for (const p of payments) {
      const cur = methodMap.get(p.paymentMethod) ?? { method: p.paymentMethod, amount: 0, count: 0 };
      cur.amount += Number(p.amount);
      cur.count += 1;
      methodMap.set(p.paymentMethod, cur);
    }

    const branchRevenue = branches.map((b) => ({
      branchId: b.id,
      branchName: b.name,
      collected: payments.filter((p) => p.branchId === b.id).reduce((s, p) => s + Number(p.amount), 0),
      pending: assignments
        .filter((a) => a.student.branch.id === b.id)
        .reduce((s, a) => s + Number(a.remainingAmount), 0),
    }));

    // Daily trend for recent 14 days or active payment dates
    const dateTrendMap = new Map<string, number>();
    for (const p of payments) {
      const key = p.paymentDate.toISOString().slice(0, 10);
      dateTrendMap.set(key, (dateTrendMap.get(key) ?? 0) + Number(p.amount));
    }
    const collectionTimeline = Array.from(dateTrendMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, amount]) => ({ date, amount }));

    res.json({
      totals: {
        dailyCollection,
        weeklyCollection,
        monthlyCollection,
        yearlyCollection,
        totalFilteredCollection,
        totalPending,
        totalOverdue,
        totalDiscounts,
        transactionCount: payments.length,
      },
      byMethod: Array.from(methodMap.values()),
      branchRevenue,
      collectionTimeline,
      studentWise: assignments.map((a) => ({
        assignmentId: a.id,
        studentId: a.student.id,
        studentCode: a.student.studentCode,
        studentName: a.student.fullName,
        branchName: a.student.branch.name,
        courseName: a.student.course.name,
        className: a.student.academicClass.name,
        batchName: a.student.batch.name,
        totalPayable: Number(a.totalPayable),
        discountAmount: Number(a.discountAmount) + Number(a.scholarshipAmount),
        paidAmount: Number(a.paidAmount),
        remainingAmount: Number(a.remainingAmount),
        status: a.status,
        dueDate: a.dueDate,
      })),
      transactions: payments,
    });
  }
);

router.get(
  '/export/xlsx',
  authenticate,
  requireRoles(RoleType.SUPER_ADMIN, RoleType.BRANCH_ADMIN),
  async (req, res) => {
    const scopedBranchId = resolveBranchFilter(req.user!, req.query.branchId as string | undefined);
    const payments = await prisma.feePayment.findMany({
      where: {
        status: PaymentRecordStatus.VERIFIED,
        ...(scopedBranchId ? { branchId: scopedBranchId } : {}),
      },
      include: {
        student: { select: { studentCode: true, fullName: true, course: { select: { name: true } } } },
        branch: { select: { name: true } },
        receipt: { select: { receiptNumber: true } },
      },
      orderBy: { paymentDate: 'desc' },
    });

    const rows = payments.map((p) => ({
      Date: p.paymentDate.toISOString().slice(0, 10),
      'Receipt Number': p.receipt?.receiptNumber || '-',
      'Student ID': p.student.studentCode,
      'Student Name': p.student.fullName,
      Course: p.student.course.name,
      Branch: p.branch.name,
      Method: p.paymentMethod.replace(/_/g, ' '),
      Reference: p.referenceNumber || '-',
      'Amount (INR)': Number(p.amount),
      Correction: p.isCorrection ? 'Yes' : 'No',
    }));

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, 'Financial Report');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

    res.setHeader('Content-Disposition', 'attachment; filename="lakshya-financial-report.xlsx"');
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.send(buf);
  }
);

export default router;
