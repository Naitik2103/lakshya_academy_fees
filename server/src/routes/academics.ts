import { RoleType } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/prisma.js';
import { authenticate } from '../middleware/auth.js';
import { requireRoles, resolveBranchFilter } from '../middleware/rbac.js';
import { validateBody } from '../middleware/validate.js';
import { recordAuditLog } from '../services/auditLog.js';
import { createRouter } from '../utils/createRouter.js';

const router = createRouter();

const courseSchema = z.object({
  code: z.string().min(2).max(24),
  name: z.string().min(2),
  description: z.string().optional(),
  durationMonths: z.coerce.number().int().min(1).max(60),
  defaultFee: z.coerce.number().min(0),
  branchId: z.string().nullable().optional(),
  isActive: z.boolean().optional(),
});

const classSchema = z.object({
  name: z.string().min(2),
  level: z.string().optional(),
  courseId: z.string().min(1),
  branchId: z.string().min(1),
});

const batchSchema = z.object({
  code: z.string().min(2).max(24),
  name: z.string().min(2),
  timing: z.string().min(2),
  capacity: z.coerce.number().int().min(1).max(500),
  courseId: z.string().min(1),
  classId: z.string().min(1),
  branchId: z.string().min(1),
  academicYearId: z.string().min(1),
  isActive: z.boolean().optional(),
});

router.get('/academic-years', authenticate, async (_req, res) => {
  const years = await prisma.academicYear.findMany({ orderBy: { startDate: 'desc' } });
  res.json(years);
});

router.get('/courses', authenticate, async (req, res) => {
  const branchId = resolveBranchFilter(req.user!, req.query.branchId as string | undefined);
  const courses = await prisma.course.findMany({
    where: branchId ? { OR: [{ branchId }, { branchId: null }] } : {},
    include: {
      branch: { select: { id: true, name: true } },
      _count: { select: { students: true, batches: true, classes: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json(courses);
});

router.post(
  '/courses',
  authenticate,
  requireRoles(RoleType.SUPER_ADMIN, RoleType.BRANCH_ADMIN),
  validateBody(courseSchema),
  async (req, res) => {
    const body = req.body as z.infer<typeof courseSchema>;
    const branchId =
      req.user!.roleType === RoleType.BRANCH_ADMIN ? req.user!.branchId : body.branchId ?? null;

    const course = await prisma.course.create({
      data: {
        ...body,
        code: body.code.toUpperCase(),
        branchId,
      },
    });

    await recordAuditLog({
      userId: req.user!.id,
      userName: req.user!.fullName,
      userRole: req.user!.roleType,
      branchId,
      action: 'COURSE_CREATED',
      entityType: 'Course',
      entityId: course.id,
      description: `Created course ${course.name} (${course.code})`,
      ipAddress: req.ip,
    });

    res.status(201).json(course);
  }
);

router.put(
  '/courses/:id',
  authenticate,
  requireRoles(RoleType.SUPER_ADMIN, RoleType.BRANCH_ADMIN),
  validateBody(courseSchema.partial()),
  async (req, res) => {
    const id = String(req.params.id);
    const body = req.body as Partial<z.infer<typeof courseSchema>>;
    const updated = await prisma.course.update({
      where: { id },
      data: {
        ...body,
        ...(body.code ? { code: body.code.toUpperCase() } : {}),
      },
    });
    res.json(updated);
  }
);

router.get('/classes', authenticate, async (req, res) => {
  const branchId = resolveBranchFilter(req.user!, req.query.branchId as string | undefined);
  const classes = await prisma.academicClass.findMany({
    where: branchId ? { branchId } : {},
    include: {
      course: { select: { id: true, name: true } },
      branch: { select: { id: true, name: true } },
      _count: { select: { batches: true, students: true } },
    },
    orderBy: { name: 'asc' },
  });
  res.json(classes);
});

router.post(
  '/classes',
  authenticate,
  requireRoles(RoleType.SUPER_ADMIN, RoleType.BRANCH_ADMIN),
  validateBody(classSchema),
  async (req, res) => {
    const body = req.body as z.infer<typeof classSchema>;
    const branchId =
      req.user!.roleType === RoleType.BRANCH_ADMIN ? req.user!.branchId! : body.branchId;

    const created = await prisma.academicClass.create({
      data: { ...body, branchId },
    });
    res.status(201).json(created);
  }
);

router.get('/batches', authenticate, async (req, res) => {
  const branchId = resolveBranchFilter(req.user!, req.query.branchId as string | undefined);
  const batches = await prisma.batch.findMany({
    where: branchId ? { branchId } : {},
    include: {
      course: { select: { id: true, name: true } },
      academicClass: { select: { id: true, name: true } },
      branch: { select: { id: true, name: true, code: true } },
      academicYear: { select: { id: true, name: true } },
      _count: { select: { students: true, teachers: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json(batches);
});

router.post(
  '/batches',
  authenticate,
  requireRoles(RoleType.SUPER_ADMIN, RoleType.BRANCH_ADMIN),
  validateBody(batchSchema),
  async (req, res) => {
    const body = req.body as z.infer<typeof batchSchema>;
    const branchId =
      req.user!.roleType === RoleType.BRANCH_ADMIN ? req.user!.branchId! : body.branchId;

    const batch = await prisma.batch.create({
      data: {
        ...body,
        code: body.code.toUpperCase(),
        branchId,
      },
    });

    await recordAuditLog({
      userId: req.user!.id,
      userName: req.user!.fullName,
      userRole: req.user!.roleType,
      branchId,
      action: 'BATCH_CREATED',
      entityType: 'Batch',
      entityId: batch.id,
      description: `Created batch ${batch.name} (${batch.code})`,
      ipAddress: req.ip,
    });

    res.status(201).json(batch);
  }
);

router.put(
  '/batches/:id',
  authenticate,
  requireRoles(RoleType.SUPER_ADMIN, RoleType.BRANCH_ADMIN),
  validateBody(batchSchema.partial()),
  async (req, res) => {
    const id = String(req.params.id);
    const body = req.body as Partial<z.infer<typeof batchSchema>>;
    const updated = await prisma.batch.update({
      where: { id },
      data: {
        ...body,
        ...(body.code ? { code: body.code.toUpperCase() } : {}),
      },
    });
    res.json(updated);
  }
);

export default router;
