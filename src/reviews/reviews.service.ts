import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { BusinessesService } from '../businesses/businesses.service';

@Injectable()
export class ReviewsService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly businesses: BusinessesService,
    ) { }

    private async assertBusiness(userId: string, businessId?: string) {
        if (businessId) {
            const biz = await this.prisma.business.findUnique({ where: { id: businessId } });
            if (!biz || biz.ownerId !== userId) throw new NotFoundException('Business not found');
            return biz;
        }
        return this.businesses.getPrimaryForOwner(userId);
    }

    private async assertReview(businessId: string, reviewId: string) {
        const r = await this.prisma.businessReview.findFirst({ where: { id: reviewId, businessId } });
        if (!r) throw new NotFoundException('Review not found');
        return r;
    }

    private serialize<T extends Record<string, any>>(o: T): T {
        const out: any = { ...o };
        for (const k of Object.keys(out)) if (typeof out[k] === 'bigint') out[k] = out[k].toString();
        return out;
    }

    // ─── 1. Overview ───────────────────────────────────────────
    async getOverview(userId: string, businessId?: string) {
        const biz = await this.assertBusiness(userId, businessId);
        const [total, published, pending, reported, replied, avg, distribution] = await Promise.all([
            this.prisma.businessReview.count({ where: { businessId: biz.id } }),
            this.prisma.businessReview.count({ where: { businessId: biz.id, status: 'published' } }),
            this.prisma.businessReview.count({ where: { businessId: biz.id, status: 'pending' } }),
            this.prisma.reviewReport.count({ where: { review: { businessId: biz.id }, status: 'pending' } }),
            this.prisma.businessReview.count({ where: { businessId: biz.id, response: { isNot: null } } }),
            this.prisma.businessReview.aggregate({ where: { businessId: biz.id, status: 'published' }, _avg: { rating: true } }),
            this.prisma.businessReview.groupBy({ by: ['rating'], where: { businessId: biz.id, status: 'published' }, _count: { _all: true } }),
        ]);

        return {
            totalReviews: total,
            publishedReviews: published,
            pendingReviews: pending,
            reportedReviews: reported,
            repliedReviews: replied,
            pendingReplies: published - replied,
            averageRating: avg._avg.rating ?? 0,
            ratingDistribution: [1, 2, 3, 4, 5].map((r) => ({
                rating: r,
                count: distribution.find((d) => d.rating === r)?._count._all ?? 0,
            })),
        };
    }

    // ─── 2. List reviews ───────────────────────────────────────
    async list(userId: string, businessId: string | undefined, query: {
        status?: string; rating?: string; entityType?: string; replied?: string;
        reported?: string; search?: string; page?: string; limit?: string;
    }) {
        const biz = await this.assertBusiness(userId, businessId);
        const page = Math.max(1, parseInt(query.page ?? '1', 10) || 1);
        const limit = Math.min(100, Math.max(1, parseInt(query.limit ?? '20', 10) || 20));

        const where: any = { businessId: biz.id };
        if (query.status) where.status = query.status;
        if (query.rating) where.rating = parseInt(query.rating, 10);
        if (query.entityType) where.entityType = query.entityType;
        if (query.replied === 'true') where.response = { isNot: null };
        if (query.replied === 'false') where.response = { is: null };
        if (query.reported === 'true') where.reports = { some: { status: 'pending' } };
        if (query.search) where.comment = { contains: query.search, mode: 'insensitive' };

        const [items, total] = await Promise.all([
            this.prisma.businessReview.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip: (page - 1) * limit,
                take: limit,
                include: {
                    response: true,
                    media: true,
                    reports: { where: { status: 'pending' }, select: { id: true, reason: true } },
                },
            }),
            this.prisma.businessReview.count({ where }),
        ]);

        return { items: items.map((r) => this.serialize(r)), total, page, limit, pages: Math.ceil(total / limit) };
    }

    // ─── 3. Get one ────────────────────────────────────────────
    async getOne(userId: string, id: string, businessId?: string) {
        const biz = await this.assertBusiness(userId, businessId);
        const r = await this.prisma.businessReview.findFirst({
            where: { id, businessId: biz.id },
            include: {
                response: { include: { author: { include: { profile: true } } } },
                media: true,
                reports: true,
                appeals: true,
                moderationLogs: { orderBy: { createdAt: 'desc' } },
            },
        });
        if (!r) throw new NotFoundException('Review not found');
        return this.serialize(r);
    }

    // ─── 4. Reply to review ────────────────────────────────────
    async reply(userId: string, reviewId: string, content: string, businessId?: string) {
        const biz = await this.assertBusiness(userId, businessId);
        await this.assertReview(biz.id, reviewId);
        if (!content?.trim()) throw new BadRequestException('Content is required');

        const existing = await this.prisma.reviewResponse.findUnique({ where: { reviewId } });
        if (existing) throw new BadRequestException('Review already has a response');

        const [resp] = await this.prisma.$transaction([
            this.prisma.reviewResponse.create({
                data: { reviewId, authorId: userId, content: content.trim() },
            }),
            this.prisma.businessReview.update({
                where: { id: reviewId },
                data: { respondedAt: new Date() },
            }),
        ]);
        return resp;
    }

    async updateReply(userId: string, reviewId: string, content: string, businessId?: string) {
        const biz = await this.assertBusiness(userId, businessId);
        await this.assertReview(biz.id, reviewId);
        const resp = await this.prisma.reviewResponse.findUnique({ where: { reviewId } });
        if (!resp) throw new NotFoundException('No response yet');
        if (resp.authorId !== userId) throw new ForbiddenException('Not your response');
        return this.prisma.reviewResponse.update({ where: { id: resp.id }, data: { content: content.trim() } });
    }

    async deleteReply(userId: string, reviewId: string, businessId?: string) {
        const biz = await this.assertBusiness(userId, businessId);
        await this.assertReview(biz.id, reviewId);
        const resp = await this.prisma.reviewResponse.findUnique({ where: { reviewId } });
        if (!resp) throw new NotFoundException('No response');
        if (resp.authorId !== userId) throw new ForbiddenException('Not your response');
        await this.prisma.reviewResponse.delete({ where: { id: resp.id } });
        await this.prisma.businessReview.update({ where: { id: reviewId }, data: { respondedAt: null } });
        return { success: true };
    }

    // ─── 5. Report review (by business owner) ──────────────────
    async report(userId: string, reviewId: string, dto: { reason: string; details?: string }, businessId?: string) {
        const biz = await this.assertBusiness(userId, businessId);
        await this.assertReview(biz.id, reviewId);
        const allowed = ['spam', 'offensive', 'fake', 'irrelevant', 'other'];
        if (!allowed.includes(dto.reason)) throw new BadRequestException('Invalid reason');

        return this.prisma.reviewReport.upsert({
            where: { reviewId_reporterId: { reviewId, reporterId: userId } },
            update: { reason: dto.reason, details: dto.details },
            create: { reviewId, reporterId: userId, reason: dto.reason, details: dto.details },
        });
    }

    // ─── 6. Appeal moderation decision ─────────────────────────
    async appeal(userId: string, reviewId: string, reason: string, businessId?: string) {
        const biz = await this.assertBusiness(userId, businessId);
        await this.assertReview(biz.id, reviewId);
        if (!reason?.trim()) throw new BadRequestException('Reason is required');
        return this.prisma.reviewAppeal.create({
            data: { reviewId, appellantId: userId, reason: reason.trim() },
        });
    }

    // ─── 7. Rating distribution / analytics ────────────────────
    async getAnalytics(userId: string, businessId?: string, query: { from?: string; to?: string } = {}) {
        const biz = await this.assertBusiness(userId, businessId);
        const where: any = { businessId: biz.id };
        if (query.from || query.to) {
            where.createdAt = {};
            if (query.from) where.createdAt.gte = new Date(query.from);
            if (query.to) where.createdAt.lte = new Date(query.to);
        }
        const [byRating, byEntity, replied, total] = await Promise.all([
            this.prisma.businessReview.groupBy({ by: ['rating'], where, _count: { _all: true } }),
            this.prisma.businessReview.groupBy({ by: ['entityType'], where, _count: { _all: true } }),
            this.prisma.businessReview.count({ where: { ...where, response: { isNot: null } } }),
            this.prisma.businessReview.count({ where }),
        ]);
        return {
            total,
            replyRate: total ? replied / total : 0,
            byRating: byRating.map((r) => ({ rating: r.rating, count: r._count._all })),
            byEntityType: byEntity.map((e) => ({ entityType: e.entityType ?? 'business', count: e._count._all })),
        };
    }

    // ─── 8. Verified purchase flag (called by orders service) ──
    async markVerifiedPurchase(businessId: string, userId: string, orderId: string) {
        const review = await this.prisma.businessReview.findUnique({
            where: { businessId_userId: { businessId, userId } },
        });
        if (!review) return null;
        return this.prisma.businessReview.update({
            where: { id: review.id },
            data: { verifiedPurchase: true, orderId },
        });
    }
}