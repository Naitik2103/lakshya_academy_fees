import { FeeStatus, PaymentRecordStatus, RoleType } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { authenticate } from '../middleware/auth.js';
import { requireRoles, resolveBranchFilter } from '../middleware/rbac.js';
import { createRouter } from '../utils/createRouter.js';

const router = createRouter();

router.get(
  '/admin',
  authenticate,
  requireRoles(RoleType.SUPER_ADMIN, RoleType.BRANCH_ADMIN),
  async (req, res) => {
    const branchId = resolveBranchFilter(req.user!, req.query.branchId as string | undefined);
    const branchWhere = branchId ? { branchId } : {};

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfYear = new Date(now.getFullYear(), 0, 1);

    const [
      totalStudents,
      totalTeachers,
      totalBranches,
      verifiedPayments,
      feeAssignments,
      recentAdmissions,
      recentPayments,
      recentReceipts,
      recentLogs,
      branches,
      allStudentsForEnrollment,
    ] = await Promise.all([
      prisma.student.count({ where: { ...branchWhere, isActive: true } }),
      prisma.teacher.count({ where: { ...branchWhere, isActive: true } }),
      prisma.branch.count({ where: { ...(branchId ? { id: branchId } : {}), isActive: true } }),
      prisma.feePayment.findMany({
        where: { ...branchWhere, status: PaymentRecordStatus.VERIFIED },
        select: { amount: true, paymentDate: true, branchId: true, paymentMethod: true },
      }),
      prisma.studentFeeAssignment.findMany({
        where: branchId ? { student: { branchId } } : {},
        select: {
          remainingAmount: true,
          paidAmount: true,
          totalPayable: true,
          status: true,
          student: { select: { branchId: true } },
        },
      }),
      prisma.student.findMany({
        where: branchWhere,
        orderBy: { admissionDate: 'desc' },
        take: 5,
        include: {
          branch: { select: { name: true } },
          course: { select: { name: true } },
        },
      }),
      prisma.feePayment.findMany({
        where: { ...branchWhere, status: PaymentRecordStatus.VERIFIED },
        orderBy: { paymentDate: 'desc' },
        take: 6,
        include: {
          student: { select: { id: true, fullName: true, studentCode: true } },
          branch: { select: { name: true } },
          receipt: { select: { id: true, receiptNumber: true } },
        },
      }),
      prisma.receipt.findMany({
        where: branchWhere,
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      prisma.activityLog.findMany({
        where: branchWhere,
        orderBy: { createdAt: 'desc' },
        take: 6,
      }),
      prisma.branch.findMany({
        where: { isActive: true, ...(branchId ? { id: branchId } : {}) },
        select: { id: true, name: true, code: true },
      }),
      prisma.student.findMany({
        where: branchWhere,
        select: { admissionDate: true },
      }),
    ]);

    const totalFeeCollection = verifiedPayments.reduce((s, p) => s + Number(p.amount), 0);
    const monthlyCollection = verifiedPayments
      .filter((p) => p.paymentDate >= startOfMonth)
      .reduce((s, p) => s + Number(p.amount), 0);
    const totalPendingFees = feeAssignments.reduce((s, a) => s + Number(a.remainingAmount), 0);
    const totalTransactions = verifiedPayments.length;

    // Monthly Revenue Chart (real DB payments grouped by month for current year)
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyRevenueMap = new Map<string, number>();
    monthNames.forEach((m) => monthlyRevenueMap.set(m, 0));

    const yearlyRevenueMap = new Map<string, number>();
    const enrollmentMap = new Map<string, number>();
    monthNames.forEach((m) => enrollmentMap.set(m, 0));

    for (const p of verifiedPayments) {
      const d = new Date(p.paymentDate);
      const yr = String(d.getFullYear());
      yearlyRevenueMap.set(yr, (yearlyRevenueMap.get(yr) ?? 0) + Number(p.amount));
      if (d >= startOfYear) {
        const mLabel = monthNames[d.getMonth()];
        monthlyRevenueMap.set(mLabel, (monthlyRevenueMap.get(mLabel) ?? 0) + Number(p.amount));
      }
    }

    for (const st of allStudentsForEnrollment) {
      const d = new Date(st.admissionDate);
      if (d.getFullYear() === now.getFullYear()) {
        const mLabel = monthNames[d.getMonth()];
        enrollmentMap.set(mLabel, (enrollmentMap.get(mLabel) ?? 0) + 1);
      }
    }

    const monthlyRevenue = monthNames
      .slice(Math.max(0, now.getMonth() - 5), now.getMonth() + 1)
      .map((month) => ({
        month,
        collected: monthlyRevenueMap.get(month) ?? 0,
        admissions: enrollmentMap.get(month) ?? 0,
      }));

    const yearlyRevenue = Array.from(yearlyRevenueMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([year, revenue]) => ({ year, revenue }));

    const paidVsPending = [
      { name: 'Collected', value: totalFeeCollection },
      { name: 'Pending', value: totalPendingFees },
    ];

    const branchCollection = branches.map((b) => {
      const collected = verifiedPayments
        .filter((p) => p.branchId === b.id)
        .reduce((s, p) => s + Number(p.amount), 0);
      const pending = feeAssignments
        .filter((a) => a.student.branchId === b.id)
        .reduce((s, a) => s + Number(a.remainingAmount), 0);
      return {
        branchId: b.id,
        branchName: b.name,
        code: b.code,
        collected,
        pending,
      };
    });

    const feeStatusBreakdown = {
      paid: feeAssignments.filter((a) => a.status === FeeStatus.PAID).length,
      partial: feeAssignments.filter((a) => a.status === FeeStatus.PARTIAL).length,
      pending: feeAssignments.filter((a) => a.status === FeeStatus.PENDING).length,
      overdue: feeAssignments.filter((a) => a.status === FeeStatus.OVERDUE).length,
    };

    res.json({
      kpis: {
        totalStudents,
        totalTeachers,
        totalBranches,
        totalFeeCollection,
        totalPendingFees,
        monthlyCollection,
        totalTransactions,
      },
      charts: {
        monthlyRevenue,
        yearlyRevenue,
        paidVsPending,
        branchCollection,
        feeStatusBreakdown,
      },
      recent: {
        admissions: recentAdmissions,
        payments: recentPayments,
        receipts: recentReceipts,
        activities: recentLogs,
      },
    });
  }
);

router.get('/teacher', authenticate, requireRoles(RoleType.TEACHER), async (req, res) => {
  const teacher = await prisma.teacher.findUnique({
    where: { userId: req.user!.id },
    include: {
      branch: true,
      batches: {
        include: {
          batch: {
            include: {
              course: true,
              academicClass: true,
              _count: { select: { students: true } },
            },
          },
        },
      },
    },
  });

  if (!teacher) {
    res.status(404).json({ error: 'Teacher profile not found' });
    return;
  }

  const batchIds = teacher.batches.map((tb) => tb.batchId);
  const students = await prisma.student.findMany({
    where: { batchId: { in: batchIds }, isActive: true },
    include: {
      course: { select: { name: true } },
      academicClass: { select: { name: true } },
      batch: { select: { name: true, timing: true } },
    },
    orderBy: { fullName: 'asc' },
  });

  res.json({
    teacher,
    batches: teacher.batches.map((tb) => ({
      ...tb.batch,
      assignedSubject: tb.subject,
    })),
    students,
  });
});

router.get('/student', authenticate, requireRoles(RoleType.STUDENT), async (req, res) => {
  if (!req.user!.studentId) {
    res.status(404).json({ error: 'Student profile not found' });
    return;
  }

  const student = await prisma.student.findUnique({
    where: { id: req.user!.studentId },
    include: {
      branch: true,
      course: true,
      academicClass: true,
      batch: true,
      academicYear: true,
      feeAssignments: { orderBy: { dueDate: 'asc' } },
      payments: {
        where: { status: PaymentRecordStatus.VERIFIED },
        orderBy: { paymentDate: 'desc' },
        include: { receipt: true },
      },
      receipts: { orderBy: { paymentDate: 'desc' } },
    },
  });

  if (!student) {
    res.status(404).json({ error: 'Student record missing' });
    return;
  }

  const totalFees = student.feeAssignments.reduce((s, a) => s + Number(a.totalPayable), 0);
  const paidFees = student.feeAssignments.reduce((s, a) => s + Number(a.paidAmount), 0);
  const pendingFees = student.feeAssignments.reduce((s, a) => s + Number(a.remainingAmount), 0);
  const nextPending = student.feeAssignments.find((a) => Number(a.remainingAmount) > 0);

  res.json({
    student,
    feeOverview: {
      totalFees,
      paidFees,
      pendingFees,
      nextDueDate: nextPending?.dueDate ?? null,
      status: nextPending?.status ?? (totalFees > 0 ? FeeStatus.PAID : FeeStatus.PENDING),
    },
  });
});

router.get('/parent', authenticate, requireRoles(RoleType.PARENT), async (req, res) => {
  const childIds = req.user!.linkedStudentIds;
  const requestedChildId = req.query.studentId as string | undefined;

  const children = await prisma.student.findMany({
    where: { id: { in: childIds } },
    include: {
      branch: true,
      course: true,
      academicClass: true,
      batch: true,
      feeAssignments: { orderBy: { dueDate: 'asc' } },
      payments: {
        where: { status: PaymentRecordStatus.VERIFIED },
        orderBy: { paymentDate: 'desc' },
        include: { receipt: true },
      },
      receipts: { orderBy: { paymentDate: 'desc' } },
    },
  });

  const activeChild =
    (requestedChildId ? children.find((c) => c.id === requestedChildId) : undefined) ?? children[0] ?? null;

  res.json({
    children: children.map((c) => ({
      id: c.id,
      studentCode: c.studentCode,
      fullName: c.fullName,
      branchName: c.branch.name,
      courseName: c.course.name,
      className: c.academicClass.name,
      batchName: c.batch.name,
      totalFees: c.feeAssignments.reduce((s, a) => s + Number(a.totalPayable), 0),
      paidFees: c.feeAssignments.reduce((s, a) => s + Number(a.paidAmount), 0),
      pendingFees: c.feeAssignments.reduce((s, a) => s + Number(a.remainingAmount), 0),
    })),
    activeChild,
  });
});

export default router;
