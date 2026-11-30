import bcrypt from 'bcryptjs';
import { FeeFrequency, FeeType, Gender, PaymentRecordStatus, RoleType } from '@prisma/client';
import multer from 'multer';
import * as XLSX from 'xlsx';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { authenticate } from '../middleware/auth.js';
import { canAccessStudent, requireRoles, resolveBranchFilter } from '../middleware/rbac.js';
import { validateBody } from '../middleware/validate.js';
import { recordAuditLog } from '../services/auditLog.js';
import { computeFeeLedger } from '../services/feeCalculator.js';
import { createRouter } from '../utils/createRouter.js';
import { generateTemporaryPassword } from '../utils/password.js';

const router = createRouter();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

const createStudentSchema = z.object({
  fullName: z.string().min(2),
  dob: z.string().optional().nullable(),
  gender: z.nativeEnum(Gender).default(Gender.OTHER),
  mobile: z.string().min(8),
  email: z.string().email().optional().or(z.literal('')),
  avatarUrl: z.string().optional().nullable(),
  address: z.string().optional(),
  branchId: z.string().min(1),
  courseId: z.string().min(1),
  classId: z.string().min(1),
  batchId: z.string().min(1),
  academicYearId: z.string().optional(),
  admissionDate: z.string().optional(),
  totalCourseFees: z.coerce.number().min(0),
  discount: z.coerce.number().min(0).default(0),
  feeFrequency: z.nativeEnum(FeeFrequency).default(FeeFrequency.QUARTERLY),
  parentName: z.string().min(2),
  parentMobile: z.string().min(8),
  parentEmail: z.string().email().optional().or(z.literal('')),
  parentRelation: z.string().default('Parent'),
  dueDate: z.string().optional(),
});

async function generateStudentCode(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `LA-${year}-`;
  const last = await prisma.student.findFirst({
    where: { studentCode: { startsWith: prefix } },
    orderBy: { studentCode: 'desc' },
    select: { studentCode: true },
  });
  const nextSeq = last ? Number(last.studentCode.split('-')[2] || 0) + 1 : 1;
  return `${prefix}${String(nextSeq).padStart(4, '0')}`;
}

