import bcrypt from 'bcryptjs';
import { RoleType } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { authenticate } from '../middleware/auth.js';
import { requireRoles, resolveBranchFilter } from '../middleware/rbac.js';
import { validateBody } from '../middleware/validate.js';
import { recordAuditLog } from '../services/auditLog.js';
import { createRouter } from '../utils/createRouter.js';
import { generateTemporaryPassword } from '../utils/password.js';

const router = createRouter();

const teacherSchema = z.object({
  fullName: z.string().min(2),
  email: z.string().email(),
  mobile: z.string().min(8),
  branchId: z.string().min(1),
  subjects: z.array(z.string()).min(1),
  qualification: z.string().optional(),
  experienceYears: z.coerce.number().int().min(0).default(0),
  canManageAttendance: z.boolean().default(true),
  canViewFees: z.boolean().default(false),
  canExportData: z.boolean().default(false),
  batchAssignments: z
    .array(
      z.object({
        batchId: z.string(),
        classId: z.string().optional(),
        subject: z.string().optional(),
      })
    )
    .default([]),
});

router.get(
  '/',
  authenticate,
  requireRoles(RoleType.SUPER_ADMIN, RoleType.BRANCH_ADMIN),
  async (req, res) => {
    const branchId = resolveBranchFilter(req.user!, req.query.branchId as string | undefined);
    const teachers = await prisma.teacher.findMany({
      where: branchId ? { branchId } : {},
      include: {
        user: { select: { id: true, fullName: true, email: true, mobile: true, isActive: true } },
        branch: { select: { id: true, name: true, code: true } },
        batches: {
          include: {
            batch: {
              select: {
                id: true,
                name: true,
                code: true,
                timing: true,
                _count: { select: { students: true } },
              },
            },
            academicClass: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(teachers);
  }
);

router.post(
  '/',
  authenticate,
  requireRoles(RoleType.SUPER_ADMIN, RoleType.BRANCH_ADMIN),
  validateBody(teacherSchema),
  async (req, res) => {
    const body = req.body as z.infer<typeof teacherSchema>;
    const branchId = req.user!.roleType === RoleType.BRANCH_ADMIN ? req.user!.branchId! : body.branchId;

    const existing = await prisma.user.findFirst({
      where: { OR: [{ email: body.email }, { mobile: body.mobile }] },
    });
    if (existing) {
      res.status(409).json({ error: 'A user with this email or mobile already exists' });
      return;
    }

    const role = await prisma.role.findUniqueOrThrow({ where: { name: RoleType.TEACHER } });
    const tempPassword = generateTemporaryPassword();
    const passwordHash = await bcrypt.hash(tempPassword, 10);
    const count = await prisma.teacher.count();
    const employeeCode = `TCH-${String(count + 1).padStart(3, '0')}`;

    const teacher = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: body.email,
          mobile: body.mobile,
          fullName: body.fullName,
          passwordHash,
          roleId: role.id,
          roleType: RoleType.TEACHER,
          branchId,
        },
      });

      const created = await tx.teacher.create({
        data: {
          userId: user.id,
          employeeCode,
          branchId,
          subjects: body.subjects,
          qualification: body.qualification,
          experienceYears: body.experienceYears,
          canManageAttendance: body.canManageAttendance,
          canViewFees: body.canViewFees,
          canExportData: body.canExportData,
        },
      });

      for (const ba of body.batchAssignments) {
        await tx.teacherBatch.create({
          data: {
            teacherId: created.id,
            batchId: ba.batchId,
            classId: ba.classId || null,
            subject: ba.subject || body.subjects[0] || null,
          },
        });
      }

      return created;
    });

    await recordAuditLog({
      userId: req.user!.id,
      userName: req.user!.fullName,
      userRole: req.user!.roleType,
      branchId,
      action: 'TEACHER_CREATED',
      entityType: 'Teacher',
      entityId: teacher.id,
      description: `Added teacher ${body.fullName} (${employeeCode})`,
      ipAddress: req.ip,
    });

    res.status(201).json({ ...teacher, temporaryPassword: tempPassword });
  }
);

router.put(
  '/:id',
  authenticate,
  requireRoles(RoleType.SUPER_ADMIN, RoleType.BRANCH_ADMIN),
  validateBody(teacherSchema.partial()),
  async (req, res) => {
    const id = String(req.params.id);
    const body = req.body as Partial<z.infer<typeof teacherSchema>>;
    const existing = await prisma.teacher.findUniqueOrThrow({ where: { id } });

    if (req.user!.roleType === RoleType.BRANCH_ADMIN && existing.branchId !== req.user!.branchId) {
      res.status(403).json({ error: 'Cannot edit teacher outside your branch' });
      return;
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (body.fullName || body.email || body.mobile || body.branchId) {
        await tx.user.update({
          where: { id: existing.userId },
          data: {
            fullName: body.fullName,
            email: body.email,
            mobile: body.mobile,
            branchId: req.user!.roleType === RoleType.SUPER_ADMIN ? body.branchId : undefined,
          },
        });
      }

      const t = await tx.teacher.update({
        where: { id: existing.id },
        data: {
          branchId: req.user!.roleType === RoleType.SUPER_ADMIN ? body.branchId : undefined,
          subjects: body.subjects,
          qualification: body.qualification,
          experienceYears: body.experienceYears,
          canManageAttendance: body.canManageAttendance,
          canViewFees: body.canViewFees,
          canExportData: body.canExportData,
        },
      });

      if (body.batchAssignments) {
        await tx.teacherBatch.deleteMany({ where: { teacherId: existing.id } });
        for (const ba of body.batchAssignments) {
          await tx.teacherBatch.create({
            data: {
              teacherId: existing.id,
              batchId: ba.batchId,
              classId: ba.classId || null,
              subject: ba.subject || null,
            },
          });
        }
      }

      return t;
    });

    await recordAuditLog({
      userId: req.user!.id,
      userName: req.user!.fullName,
      userRole: req.user!.roleType,
      branchId: updated.branchId,
      action: 'TEACHER_UPDATED',
      entityType: 'Teacher',
      entityId: updated.id,
      description: `Updated teacher ${updated.employeeCode} permissions and assignments`,
      ipAddress: req.ip,
    });

    res.json(updated);
  }
);

router.patch(
  '/:id/toggle-status',
  authenticate,
  requireRoles(RoleType.SUPER_ADMIN, RoleType.BRANCH_ADMIN),
  async (req, res) => {
    const id = String(req.params.id);
    const existing = await prisma.teacher.findUniqueOrThrow({
      where: { id },
      include: { user: true },
    });
    if (req.user!.roleType === RoleType.BRANCH_ADMIN && existing.branchId !== req.user!.branchId) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }

    const nextActive = !existing.isActive;
    await prisma.$transaction([
      prisma.teacher.update({ where: { id: existing.id }, data: { isActive: nextActive } }),
      prisma.user.update({ where: { id: existing.userId }, data: { isActive: nextActive } }),
    ]);

    await recordAuditLog({
      userId: req.user!.id,
      userName: req.user!.fullName,
      userRole: req.user!.roleType,
      branchId: existing.branchId,
      action: nextActive ? 'TEACHER_ACTIVATED' : 'TEACHER_DEACTIVATED',
      entityType: 'Teacher',
      entityId: existing.id,
      description: `${nextActive ? 'Activated' : 'Deactivated'} staff account for ${existing.user.fullName}`,
      ipAddress: req.ip,
    });

    res.json({ id: existing.id, isActive: nextActive });
  }
);

export default router;
