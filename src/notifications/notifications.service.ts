import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

export type NotificationType =
    | 'MATCH_REMINDER'
    | 'MATCH_GOAL'
    | 'MATCH_FINISHED'
    | 'COMMUNITY'
    | 'NEWS';

const DEFAULT_PREFS: Record<NotificationType, boolean> = {
    MATCH_REMINDER: true,
    MATCH_GOAL: true,
    MATCH_FINISHED: true,
    COMMUNITY: true,
    NEWS: true,
};

@Injectable()
export class NotificationsService {
    constructor(private readonly prisma: PrismaService) { }

    // ═══════════ USER-FACING ═══════════

    async list(userId: string, page = 1, limit = 30) {
        const skip = (page - 1) * Math.min(limit, 100);
        const [items, unread] = await Promise.all([
            this.prisma.notification.findMany({
                where: { userId },
                orderBy: { createdAt: 'desc' },
                skip,
                take: Math.min(limit, 100),
            }),
            this.prisma.notification.count({ where: { userId, readAt: null } }),
        ]);
        return { items, unreadCount: unread, page, limit };
    }

    async countUnread(userId: string) {
        const count = await this.prisma.notification.count({
            where: { userId, readAt: null },
        });
        return { unreadCount: count };
    }

    async markRead(userId: string, id: string) {
        await this.prisma.notification.updateMany({
            where: { id, userId, readAt: null },
            data: { readAt: new Date() },
        });
        return { read: true };
    }

    async markAllRead(userId: string) {
        const r = await this.prisma.notification.updateMany({
            where: { userId, readAt: null },
            data: { readAt: new Date() },
        });
        return { marked: r.count };
    }

    async getPreferences(userId: string) {
        const pref = await this.prisma.userPreference.findUnique({
            where: { userId },
            select: { notificationSettings: true },
        });
        const saved = (pref?.notificationSettings as Record<string, boolean>) ?? {};
        return {
            MATCH_REMINDER: saved.MATCH_REMINDER ?? DEFAULT_PREFS.MATCH_REMINDER,
            MATCH_GOAL: saved.MATCH_GOAL ?? DEFAULT_PREFS.MATCH_GOAL,
            MATCH_FINISHED: saved.MATCH_FINISHED ?? DEFAULT_PREFS.MATCH_FINISHED,
            COMMUNITY: saved.COMMUNITY ?? DEFAULT_PREFS.COMMUNITY,
            NEWS: saved.NEWS ?? DEFAULT_PREFS.NEWS,
        };
    }

    async updatePreferences(userId: string, dto: Partial<Record<NotificationType, boolean>>) {
        const current = await this.getPreferences(userId);
        const merged = { ...current, ...dto };
        await this.prisma.userPreference.upsert({
            where: { userId },
            create: { userId, notificationSettings: merged },
            update: { notificationSettings: merged },
        });
        return merged;
    }

    // ═══════════ INTERNAL — SEND ═══════════

    private async shouldSend(userId: string, type: NotificationType): Promise<boolean> {
        const prefs = await this.getPreferences(userId);
        return prefs[type] !== false;
    }

    async send(params: {
        userId: string;
        type: NotificationType;
        title: string;
        body: string;
        deepLink?: string;
        data?: Record<string, unknown>;
    }) {
        if (!(await this.shouldSend(params.userId, params.type))) return;
        await this.prisma.notification.create({
            data: {
                userId: params.userId,
                type: params.type,
                title: params.title,
                body: params.body,
                deepLink: params.deepLink,
                data: (params.data ?? {}) as any,
            },
        });
    }

    // ═══════════ TRIGGERS ═══════════

    async notifyMatchGoal(params: {
        matchId: string;
        scoringTeamId: string;
        minute: number;
        eventType: string;
    }) {
        const match = await this.prisma.match.findUnique({
            where: { id: params.matchId },
            include: {
                homeTeam: { select: { id: true, name: true } },
                awayTeam: { select: { id: true, name: true } },
            },
        });
        if (!match) return;

        const scoringTeam =
            params.scoringTeamId === match.homeTeamId ? match.homeTeam : match.awayTeam;

        const title = `Goal! ${scoringTeam.name}`;
        const body = `${match.homeTeam.name} vs ${match.awayTeam.name} · ${params.minute}'`;

        const follows = await this.prisma.teamFollow.findMany({
            where: { teamId: params.scoringTeamId },
            select: { userId: true },
        });

        for (const f of follows) {
            await this.send({
                userId: f.userId,
                type: 'MATCH_GOAL',
                title,
                body,
                deepLink: `/football/matches/${match.id}`,
                data: {
                    matchId: match.id,
                    eventType: params.eventType,
                    minute: params.minute,
                },
            });
        }
    }

    async notifyMatchFinished(matchId: string) {
        const match = await this.prisma.match.findUnique({
            where: { id: matchId },
            include: {
                homeTeam: { select: { id: true, name: true } },
                awayTeam: { select: { id: true, name: true } },
                score: true,
                tournament: { select: { name: true } },
            },
        });
        if (!match) return;

        const score = match.score;
        const scoreText = score ? `${score.homeScore}-${score.awayScore}` : '';
        const title = `Final: ${match.homeTeam.name} ${scoreText} ${match.awayTeam.name}`.trim();
        const body = match.tournament?.name ?? 'Match imekamilika';

        const follows = await this.prisma.teamFollow.findMany({
            where: { teamId: { in: [match.homeTeamId, match.awayTeamId] } },
            select: { userId: true },
        });
        const userIds = [...new Set(follows.map((f) => f.userId))];

        for (const userId of userIds) {
            await this.send({
                userId,
                type: 'MATCH_FINISHED',
                title,
                body,
                deepLink: `/football/matches/${match.id}`,
                data: { matchId: match.id, score: scoreText },
            });
        }
    }

    async sendMatchReminder(reminderId: string) {
        const r = await this.prisma.matchReminder.findUnique({
            where: { id: reminderId },
            include: {
                match: {
                    include: {
                        homeTeam: { select: { name: true } },
                        awayTeam: { select: { name: true } },
                    },
                },
            },
        });
        if (!r || !r.match) return;
        const m = r.match;
        await this.send({
            userId: r.userId,
            type: 'MATCH_REMINDER',
            title: `${m.homeTeam.name} vs ${m.awayTeam.name}`,
            body: 'Mechi inaanza hivi karibuni',
            deepLink: `/football/matches/${m.id}`,
            data: { matchId: m.id, reminderId: r.id },
        });
    }
}