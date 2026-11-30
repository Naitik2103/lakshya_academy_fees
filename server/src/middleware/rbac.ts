import { NextFunction, Request, Response } from 'express';
import { RoleType } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import type { AuthUser } from './auth.js';

export function requireRoles(...allowedRoles: RoleType[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!allowedRoles.includes(req.user.roleType)) {
      res.status(403).json({ error: 'You do not have permission to access this resource' });
      return;
    }
    next();
  };
}

export function resolveBranchFilter(user: AuthUser, requestedBranchId?: string): string | undefined {
  if (user.roleType === RoleType.SUPER_ADMIN) {
    return requestedBranchId && requestedBranchId !== 'ALL' ? requestedBranchId : undefined;
  }
  return user.branchId ?? undefined;
}

export async function canAccessStudent(user: AuthUser, studentId: string): Promise<boolean> {
  if (user.roleType === RoleType.SUPER_ADMIN) return true;
  if (user.roleType === RoleType.STUDENT) return user.studentId === studentId;
  if (user.roleType === RoleType.PARENT) return user.linkedStudentIds.includes(studentId);

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    select: { branchId: true, batchId: true },
  });
  if (!student) return false;

  if (user.roleType === RoleType.BRANCH_ADMIN) {
    return Boolean(user.branchId && student.branchId === user.branchId);
  }
  if (user.roleType === RoleType.TEACHER) {
    return user.assignedBatchIds.includes(student.batchId);
  }
  return false;
}
