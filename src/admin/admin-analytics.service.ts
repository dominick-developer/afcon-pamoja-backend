import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class AdminAnalyticsService {
    constructor(private readonly prisma: PrismaService) { }

    async getOverview() {
        const now = new Date();
        const day7ago = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        const day30ago = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

        const [
            totalUsers, newUsers7d, newUsers30d, active7d, active30d,
            totalFans, activeFans30d, newFans7d,
            totalTeams, verifiedTeams, pendingTeams,
            totalMatches, publishedMatches, pendingMatches, liveMatches,
            totalPlayers,
            totalFollows, totalReminders,
            totalNotifications, unreadNotifications,
            totalPosts, totalComments,
            totalArticles, publishedArticles, pendingArticles,
            totalPartners, activePartners,
            totalReps, activeReps, pendingReps, pendingAnnouncements,
            totalChangeLogs, pendingChangeLogs,
            totalEvents, upcomingEvents, totalEventRegs,
        ] = await Promise.all([
            this.prisma.user.count(),
            this.prisma.user.count({ where: { createdAt: { gte: day7ago } } }),
            this.prisma.user.count({ where: { createdAt: { gte: day30ago } } }),
            this.prisma.user.count({ where: { lastLoginAt: { gte: day7ago } } }),
            this.prisma.user.count({ where: { lastLoginAt: { gte: day30ago } } }),
            this.prisma.user.count({
                where: { userRoles: { some: { role: { name: 'fan' } } } },
            }),
            this.prisma.user.count({
                where: {
                    lastLoginAt: { gte: day30ago },
                    userRoles: { some: { role: { name: 'fan' } } },
                },
            }),
            this.prisma.user.count({
                where: {
                    createdAt: { gte: day7ago },
                    userRoles: { some: { role: { name: 'fan' } } },
                },
            }),
            this.prisma.team.count(),
            this.prisma.team.count({ where: { verificationStatus: 'verified' } }),
            this.prisma.team.count({ where: { verificationStatus: 'pending' } }),
            this.prisma.match.count(),
            this.prisma.match.count({ where: { dataStatus: 'PUBLISHED' } }),
            this.prisma.match.count({ where: { dataStatus: 'PENDING_APPROVAL' } }),
            this.prisma.match.count({ where: { status: 'LIVE' } }),
            this.prisma.player.count(),
            this.prisma.teamFollow.count(),
            this.prisma.matchReminder.count(),
            this.prisma.notification.count(),
            this.prisma.notification.count({ where: { readAt: null } }),
            this.prisma.post.count(),
            this.prisma.comment.count(),
            this.prisma.newsArticle.count(),
            this.prisma.newsArticle.count({ where: { status: 'published' } }),
            this.prisma.newsArticle.count({ where: { status: 'pending' } }),
            this.prisma.mediaPartner.count(),
            this.prisma.mediaPartner.count({ where: { status: 'active' } }),
            this.prisma.teamRepresentative.count(),
            this.prisma.teamRepresentative.count({ where: { status: 'active' } }),
            this.prisma.teamRepresentative.count({ where: { status: 'pending' } }),
            this.prisma.teamAnnouncement.count({ where: { status: 'pending' } }),
            this.prisma.dataChangeLog.count(),
            this.prisma.dataChangeLog.count({ where: { status: 'PENDING' } }),
            this.prisma.event.count(),
            this.prisma.event.count({ where: { startAt: { gte: now } } }),
            this.prisma.eventRegistration.count(),
        ]);

        const readRate =
            totalNotifications > 0
                ? Math.round(((totalNotifications - unreadNotifications) / totalNotifications) * 100)
                : 0;
        const engagementRate =
            totalFans > 0 ? Math.round((activeFans30d / totalFans) * 100) : 0;

        return {
            users: {
                total: totalUsers,
                new7d: newUsers7d,
                new30d: newUsers30d,
                active7d,
                active30d,
                totalFans,
                activeFans30d,
                newFans7d,
                engagementRate,
            },
            teams: { total: totalTeams, verified: verifiedTeams, pending: pendingTeams },
            matches: {
                total: totalMatches,
                published: publishedMatches,
                pending: pendingMatches,
                live: liveMatches,
            },
            players: totalPlayers,
            follows: totalFollows,
            reminders: totalReminders,
            notifications: {
                total: totalNotifications,
                unread: unreadNotifications,
                readRate,
            },
            community: { posts: totalPosts, comments: totalComments },
            news: {
                total: totalArticles,
                published: publishedArticles,
                pending: pendingArticles,
            },
            partners: { total: totalPartners, active: activePartners },
            teamReps: { total: totalReps, active: activeReps, pending: pendingReps },
            announcements: { pending: pendingAnnouncements },
            changeLogs: { total: totalChangeLogs, pending: pendingChangeLogs },
            events: {
                total: totalEvents,
                upcoming: upcomingEvents,
                registrations: totalEventRegs,
            },
        };
    }

    async getTopTeams(limit = 10) {
        const teams = await this.prisma.team.findMany({
            select: {
                id: true,
                name: true,
                code: true,
                logoUrl: true,
                country: { select: { isoCode: true } },
                _count: { select: { followers: true, players: true } },
            },
        });
        return teams
            .sort((a, b) => b._count.followers - a._count.followers)
            .slice(0, Math.min(limit, 50));
    }

    async getUserGrowth(days = 30) {
        const safeDays = Math.min(Math.max(days, 1), 90);
        const now = new Date();
        const start = new Date(now.getTime() - (safeDays - 1) * 24 * 60 * 60 * 1000);

        const users = await this.prisma.user.findMany({
            where: { createdAt: { gte: start } },
            select: { createdAt: true },
            orderBy: { createdAt: 'asc' },
        });

        const byDay: Record<string, number> = {};
        for (const u of users) {
            const key = u.createdAt.toISOString().slice(0, 10);
            byDay[key] = (byDay[key] ?? 0) + 1;
        }

        const out: { date: string; count: number }[] = [];
        for (let i = 0; i < safeDays; i++) {
            const d = new Date(start.getTime() + i * 24 * 60 * 60 * 1000);
            const key = d.toISOString().slice(0, 10);
            out.push({ date: key, count: byDay[key] ?? 0 });
        }
        return out;
    }
}