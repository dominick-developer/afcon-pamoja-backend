import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class ModerationService {
  constructor(private readonly prisma: PrismaService) {}

  async listReports(status?: string) {
    const where: any = {};
    if (status) where.status = status;
    return this.prisma.report.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async actOnReport(moderatorId: string, reportId: string, action: string, notes?: string) {
    const report = await this.prisma.report.findUnique({ where: { id: reportId } });
    if (!report) throw new NotFoundException('Report not found');

    const valid = ['WARN', 'HIDE', 'DELETE', 'BAN'];
    if (!valid.includes(action)) throw new BadRequestException('Invalid action');

    return this.prisma.$transaction(async (tx) => {
      // Log moderation action
      const mod = await tx.moderationAction.create({
        data: {
          reportId,
          moderatorId,
          targetType: report.targetType,
          targetId: report.targetId,
          action: action as any,
          notes,
        },
      });

      // Apply action
      if (action === 'HIDE' || action === 'DELETE') {
        if (report.targetType === 'POST') {
          await tx.post.update({
            where: { id: report.targetId },
            data: { status: action === 'DELETE' ? 'DELETED' : 'HIDDEN' },
          });
        } else if (report.targetType === 'COMMENT') {
          await tx.comment.update({
            where: { id: report.targetId },
            data: { status: action === 'DELETE' ? 'deleted' : 'hidden' },
          });
        }
      }

      // Mark report resolved
      await tx.report.update({
        where: { id: reportId },
        data: { status: 'RESOLVED' },
      });

      return mod;
    });
  }

  async dismissReport(moderatorId: string, reportId: string, notes?: string) {
    const report = await this.prisma.report.findUnique({ where: { id: reportId } });
    if (!report) throw new NotFoundException('Report not found');
    await this.prisma.moderationAction.create({
      data: {
        reportId,
        moderatorId,
        targetType: report.targetType,
        targetId: report.targetId,
        action: 'WARN', // logging only, no impact
        notes: notes ? `[dismissed] ${notes}` : '[dismissed]',
      },
    });
    return this.prisma.report.update({
      where: { id: reportId },
      data: { status: 'DISMISSED' },
    });
  }
}
