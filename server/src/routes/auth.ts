import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { authenticate } from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/rateLimiter.js';
import { validateBody } from '../middleware/validate.js';
import { recordAuditLog } from '../services/auditLog.js';
import { createRouter } from '../utils/createRouter.js';

const router = createRouter();

const loginSchema = z.object({
  identifier: z.string().min(3, 'Email or mobile number is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const forgotSchema = z.object({
  identifier: z.string().min(3, 'Email or mobile number is required'),
});

const resetSchema = z.object({
  identifier: z.string().min(3),
  token: z.string().min(6),
  newPassword: z.string().min(8, 'New password must be at least 8 characters'),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(6),
  newPassword: z.string().min(8, 'New password must be at least 8 characters'),
});

router.post('/login', authRateLimiter, validateBody(loginSchema), async (req, res) => {
  const { identifier, password } = req.body as z.infer<typeof loginSchema>;
  const trimmed = identifier.trim();

  const user = await prisma.user.findFirst({
    where: {
      OR: [
        { email: { equals: trimmed, mode: 'insensitive' } },
        { mobile: trimmed },
      ],
    },
    include: {
      branch: { select: { id: true, name: true, code: true } },
      studentProfile: { select: { id: true, studentCode: true } },
      parentProfile: {
        include: {
          children: {
            include: {
              student: {
                select: {
                  id: true,
                  studentCode: true,
                  fullName: true,
                  branch: { select: { name: true } },
                  course: { select: { name: true } },
                  academicClass: { select: { name: true } },
                },
              },
            },
          },
        },
      },
      teacherProfile: {
        select: { id: true, employeeCode: true, subjects: true, canViewFees: true },
      },
    },
  });

  if (!user || !user.isActive) {
    res.status(401).json({ error: 'Invalid credentials or account inactive' });
    return;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: 'Invalid email/mobile or password' });
    return;
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  const token = jwt.sign(
    { userId: user.id, roleType: user.roleType },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'] }
  );

  await recordAuditLog({
    userId: user.id,
    userName: user.fullName,
    userRole: user.roleType,
    branchId: user.branchId,
    action: 'USER_LOGIN',
    entityType: 'User',
    entityId: user.id,
    description: `${user.fullName} signed in`,
    ipAddress: req.ip,
  });

  res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      mobile: user.mobile,
      fullName: user.fullName,
      avatarUrl: user.avatarUrl,
      roleType: user.roleType,
      branch: user.branch,
      studentProfile: user.studentProfile,
      teacherProfile: user.teacherProfile,
      linkedChildren: user.parentProfile?.children.map((c) => c.student) ?? [],
    },
  });
});

router.get('/me', authenticate, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    include: {
      branch: { select: { id: true, name: true, code: true } },
      studentProfile: { select: { id: true, studentCode: true } },
      parentProfile: {
        include: {
          children: {
            include: {
              student: {
                select: {
                  id: true,
                  studentCode: true,
                  fullName: true,
                  branch: { select: { name: true } },
                  course: { select: { name: true } },
                  academicClass: { select: { name: true } },
                },
              },
            },
          },
        },
      },
      teacherProfile: {
        select: { id: true, employeeCode: true, subjects: true, canViewFees: true },
      },
    },
  });

  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  res.json({
    id: user.id,
    email: user.email,
    mobile: user.mobile,
    fullName: user.fullName,
    avatarUrl: user.avatarUrl,
    roleType: user.roleType,
    branch: user.branch,
    studentProfile: user.studentProfile,
    teacherProfile: user.teacherProfile,
    linkedChildren: user.parentProfile?.children.map((c) => c.student) ?? [],
  });
});

router.post('/forgot-password', authRateLimiter, validateBody(forgotSchema), async (req, res) => {
  const { identifier } = req.body as z.infer<typeof forgotSchema>;
  const trimmed = identifier.trim();

  const user = await prisma.user.findFirst({
    where: {
      OR: [
        { email: { equals: trimmed, mode: 'insensitive' } },
        { mobile: trimmed },
      ],
    },
  });

  if (!user) {
    res.json({
      message: 'If an account matches that email or mobile, a password reset code has been generated.',
    });
    return;
  }

  const resetCode = String(crypto.randomInt(100000, 999999));
  const resetTokenHash = crypto.createHash('sha256').update(resetCode).digest('hex');
  const resetTokenExp = new Date(Date.now() + 15 * 60 * 1000);

  await prisma.user.update({
    where: { id: user.id },
    data: { resetTokenHash, resetTokenExp },
  });

  await recordAuditLog({
    userId: user.id,
    userName: user.fullName,
    userRole: user.roleType,
    branchId: user.branchId,
    action: 'PASSWORD_RESET_REQUESTED',
    entityType: 'User',
    entityId: user.id,
    description: `Password reset requested for ${user.email}`,
    ipAddress: req.ip,
  });

  // In development/test mode return previewResetCode so flows can be verified end-to-end without SMTP
  res.json({
    message: 'Password reset verification code generated and valid for 15 minutes.',
    ...(env.nodeEnv !== 'production' ? { previewResetCode: resetCode } : {}),
  });
});

router.post('/reset-password', authRateLimiter, validateBody(resetSchema), async (req, res) => {
  const { identifier, token, newPassword } = req.body as z.infer<typeof resetSchema>;
  const trimmed = identifier.trim();
  const tokenHash = crypto.createHash('sha256').update(token.trim()).digest('hex');

  const user = await prisma.user.findFirst({
    where: {
      OR: [
        { email: { equals: trimmed, mode: 'insensitive' } },
        { mobile: trimmed },
      ],
    },
  });

  if (
    !user ||
    !user.resetTokenHash ||
    !user.resetTokenExp ||
    user.resetTokenExp < new Date() ||
    user.resetTokenHash !== tokenHash
  ) {
    res.status(400).json({ error: 'Invalid or expired reset verification code' });
    return;
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash, resetTokenHash: null, resetTokenExp: null },
  });

  await recordAuditLog({
    userId: user.id,
    userName: user.fullName,
    userRole: user.roleType,
    branchId: user.branchId,
    action: 'PASSWORD_RESET_COMPLETED',
    entityType: 'User',
    entityId: user.id,
    description: `Password reset completed for ${user.email}`,
    ipAddress: req.ip,
  });

  res.json({ message: 'Password updated successfully. You may now sign in.' });
});

router.post('/change-password', authenticate, validateBody(changePasswordSchema), async (req, res) => {
  const { currentPassword, newPassword } = req.body as z.infer<typeof changePasswordSchema>;
  const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  const valid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!valid) {
    res.status(400).json({ error: 'Current password is incorrect' });
    return;
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash },
  });

  await recordAuditLog({
    userId: user.id,
    userName: user.fullName,
    userRole: user.roleType,
    branchId: user.branchId,
    action: 'PASSWORD_CHANGED',
    entityType: 'User',
    entityId: user.id,
    description: `${user.fullName} updated their password`,
    ipAddress: req.ip,
  });

  res.json({ message: 'Password updated successfully' });
});

export default router;