router.get(
  '/',
  authenticate,
  requireRoles(RoleType.SUPER_ADMIN, RoleType.BRANCH_ADMIN, RoleType.TEACHER),
  async (req, res) => {
    const { search, branchId, courseId, batchId, status, page = '1', limit = '20' } = req.query as Record<
      string,
      string | undefined
    >;

    const scopedBranchId = resolveBranchFilter(req.user!, branchId);
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));

    const where: Record<string, unknown> = {};
    if (scopedBranchId) where.branchId = scopedBranchId;
    if (courseId && courseId !== 'ALL') where.courseId = courseId;
    if (batchId && batchId !== 'ALL') where.batchId = batchId;

    if (req.user!.roleType === RoleType.TEACHER) {
      where.batchId = { in: req.user!.assignedBatchIds };
    }

    if (search) {
      where.OR = [
        { fullName: { contains: search, mode: 'insensitive' } },
        { studentCode: { contains: search, mode: 'insensitive' } },
        { mobile: { contains: search } },
        { email: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (status && status !== 'ALL') {
      if (status === 'ACTIVE') where.isActive = true;
      else if (status === 'INACTIVE') where.isActive = false;
      else where.feeAssignments = { some: { status } };
    }

    const [total, students] = await Promise.all([
      prisma.student.count({ where }),
      prisma.student.findMany({
        where,
        skip: (pageNum - 1) * limitNum,
        take: limitNum,
        orderBy: { createdAt: 'desc' },
        include: {
          branch: { select: { id: true, name: true, code: true } },
          course: { select: { id: true, name: true } },
          academicClass: { select: { id: true, name: true } },
          batch: { select: { id: true, name: true } },
          parents: { include: { parent: true } },
          feeAssignments: {
            select: {
              id: true,
              totalPayable: true,
              paidAmount: true,
              remainingAmount: true,
              status: true,
              dueDate: true,
            },
          },
        },
      }),
    ]);

    const mapped = students.map((s) => {
      const totalFees = s.feeAssignments.reduce((acc, f) => acc + Number(f.totalPayable), 0);
      const paidFees = s.feeAssignments.reduce((acc, f) => acc + Number(f.paidAmount), 0);
      const pendingFees = s.feeAssignments.reduce((acc, f) => acc + Number(f.remainingAmount), 0);
      const primaryStatus =
        s.feeAssignments.find((f) => f.status === 'OVERDUE')?.status ||
        s.feeAssignments.find((f) => f.status === 'PARTIAL')?.status ||
        s.feeAssignments.find((f) => f.status === 'PENDING')?.status ||
        (totalFees > 0 ? 'PAID' : 'PENDING');

      return {
        ...s,
        feeSummary: {
          totalFees,
          paidFees,
          pendingFees,
          status: primaryStatus,
        },
      };
    });

    res.json({
      data: mapped,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  }
);

router.get('/export/xlsx', authenticate, requireRoles(RoleType.SUPER_ADMIN, RoleType.BRANCH_ADMIN), async (req, res) => {
  const scopedBranchId = resolveBranchFilter(req.user!, req.query.branchId as string | undefined);
  const students = await prisma.student.findMany({
    where: scopedBranchId ? { branchId: scopedBranchId } : {},
    include: {
      branch: true,
      course: true,
      academicClass: true,
      batch: true,
      parents: { include: { parent: true } },
      feeAssignments: true,
    },
    orderBy: { studentCode: 'asc' },
  });

  const rows = students.map((s) => {
    const totalPayable = s.feeAssignments.reduce((a, f) => a + Number(f.totalPayable), 0);
    const paid = s.feeAssignments.reduce((a, f) => a + Number(f.paidAmount), 0);
    const remaining = s.feeAssignments.reduce((a, f) => a + Number(f.remainingAmount), 0);
    return {
      'Student ID': s.studentCode,
      'Full Name': s.fullName,
      Mobile: s.mobile,
      Email: s.email || '',
      Branch: s.branch.name,
      Course: s.course.name,
      Class: s.academicClass.name,
      Batch: s.batch.name,
      Parent: s.parents[0]?.parent.fullName || '',
      'Parent Contact': s.parents[0]?.parent.mobile || '',
      'Total Payable (INR)': totalPayable,
      'Paid (INR)': paid,
      'Pending (INR)': remaining,
      Status: s.isActive ? 'Active' : 'Inactive',
    };
  });

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, 'Students');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

  res.setHeader('Content-Disposition', 'attachment; filename="lakshya-students.xlsx"');
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.send(buf);
});

router.post(
  '/import',
  authenticate,
  requireRoles(RoleType.SUPER_ADMIN, RoleType.BRANCH_ADMIN),
  upload.single('file'),
  async (req, res) => {
    if (!req.file) {
      res.status(400).json({ error: 'Please upload a CSV or Excel (.xlsx) file' });
      return;
    }

    const wb = XLSX.read(req.file.buffer, { type: 'buffer' });
    const firstSheet = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet);

    if (!rows.length) {
      res.status(400).json({ error: 'Uploaded spreadsheet is empty' });
      return;
    }

    const defaultYear = await prisma.academicYear.findFirst({ where: { isCurrent: true } });
    const defaultBranchId =
      req.user!.roleType === RoleType.BRANCH_ADMIN
        ? req.user!.branchId!
        : (req.body.branchId as string) || (await prisma.branch.findFirst())?.id;
    const defaultBatch = await prisma.batch.findFirst({
      where: defaultBranchId ? { branchId: defaultBranchId } : {},
    });

    if (!defaultYear || !defaultBranchId || !defaultBatch) {
      res.status(400).json({ error: 'Branch, Academic Year, and Batch must exist before importing students' });
      return;
    }

    const studentRole = await prisma.role.findUniqueOrThrow({ where: { name: RoleType.STUDENT } });
    let importedCount = 0;
    const errors: string[] = [];

    for (let idx = 0; idx < rows.length; idx++) {
      const r = rows[idx];
      const fullName = String(r['Full Name'] || r['fullName'] || r['Name'] || '').trim();
      const mobile = String(r['Mobile'] || r['mobile'] || '').trim();
      if (!fullName || !mobile) {
        errors.push(`Row ${idx + 2}: Missing Full Name or Mobile`);
        continue;
      }

      const studentCode = await generateStudentCode();
      const email = String(r['Email'] || r['email'] || `${studentCode.toLowerCase()}@student.lakshya.edu.in`).trim();
      const totalFee = Number(r['Total Fees'] || r['totalCourseFees'] || 68000);
      const discount = Number(r['Discount'] || r['discount'] || 0);
      const tempPasswordHash = await bcrypt.hash(generateTemporaryPassword(), 10);

      try {
        await prisma.$transaction(async (tx) => {
          const existingUser = await tx.user.findFirst({ where: { OR: [{ email }, { mobile }] } });
          const user =
            existingUser ??
            (await tx.user.create({
              data: {
                email,
                mobile,
                fullName,
                passwordHash: tempPasswordHash,
                roleId: studentRole.id,
                roleType: RoleType.STUDENT,
                branchId: defaultBranchId,
              },
            }));

          const st = await tx.student.create({
            data: {
              studentCode,
              userId: existingUser ? undefined : user.id,
              fullName,
              mobile,
              email,
              address: String(r['Address'] || ''),
              branchId: defaultBranchId,
              courseId: defaultBatch.courseId,
              classId: defaultBatch.classId,
              batchId: defaultBatch.id,
              academicYearId: defaultYear.id,
              totalCourseFees: totalFee,
              discount,
              feeFrequency: FeeFrequency.QUARTERLY,
            },
          });

          const due = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
          const ledger = computeFeeLedger({
            baseAmount: totalFee,
            additionalCharges: 0,
            discountAmount: discount,
            verifiedPaymentsTotal: 0,
            dueDate: due,
          });

          await tx.studentFeeAssignment.create({
            data: {
              studentId: st.id,
              academicYearId: defaultYear.id,
              title: 'Course Fee Assignment',
              feeType: FeeType.COURSE,
              frequency: FeeFrequency.QUARTERLY,
              baseAmount: totalFee,
              discountAmount: discount,
              totalPayable: ledger.totalPayable,
              paidAmount: 0,
              remainingAmount: ledger.remainingAmount,
              status: ledger.status,
              dueDate: due,
            },
          });
        });
        importedCount++;
      } catch (e) {
        errors.push(`Row ${idx + 2}: ${(e as Error).message}`);
      }
    }

    await recordAuditLog({
      userId: req.user!.id,
      userName: req.user!.fullName,
      userRole: req.user!.roleType,
      branchId: defaultBranchId,
      action: 'STUDENTS_IMPORTED',
      entityType: 'Student',
      description: `Imported ${importedCount} students from spreadsheet`,
      ipAddress: req.ip,
    });

    res.json({ importedCount, totalRows: rows.length, errors });
  }
);

router.get('/:id', authenticate, async (req, res) => {
  const id = String(req.params.id);
  const allowed = await canAccessStudent(req.user!, id);
  if (!allowed) {
    res.status(403).json({ error: 'Access denied to this student profile' });
    return;
  }

  const student = await prisma.student.findUnique({
    where: { id },
    include: {
      branch: true,
      course: true,
      academicClass: true,
      batch: true,
      academicYear: true,
      parents: { include: { parent: true } },
      feeAssignments: { orderBy: { dueDate: 'asc' } },
      payments: {
        orderBy: { paymentDate: 'desc' },
        include: {
          recordedBy: { select: { fullName: true } },
          receipt: true,
          transaction: true,
        },
      },
      receipts: { orderBy: { paymentDate: 'desc' } },
    },
  });

  if (!student) {
    res.status(404).json({ error: 'Student not found' });
    return;
  }

  if (req.user!.roleType === RoleType.TEACHER && !req.user!.teacherCanViewFees) {
    res.json({
      ...student,
      feeAssignments: [],
      payments: [],
      receipts: [],
    });
    return;
  }

  res.json(student);
});

router.post(
  '/',
  authenticate,
  requireRoles(RoleType.SUPER_ADMIN, RoleType.BRANCH_ADMIN),
  validateBody(createStudentSchema),
  async (req, res) => {
    const body = req.body as z.infer<typeof createStudentSchema>;
    const branchId = req.user!.roleType === RoleType.BRANCH_ADMIN ? req.user!.branchId! : body.branchId;

    const studentCode = await generateStudentCode();
    const academicYear = body.academicYearId
      ? await prisma.academicYear.findUniqueOrThrow({ where: { id: body.academicYearId } })
      : await prisma.academicYear.findFirstOrThrow({ where: { isCurrent: true } });

    const studentRole = await prisma.role.findUniqueOrThrow({ where: { name: RoleType.STUDENT } });
    const parentRole = await prisma.role.findUniqueOrThrow({ where: { name: RoleType.PARENT } });
    const studentTempPassword = generateTemporaryPassword();
    const studentPasswordHash = await bcrypt.hash(studentTempPassword, 10);
    const parentPasswordHash = await bcrypt.hash(generateTemporaryPassword(), 10);

    const course = await prisma.course.findUniqueOrThrow({ where: { id: body.courseId } });
    const studentEmail = body.email?.trim() || `${studentCode.toLowerCase()}@student.lakshya.edu.in`;
    const dueDate = body.dueDate ? new Date(body.dueDate) : new Date(Date.now() + 15 * 24 * 60 * 60 * 1000);

    const created = await prisma.$transaction(async (tx) => {
      const studentUser = await tx.user.create({
        data: {
          email: studentEmail,
          mobile: body.mobile,
          fullName: body.fullName,
          avatarUrl: body.avatarUrl ?? null,
          passwordHash: studentPasswordHash,
          roleId: studentRole.id,
          roleType: RoleType.STUDENT,
          branchId,
        },
      });

      const student = await tx.student.create({
        data: {
          studentCode,
          userId: studentUser.id,
          fullName: body.fullName,
          dob: body.dob ? new Date(body.dob) : null,
          gender: body.gender,
          mobile: body.mobile,
          email: studentEmail,
          avatarUrl: body.avatarUrl ?? null,
          address: body.address ?? null,
          branchId,
          courseId: body.courseId,
          classId: body.classId,
          batchId: body.batchId,
          academicYearId: academicYear.id,
          admissionDate: body.admissionDate ? new Date(body.admissionDate) : new Date(),
          totalCourseFees: body.totalCourseFees,
          discount: body.discount,
          feeFrequency: body.feeFrequency,
        },
      });

      let parent = await tx.parent.findUnique({ where: { mobile: body.parentMobile } });
      if (!parent) {
        let parentUserId: string | null = null;
        if (body.parentEmail) {
          const existingParentUser = await tx.user.findUnique({ where: { email: body.parentEmail } });
          if (!existingParentUser) {
            const pu = await tx.user.create({
              data: {
                email: body.parentEmail,
                mobile: body.parentMobile,
                fullName: body.parentName,
                passwordHash: parentPasswordHash,
                roleId: parentRole.id,
                roleType: RoleType.PARENT,
                branchId,
              },
            });
            parentUserId = pu.id;
          } else {
            parentUserId = existingParentUser.id;
          }
        }
        parent = await tx.parent.create({
          data: {
            userId: parentUserId,
            fullName: body.parentName,
            mobile: body.parentMobile,
            email: body.parentEmail || null,
            address: body.address || null,
          },
        });
      }

      await tx.studentParent.create({
        data: {
          studentId: student.id,
          parentId: parent.id,
          relation: body.parentRelation,
          isPrimary: true,
        },
      });

      const ledger = computeFeeLedger({
        baseAmount: body.totalCourseFees,
        additionalCharges: 0,
        discountAmount: body.discount,
        verifiedPaymentsTotal: 0,
        dueDate,
      });

      await tx.studentFeeAssignment.create({
        data: {
          studentId: student.id,
          academicYearId: academicYear.id,
          title: `${course.name} (${academicYear.name})`,
          feeType: FeeType.COURSE,
          frequency: body.feeFrequency,
          baseAmount: body.totalCourseFees,
          discountAmount: body.discount,
          totalPayable: ledger.totalPayable,
          paidAmount: 0,
          remainingAmount: ledger.remainingAmount,
          status: ledger.status,
          dueDate,
        },
      });

      return student;
    });

    await recordAuditLog({
      userId: req.user!.id,
      userName: req.user!.fullName,
      userRole: req.user!.roleType,
      branchId,
      action: 'STUDENT_CREATED',
      entityType: 'Student',
      entityId: created.id,
      description: `Registered student ${created.fullName} (${created.studentCode})`,
      ipAddress: req.ip,
    });

    res.status(201).json({ ...created, temporaryPassword: studentTempPassword });
  }
);

router.put(
  '/:id',
  authenticate,
  requireRoles(RoleType.SUPER_ADMIN, RoleType.BRANCH_ADMIN),
  async (req, res) => {
    const id = String(req.params.id);
    const allowed = await canAccessStudent(req.user!, id);
    if (!allowed) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }

    const body = req.body as Partial<z.infer<typeof createStudentSchema>> & { isActive?: boolean };
    const updated = await prisma.student.update({
      where: { id },
      data: {
        fullName: body.fullName,
        dob: body.dob ? new Date(body.dob) : undefined,
        gender: body.gender,
        mobile: body.mobile,
        email: body.email || undefined,
        address: body.address,
        courseId: body.courseId,
        classId: body.classId,
        batchId: body.batchId,
        isActive: body.isActive,
      },
    });

    await recordAuditLog({
      userId: req.user!.id,
      userName: req.user!.fullName,
      userRole: req.user!.roleType,
      branchId: updated.branchId,
      action: 'STUDENT_UPDATED',
      entityType: 'Student',
      entityId: updated.id,
      description: `Updated profile for ${updated.fullName} (${updated.studentCode})`,
      ipAddress: req.ip,
    });

    res.json(updated);
  }
);

router.patch(
  '/:id/deactivate',
  authenticate,
  requireRoles(RoleType.SUPER_ADMIN, RoleType.BRANCH_ADMIN),
  async (req, res) => {
    const id = String(req.params.id);
    const allowed = await canAccessStudent(req.user!, id);
    if (!allowed) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }

    const current = await prisma.student.findUniqueOrThrow({ where: { id } });
    const updated = await prisma.student.update({
      where: { id: current.id },
      data: { isActive: !current.isActive },
    });

    if (updated.userId) {
      await prisma.user.update({
        where: { id: updated.userId },
        data: { isActive: updated.isActive },
      });
    }

    await recordAuditLog({
      userId: req.user!.id,
      userName: req.user!.fullName,
      userRole: req.user!.roleType,
      branchId: updated.branchId,
      action: updated.isActive ? 'STUDENT_ACTIVATED' : 'STUDENT_DEACTIVATED',
      entityType: 'Student',
      entityId: updated.id,
      description: `${updated.isActive ? 'Activated' : 'Deactivated'} ${updated.fullName} (${updated.studentCode})`,
      ipAddress: req.ip,
    });

    res.json(updated);
  }
);

export default router;
