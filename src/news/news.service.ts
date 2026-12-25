import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import {
    AdminCreateArticleDto, CreatePartnerDto, RejectArticleDto,
    SubmitArticleDto, UpdateArticleDto, UpdatePartnerDto,
} from './dto/news.dto';

@Injectable()
export class NewsService {
    constructor(private readonly prisma: PrismaService) { }

    // ══════════════ PUBLIC ══════════════

    async listPublished(query: { category?: string; tag?: string; limit?: number }) {
        const where: any = { status: 'published' };
        if (query.category) where.category = query.category;
        if (query.tag) where.tags = { has: query.tag };
        return this.prisma.newsArticle.findMany({
            where,
            orderBy: { publishedAt: 'desc' },
            take: Math.min(query.limit ?? 50, 100),
            select: {
                id: true, title: true, slug: true, summary: true, coverUrl: true,
                category: true, tags: true, attribution: true, publishedAt: true,
                partner: { select: { id: true, name: true, slug: true, logoUrl: true } },
            },
        });
    }

    async getPublishedBySlug(slug: string) {
        const a = await this.prisma.newsArticle.findFirst({
            where: { slug, status: 'published' },
            include: {
                partner: { select: { id: true, name: true, slug: true, logoUrl: true, websiteUrl: true } },
            },
        });
        if (!a) throw new NotFoundException('Article not found');
        return a;
    }

    // ══════════════ PARTNER ══════════════

    async partnerSubmit(userId: string, dto: SubmitArticleDto) {
        const user = await this.prisma.user.findUnique({
            where: { id: userId },
            include: { partner: true },
        });
        if (!user || !user.partnerId || !user.partner) {
            throw new ForbiddenException('Not a media partner account');
        }
        if (user.partner.status !== 'active') {
            throw new ForbiddenException('Partner account not active');
        }

        const slug = await this.uniqueSlug(this.slugify(dto.title));
        const attribution = `Original: ${user.partner.name}`;

        return this.prisma.newsArticle.create({
            data: {
                partnerId: user.partnerId,
                title: dto.title.trim(),
                slug,
                summary: dto.summary,
                body: dto.body,
                coverUrl: dto.coverUrl,
                category: dto.category ?? 'football',
                tags: dto.tags ?? [],
                sourceUrl: dto.sourceUrl,
                attribution,
                status: 'pending',
                submittedBy: userId,
            },
        });
    }

    async partnerListOwn(userId: string) {
        return this.prisma.newsArticle.findMany({
            where: { submittedBy: userId },
            orderBy: { createdAt: 'desc' },
            take: 100,
        });
    }

    async partnerGetOwn(userId: string, id: string) {
        const a = await this.prisma.newsArticle.findUnique({ where: { id } });
        if (!a || a.submittedBy !== userId) throw new NotFoundException('Article not found');
        return a;
    }

    // ══════════════ ADMIN — ARTICLES ══════════════

    async adminList(query: { status?: string }) {
        return this.prisma.newsArticle.findMany({
            where: query.status ? { status: query.status } : {},
            orderBy: { createdAt: 'desc' },
            take: 200,
            include: {
                partner: { select: { id: true, name: true, slug: true } },
                submittedByUser: { select: { id: true, email: true } },
                reviewedByUser: { select: { id: true, email: true } },
            },
        });
    }

    async adminGet(id: string) {
        const a = await this.prisma.newsArticle.findUnique({
            where: { id },
            include: {
                partner: true,
                submittedByUser: { select: { id: true, email: true } },
                reviewedByUser: { select: { id: true, email: true } },
            },
        });
        if (!a) throw new NotFoundException('Article not found');
        return a;
    }

    async adminCreate(adminId: string, dto: AdminCreateArticleDto) {
        const slug = dto.slug
            ? await this.uniqueSlug(dto.slug)
            : await this.uniqueSlug(this.slugify(dto.title));

        return this.prisma.newsArticle.create({
            data: {
                title: dto.title.trim(),
                slug,
                summary: dto.summary,
                body: dto.body,
                coverUrl: dto.coverUrl,
                category: dto.category ?? 'football',
                tags: dto.tags ?? [],
                sourceUrl: dto.sourceUrl,
                attribution: dto.attribution ?? 'MAVO Editorial',
                status: 'published',
                submittedBy: adminId,
                reviewedBy: adminId,
                reviewedAt: new Date(),
                publishedAt: new Date(),
            },
        });
    }

