import {
    BadRequestException,
    ForbiddenException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class SupportService {
    constructor(private readonly prisma: PrismaService) { }

    // ─── Helpers ───────────────────────────────────────────────
    private async generateTicketNumber(): Promise<string> {
        const year = new Date().getFullYear();
        const prefix = `MV-${year}-`;
        const last = await this.prisma.supportTicket.findFirst({
            where: { ticketNumber: { startsWith: prefix } },
            orderBy: { ticketNumber: 'desc' },
        });
        const next = last ? parseInt(last.ticketNumber.replace(prefix, ''), 10) + 1 : 1;
        return `${prefix}${String(next).padStart(5, '0')}`;
    }

    private async assertTicketAccess(userId: string, ticketId: string) {
        const t = await this.prisma.supportTicket.findUnique({ where: { id: ticketId } });
        if (!t) throw new NotFoundException('Ticket not found');
        const agent = await this.prisma.supportAgent.findUnique({ where: { userId } });
        if (t.userId !== userId && !agent) throw new ForbiddenException('Not your ticket');
        return t;
    }

    private async assertAgent(userId: string) {
        const agent = await this.prisma.supportAgent.findUnique({ where: { userId } });
        if (!agent) throw new ForbiddenException('Support agent only');
        return agent;
    }

    private serialize<T extends Record<string, any>>(o: T): T {
        const out: any = { ...o };
        for (const k of Object.keys(out)) if (typeof out[k] === 'bigint') out[k] = out[k].toString();
        return out;
    }

    // ─── 1. Categories ─────────────────────────────────────────
    listCategories() {
        return this.prisma.supportCategory.findMany({
            where: { isActive: true },
            orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        });
    }

    // ─── 2. Help Center: Categories + Articles ─────────────────
    listHelpCategories() {
        return this.prisma.helpArticleCategory.findMany({
            where: { isActive: true },
            orderBy: { sortOrder: 'asc' },
            include: { _count: { select: { articles: true } } },
        });
    }

    async listHelpArticles(query: { categoryId?: string; search?: string; language?: string; page?: string; limit?: string }) {
        const page = Math.max(1, parseInt(query.page ?? '1', 10) || 1);
        const limit = Math.min(50, Math.max(1, parseInt(query.limit ?? '20', 10) || 20));
        const where: any = { status: 'published' };
        if (query.categoryId) where.categoryId = query.categoryId;
        if (query.language) where.language = query.language;
        if (query.search) {
            where.OR = [
                { title: { contains: query.search, mode: 'insensitive' } },
                { excerpt: { contains: query.search, mode: 'insensitive' } },
                { body: { contains: query.search, mode: 'insensitive' } },
            ];
        }
        const [items, total] = await Promise.all([
            this.prisma.helpArticle.findMany({
                where,
                orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }],
                skip: (page - 1) * limit,
                take: limit,
                include: { category: { select: { id: true, name: true, slug: true } } },
            }),
            this.prisma.helpArticle.count({ where }),
        ]);
        return { items, total, page, limit, pages: Math.ceil(total / limit) };
    }

    async getHelpArticle(idOrSlug: string) {
        const article = await this.prisma.helpArticle.findFirst({
            where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }], status: 'published' },
            include: { category: true, feedback: { select: { helpful: true } } },
        });
        if (!article) throw new NotFoundException('Article not found');
        await this.prisma.helpArticle.update({ where: { id: article.id }, data: { viewCount: { increment: 1 } } });
        return article;
    }

    async submitArticleFeedback(articleId: string, helpful: boolean, userId?: string, comment?: string) {
        const article = await this.prisma.helpArticle.findUnique({ where: { id: articleId } });
        if (!article) throw new NotFoundException('Article not found');
        await this.prisma.helpArticleFeedback.create({
            data: { articleId, helpful, userId: userId ?? null, comment },
        });
        await this.prisma.helpArticle.update({
            where: { id: articleId },
            data: helpful
                ? { helpfulCount: { increment: 1 } }
                : { notHelpfulCount: { increment: 1 } },
        });
        return { success: true };
    }

    // ─── 3. Tickets ────────────────────────────────────────────
    async createTicket(userId: string, dto: {
        module?: string; accountId?: string; businessId?: string;
        categoryId: string; subject: string; description: string;
        priority?: string; relatedOrderId?: string; relatedProductId?: string;
        attachments?: Array<{ url: string; fileName: string; fileType: string; fileSize?: number }>;
    }) {
        if (!dto.categoryId) throw new BadRequestException('Category is required');
        if (!dto.subject?.trim()) throw new BadRequestException('Subject is required');
        if (!dto.description?.trim()) throw new BadRequestException('Description is required');

        const category = await this.prisma.supportCategory.findUnique({ where: { id: dto.categoryId } });
        if (!category) throw new BadRequestException('Invalid category');

        const ticketNumber = await this.generateTicketNumber();

        const ticket = await this.prisma.supportTicket.create({
            data: {
                ticketNumber,
                userId,
                module: (dto.module as any) ?? 'BUSINESSES',
                accountId: dto.accountId ?? null,
                businessId: dto.businessId ?? null,
                categoryId: dto.categoryId,
                subject: dto.subject.trim(),
                description: dto.description.trim(),
                priority: (dto.priority as any) ?? 'NORMAL',
                status: 'OPEN',
                relatedOrderId: dto.relatedOrderId ?? null,
                relatedProductId: dto.relatedProductId ?? null,
            },
        });

        // Initial message from customer
        await this.prisma.supportMessage.create({
            data: {
                ticketId: ticket.id,
                authorId: userId,
                authorType: 'customer',
                body: dto.description.trim(),
            },
        });

        // Attachments
        if (dto.attachments?.length) {
            await this.prisma.supportAttachment.createMany({
                data: dto.attachments.map((a) => ({
                    ticketId: ticket.id,
                    url: a.url,
                    fileName: a.fileName,
                    fileType: a.fileType,
                    fileSize: a.fileSize,
                    uploadedBy: userId,
                })),
            });
        }

        // Status history
        await this.prisma.supportStatusHistory.create({
            data: {
                ticketId: ticket.id,
                toStatus: 'OPEN',
                changedBy: userId,
                note: 'Ticket created',
            },
        });

        return this.getTicket(userId, ticket.id);
    }

    async listMyTickets(userId: string, query: { status?: string; module?: string; priority?: string; page?: string; limit?: string }) {
        const page = Math.max(1, parseInt(query.page ?? '1', 10) || 1);
        const limit = Math.min(50, Math.max(1, parseInt(query.limit ?? '20', 10) || 20));
        const where: any = { userId };
        if (query.status) where.status = query.status;
        if (query.module) where.module = query.module;
        if (query.priority) where.priority = query.priority;

        const [items, total] = await Promise.all([
            this.prisma.supportTicket.findMany({
                where,
                orderBy: { lastActivityAt: 'desc' },
                skip: (page - 1) * limit,
                take: limit,
                include: {
                    category: { select: { name: true, slug: true } },
                    _count: { select: { messages: true, attachments: true } },
                },
            }),
            this.prisma.supportTicket.count({ where }),
        ]);
        return { items, total, page, limit, pages: Math.ceil(total / limit) };
    }

    async getTicket(userId: string, ticketId: string) {
        const t = await this.assertTicketAccess(userId, ticketId);
        const full = await this.prisma.supportTicket.findUnique({
            where: { id: t.id },
            include: {
                category: true,
                assignedAgent: { include: { user: { include: { profile: true } } } },
                messages: {
                    orderBy: { createdAt: 'asc' },
                    include: {
                        author: { select: { id: true, email: true } },
                        attachments: true,
                    },
                },
                attachments: true,
                statusHistory: { orderBy: { createdAt: 'asc' } },
                satisfaction: true,
            },
        });
        return full;
    }

    // ─── 4. Messages ───────────────────────────────────────────
    async addMessage(userId: string, ticketId: string, body: string, isInternal = false) {
        const t = await this.assertTicketAccess(userId, ticketId);
        if (!body?.trim()) throw new BadRequestException('Message is required');

        const agent = await this.prisma.supportAgent.findUnique({ where: { userId } });
        const authorType = agent ? 'agent' : 'customer';
        if (isInternal && !agent) throw new ForbiddenException('Internal notes only for agents');

        const msg = await this.prisma.supportMessage.create({
            data: { ticketId, authorId: userId, authorType, body: body.trim(), isInternal },
        });

        await this.prisma.supportTicket.update({
            where: { id: ticketId },
            data: { lastActivityAt: new Date() },
        });

        return msg;
    }

    // ─── 5. Attachments ────────────────────────────────────────
    async addAttachment(userId: string, ticketId: string, attachment: {
        url: string; fileName: string; fileType: string; fileSize?: number; messageId?: string;
    }) {
        await this.assertTicketAccess(userId, ticketId);
        return this.prisma.supportAttachment.create({
            data: {
                ticketId,
                messageId: attachment.messageId ?? null,
                url: attachment.url,
                fileName: attachment.fileName,
                fileType: attachment.fileType,
                fileSize: attachment.fileSize,
                uploadedBy: userId,
            },
        });
    }

    // ─── 6. Reopen ticket ──────────────────────────────────────
    async reopenTicket(userId: string, ticketId: string, reason?: string) {
        const t = await this.assertTicketAccess(userId, ticketId);
        if (!['RESOLVED', 'CLOSED'].includes(t.status)) {
            throw new BadRequestException('Only resolved/closed tickets can be reopened');
        }
        const updated = await this.prisma.supportTicket.update({
            where: { id: ticketId },
            data: { status: 'OPEN', resolvedAt: null, closedAt: null, lastActivityAt: new Date() },
        });
        await this.prisma.supportStatusHistory.create({
            data: {
                ticketId,
                fromStatus: t.status,
                toStatus: 'OPEN',
                changedBy: userId,
                note: reason ?? 'Reopened by customer',
            },
        });
        return updated;
    }

    // ─── 7. Satisfaction feedback ──────────────────────────────
    async submitSatisfaction(userId: string, ticketId: string, rating: number, comment?: string) {
        const t = await this.assertTicketAccess(userId, ticketId);
        if (rating < 1 || rating > 5) throw new BadRequestException('Rating must be 1-5');
        if (!['RESOLVED', 'CLOSED'].includes(t.status)) {
            throw new BadRequestException('Ticket must be resolved to rate');
        }
        return this.prisma.supportSatisfaction.upsert({
            where: { ticketId },
            update: { rating, comment },
            create: { ticketId, rating, comment },
        });
    }

    // ─── 8. Feature Requests ───────────────────────────────────
    async createFeatureRequest(userId: string, dto: { module: string; title: string; description: string }) {
        if (!dto.title?.trim()) throw new BadRequestException('Title is required');
        if (!dto.description?.trim()) throw new BadRequestException('Description is required');
        return this.prisma.featureRequest.create({
            data: {
                userId,
                module: (dto.module as any) ?? 'BUSINESSES',
                title: dto.title.trim(),
                description: dto.description.trim(),
            },
        });
    }

    async listFeatureRequests(query: { module?: string; status?: string; page?: string; limit?: string }) {
        const page = Math.max(1, parseInt(query.page ?? '1', 10) || 1);
        const limit = Math.min(50, Math.max(1, parseInt(query.limit ?? '20', 10) || 20));
        const where: any = {};
        if (query.module) where.module = query.module;
        if (query.status) where.status = query.status;

        const [items, total] = await Promise.all([
            this.prisma.featureRequest.findMany({
                where,
                orderBy: [{ upvotes: 'desc' }, { createdAt: 'desc' }],
                skip: (page - 1) * limit,
                take: limit,
            }),
            this.prisma.featureRequest.count({ where }),
        ]);
        return { items, total, page, limit, pages: Math.ceil(total / limit) };
    }

    async upvoteFeatureRequest(userId: string, id: string) {
        // Simple increment; production should track per-user upvotes
        const fr = await this.prisma.featureRequest.findUnique({ where: { id } });
        if (!fr) throw new NotFoundException('Feature request not found');
        return this.prisma.featureRequest.update({
            where: { id },
            data: { upvotes: { increment: 1 } },
        });
    }

    // ─── 9. System Status ──────────────────────────────────────
    async listIncidents(query: { status?: string; module?: string } = {}) {
        const where: any = {};
        if (query.status) where.status = query.status;
        if (query.module) where.affectedModules = { has: query.module as any };
        return this.prisma.systemIncident.findMany({
            where,
            orderBy: [{ status: 'asc' }, { startedAt: 'desc' }],
            take: 50,
        });
    }

    async getSystemStatus() {
        const incidents = await this.prisma.systemIncident.findMany({
            where: { status: { in: ['investigating', 'identified', 'monitoring'] } },
            orderBy: { startedAt: 'desc' },
        });
        const modules = ['BUSINESSES', 'FAN', 'TOURISM', 'PROVIDERS'];
        const status: Record<string, string> = {};
        for (const m of modules) {
            const affected = incidents.some((i) => i.affectedModules.includes(m as any));
            status[m] = affected ? 'degraded' : 'operational';
        }
        return {
            overall: incidents.length === 0 ? 'operational' : incidents.some((i) => i.severity === 'critical') ? 'major_outage' : 'degraded',
            modules: status,
            activeIncidents: incidents,
            updatedAt: new Date(),
        };
    }

    // ─── 10. Agent endpoints (admin) ───────────────────────────
    async listAllTickets(query: { status?: string; priority?: string; module?: string; assignedToMe?: boolean; userId?: string; page?: string; limit?: string }) {
        const page = Math.max(1, parseInt(query.page ?? '1', 10) || 1);
        const limit = Math.min(100, Math.max(1, parseInt(query.limit ?? '20', 10) || 20));
        const where: any = {};
        if (query.status) where.status = query.status;
        if (query.priority) where.priority = query.priority;
        if (query.module) where.module = query.module;
        if (query.userId) where.userId = query.userId;
        if (query.assignedToMe) where.assignedAgentId = { not: null };

        const [items, total] = await Promise.all([
            this.prisma.supportTicket.findMany({
                where,
                orderBy: [{ priority: 'desc' }, { lastActivityAt: 'desc' }],
                skip: (page - 1) * limit,
                take: limit,
                include: {
                    category: { select: { name: true } },
                    assignedAgent: { include: { user: { include: { profile: true } } } },
                    _count: { select: { messages: true } },
                },
            }),
            this.prisma.supportTicket.count({ where }),
        ]);
        return { items, total, page, limit, pages: Math.ceil(total / limit) };
    }

    async assignTicket(agentUserId: string, ticketId: string, agentId: string) {
        await this.assertAgent(agentUserId);
        const t = await this.prisma.supportTicket.findUnique({ where: { id: ticketId } });
        if (!t) throw new NotFoundException('Ticket not found');
        const updated = await this.prisma.supportTicket.update({
            where: { id: ticketId },
            data: { assignedAgentId: agentId, status: 'ASSIGNED', lastActivityAt: new Date() },
        });
        await this.prisma.supportStatusHistory.create({
            data: {
                ticketId,
                fromStatus: t.status,
                toStatus: 'ASSIGNED',
                changedBy: agentUserId,
                note: 'Assigned to agent',
            },
        });
        return updated;
    }

    async updateTicketStatus(agentUserId: string, ticketId: string, status: string, note?: string) {
        await this.assertAgent(agentUserId);
        const t = await this.prisma.supportTicket.findUnique({ where: { id: ticketId } });
        if (!t) throw new NotFoundException('Ticket not found');
        const allowed = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'WAITING_FOR_CUSTOMER', 'RESOLVED', 'CLOSED'];
        if (!allowed.includes(status)) throw new BadRequestException('Invalid status');

        const data: any = { status, lastActivityAt: new Date() };
        if (status === 'RESOLVED') data.resolvedAt = new Date();
        if (status === 'CLOSED') data.closedAt = new Date();

        const updated = await this.prisma.supportTicket.update({ where: { id: ticketId }, data });
        await this.prisma.supportStatusHistory.create({
            data: { ticketId, fromStatus: t.status, toStatus: status as any, changedBy: agentUserId, note },
        });
        return updated;
    }

    // ─── 11. Support Analytics (admin) ─────────────────────────
    async getAnalytics() {
        const [total, open, inProgress, resolved, avgFirstResponse, avgResolution, satisfaction, byCategory] = await Promise.all([
            this.prisma.supportTicket.count(),
            this.prisma.supportTicket.count({ where: { status: 'OPEN' } }),
            this.prisma.supportTicket.count({ where: { status: 'IN_PROGRESS' } }),
            this.prisma.supportTicket.count({ where: { status: 'RESOLVED' } }),
            // Avg first response: skip for simplicity (would need raw query)
            Promise.resolve(null),
            Promise.resolve(null),
            this.prisma.supportSatisfaction.aggregate({ _avg: { rating: true }, _count: { _all: true } }),
            this.prisma.supportTicket.groupBy({ by: ['categoryId'], _count: { _all: true } }),
        ]);

        return {
            totalTickets: total,
            openTickets: open,
            inProgressTickets: inProgress,
            resolvedTickets: resolved,
            satisfactionAverage: satisfaction._avg.rating ?? 0,
            satisfactionCount: satisfaction._count._all,
            ticketsByCategory: byCategory.map((c) => ({ categoryId: c.categoryId, count: c._count._all })),
        };
    }
}