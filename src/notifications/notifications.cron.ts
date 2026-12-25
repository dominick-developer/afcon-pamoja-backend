import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../database/prisma.service';
import { NotificationsService } from './notifications.service';

@Injectable()
export class NotificationsCron {
    private readonly log = new Logger(NotificationsCron.name);

    constructor(
        private readonly prisma: PrismaService,
        private readonly notifications: NotificationsService,
    ) { }

    @Cron(CronExpression.EVERY_MINUTE)
    async processDueReminders() {
        try {
            const now = new Date();
            const due = await this.prisma.matchReminder.findMany({
                where: { reminderAt: { lte: now }, firedAt: null },
                take: 50,
            });
            if (due.length === 0) return;

            for (const r of due) {
                try {
                    await this.notifications.sendMatchReminder(r.id);
                    await this.prisma.matchReminder.update({
                        where: { id: r.id },
                        data: { firedAt: now },
                    });
                } catch (e) {
                    this.log.error(`Reminder ${r.id} failed: ${e}`);
                }
            }
            this.log.log(`Processed ${due.length} reminders`);
        } catch (e) {
            this.log.error(`Cron error: ${e}`);
        }
    }
}