    async adminUpdate(id: string, dto: UpdateArticleDto) {
        await this.adminGet(id); // ensures exists
        return this.prisma.newsArticle.update({
            where: { id },
            data: {
                ...(dto.title !== undefined && { title: dto.title.trim() }),
                ...(dto.summary !== undefined && { summary: dto.summary }),
                ...(dto.body !== undefined && { body: dto.body }),
                ...(dto.coverUrl !== undefined && { coverUrl: dto.coverUrl }),
                ...(dto.category !== undefined && { category: dto.category }),
                ...(dto.tags !== undefined && { tags: dto.tags }),
                ...(dto.sourceUrl !== undefined && { sourceUrl: dto.sourceUrl }),
            },
        });
    }

    async adminApprove(verifierId: string, id: string) {
        const a = await this.adminGet(id);
        if (a.status === 'published') throw new BadRequestException('Already published');
        if (a.status === 'rejected') throw new BadRequestException('Article was rejected');

        // Maker-checker — verifier must not be same as submitter
        if (a.submittedBy === verifierId) {
            throw new ForbiddenException('Maker-checker: you cannot approve your own submission');
        }

        return this.prisma.newsArticle.update({
            where: { id },
            data: {
                status: 'published',
                reviewedBy: verifierId,
                reviewedAt: new Date(),
                publishedAt: new Date(),
            },
        });
    }

    async adminReject(verifierId: string, id: string, dto: RejectArticleDto) {
        const a = await this.adminGet(id);
        if (a.submittedBy === verifierId) {
            throw new ForbiddenException('Maker-checker: you cannot reject your own submission');
        }

        return this.prisma.newsArticle.update({
            where: { id },
            data: {
                status: 'rejected',
                reviewedBy: verifierId,
                reviewedAt: new Date(),
                rejectionReason: dto.reason,
            },
        });
    }

    async adminDelete(id: string) {
        await this.adminGet(id);
        await this.prisma.newsArticle.delete({ where: { id } });
        return { deleted: true };
    }

    // ══════════════ ADMIN — PARTNERS ══════════════

    async listPartners() {
        return this.prisma.mediaPartner.findMany({
            orderBy: [{ status: 'asc' }, { name: 'asc' }],
            include: {
                _count: { select: { articles: true, users: true } },
                users: {
                    select: {
                        id: true, email: true, phone: true,
                        profile: { select: { fullName: true } },
                    },
                },
            },
        });
    }
    async getPartner(id: string) {
        const p = await this.prisma.mediaPartner.findUnique({
            where: { id },
            include: {
                _count: { select: { articles: true, users: true } },
                users: {
                    select: {
                        id: true, email: true, phone: true,
                        profile: { select: { fullName: true } },
                    },
                },
            },
        });
        if (!p) throw new NotFoundException('Partner not found');
        return p;
    }
    async createPartner(dto: CreatePartnerDto) {
        const slug = dto.slug ?? this.slugify(dto.name);
        const existing = await this.prisma.mediaPartner.findUnique({ where: { slug } });
        if (existing) throw new BadRequestException(`Slug "${slug}" already exists`);

        return this.prisma.mediaPartner.create({
            data: {
                name: dto.name.trim(),
                slug,
                logoUrl: dto.logoUrl,
                websiteUrl: dto.websiteUrl,
                contactEmail: dto.contactEmail,
                contractRef: dto.contractRef,
            },
        });
    }

    async updatePartner(id: string, dto: UpdatePartnerDto) {
        await this.getPartner(id);
        return this.prisma.mediaPartner.update({
            where: { id },
            data: {
                ...(dto.name !== undefined && { name: dto.name.trim() }),
                ...(dto.logoUrl !== undefined && { logoUrl: dto.logoUrl }),
                ...(dto.websiteUrl !== undefined && { websiteUrl: dto.websiteUrl }),
                ...(dto.contactEmail !== undefined && { contactEmail: dto.contactEmail }),
                ...(dto.status !== undefined && { status: dto.status }),
                ...(dto.contractRef !== undefined && { contractRef: dto.contractRef }),
            },
        });
    }

    async attachUserToPartner(partnerId: string, userId: string) {
        await this.getPartner(partnerId);
        const user = await this.prisma.user.findUnique({ where: { id: userId } });
        if (!user) throw new NotFoundException('User not found');
        return this.prisma.user.update({
            where: { id: userId },
            data: { partnerId },
        });
    }

    async detachUserFromPartner(userId: string) {
        return this.prisma.user.update({
            where: { id: userId },
            data: { partnerId: null },
        });
    }

    // ══════════════ HELPERS ══════════════

    private slugify(text: string): string {
        return text
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9\s-]/g, '')
            .replace(/\s+/g, '-')
            .replace(/-+/g, '-')
            .substring(0, 80);
    }

    private async uniqueSlug(base: string): Promise<string> {
        let slug = base;
        let i = 0;
        while (true) {
            const exists = await this.prisma.newsArticle.findUnique({ where: { slug } });
            if (!exists) return slug;
            i += 1;
            slug = `${base}-${i}`;
        }
    }
}