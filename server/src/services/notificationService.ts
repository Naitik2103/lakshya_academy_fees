import { FeeStatus, NotificationType, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';

export async function notifyStudentAndParents(
  params: {
    studentId: string;
    type: NotificationType;
    title: string;
    message: string;
    metadata?: Prisma.InputJsonValue;
  },
  tx?: Prisma.TransactionClient
) {
  const client = tx ?? prisma;
  const student = await client.student.findUnique({
    where: { id: params.studentId },
    include: {
      parents: {
        include: { parent: true },
      },
    },
  });

  if (!student) return;

  const targetUserIds = new Set<string>();
  if (student.userId) targetUserIds.add(student.userId);
  for (const sp of student.parents) {
    if (sp.parent.userId) targetUserIds.add(sp.parent.userId);
  }

  for (const userId of targetUserIds) {
    await client.notification.create({
      data: {
        userId,
        studentId: student.id,
        type: params.type,
        title: params.title,
        message: params.message,
        metadata: params.metadata ?? undefined,
      },
    });
  }
}

export async function evaluateFeeDueReminders() {
  const settings = await prisma.academySettings.findUnique({ where: { id: 'default' } });
  const daysBefore = settings?.reminderDaysBefore ?? 5;
  const onDueDate = settings?.reminderOnDueDate ?? true;
  const daysAfter = settings?.reminderDaysAfter ?? 3;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const assignments = await prisma.studentFeeAssignment.findMany({
    where: {
      remainingAmount: { gt: 0 },
      status: { in: [FeeStatus.PENDING, FeeStatus.PARTIAL, FeeStatus.OVERDUE] },
    },
    include: { student: true },
  });

  let createdCount = 0;

  for (const a of assignments) {
    const due = new Date(a.dueDate);
    due.setHours(0, 0, 0, 0);
    const diffDays = Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

    let type: NotificationType | null = null;
    let title = '';
    let message = '';

    if (diffDays === daysBefore) {
      type = NotificationType.UPCOMING_DUE;
      title = `Fee Due in ${daysBefore} Days — ${a.student.fullName}`;
      message = `INR ${Number(a.remainingAmount).toLocaleString('en-IN')} for ${a.title} is due on ${due.toISOString().slice(0, 10)}.`;
    } else if (onDueDate && diffDays === 0) {
      type = NotificationType.PENDING_FEE;
      title = `Fee Due Today — ${a.student.fullName}`;
      message = `INR ${Number(a.remainingAmount).toLocaleString('en-IN')} for ${a.title} is due today.`;
    } else if (diffDays === -daysAfter || (diffDays < 0 && a.status === FeeStatus.OVERDUE)) {
      type = NotificationType.OVERDUE_FEE;
      title = `Overdue Fee Reminder — ${a.student.fullName}`;
      message = `INR ${Number(a.remainingAmount).toLocaleString('en-IN')} for ${a.title} is overdue since ${due.toISOString().slice(0, 10)}.`;
    }

    if (type) {
      await notifyStudentAndParents({
        studentId: a.studentId,
        type,
        title,
        message,
        metadata: { feeAssignmentId: a.id, diffDays },
      });
      createdCount++;
    }
  }

  return { evaluated: assignments.length, notificationsSent: createdCount };
}
