import {
    BadRequestException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { BusinessesService } from '../businesses/businesses.service';

@Injectable()
export class MarketingService {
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

    private serialize<T extends Record<string, any>>(obj: T): T {
        const out: any = { ...obj };
        for (const k of Object.keys(out)) {
            if (typeof out[k] === 'bigint') out[k] = out[k].toString();
        }
        return out;
    }

    // ─── 1. Overview ───────────────────────────────────────────
    async getOverview(userId: string, businessId?: string) {
        const biz = await this.assertBusiness(userId, businessId);
        const [total, active, scheduled, completed, totalSpent, totalRevenue, coupons, promotions] =
            await Promise.all([
                this.prisma.campaign.count({ where: { businessId: biz.id } }),
                this.prisma.campaign.count({ where: { businessId: biz.id, status: 'active' } }),
                this.prisma.campaign.count({ where: { businessId: biz.id, status: 'scheduled' } }),
                this.prisma.campaign.count({ where: { businessId: biz.id, status: 'completed' } }),
                this.prisma.campaign.aggregate({ where: { businessId: biz.id }, _sum: { spentMinor: true } }),
                this.prisma.campaignMetric.aggregate({
                    where: { campaign: { businessId: biz.id } },
                    _sum: { revenueMinor: true },
                }),
                this.prisma.coupon.count({ where: { businessId: biz.id, isActive: true } }),
                this.prisma.promotion.count({ where: { businessId: biz.id, isActive: true } }),
            ]);

        return {
            totalCampaigns: total,
            activeCampaigns: active,
            scheduledCampaigns: scheduled,
            completedCampaigns: completed,
            totalSpentMinor: (totalSpent._sum.spentMinor ?? 0n).toString(),
            totalRevenueMinor: (totalRevenue._sum.revenueMinor ?? 0n).toString(),
            activeCoupons: coupons,
            activePromotions: promotions,
        };
    }

    // ─── 2. Campaigns CRUD ─────────────────────────────────────
    async listCampaigns(userId: string, businessId: string | undefined, query: {
        status?: string; objective?: string; search?: string; page?: string; limit?: string;
    }) {
        const biz = await this.assertBusiness(userId, businessId);
        const page = Math.max(1, parseInt(query.page ?? '1', 10) || 1);
        const limit = Math.min(100, Math.max(1, parseInt(query.limit ?? '20', 10) || 20));
        const where: any = { businessId: biz.id };
        if (query.status) where.status = query.status;
        if (query.objective) where.objective = query.objective;
        if (query.search) where.name = { contains: query.search, mode: 'insensitive' };

        const [items, total] = await Promise.all([
            this.prisma.campaign.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip: (page - 1) * limit,
                take: limit,
                include: { _count: { select: { coupons: true, promotions: true, metrics: true } } },
            }),
            this.prisma.campaign.count({ where }),
        ]);
        return { items: items.map((c) => this.serialize(c)), total, page, limit, pages: Math.ceil(total / limit) };
    }

    async getCampaign(userId: string, id: string, businessId?: string) {
        const biz = await this.assertBusiness(userId, businessId);
        const c = await this.prisma.campaign.findFirst({
            where: { id, businessId: biz.id },
            include: {
                audience: true,
                coupons: true,
                promotions: true,
                metrics: { orderBy: { date: 'asc' } },
            },
        });
        if (!c) throw new NotFoundException('Campaign not found');
        return this.serialize(c);
    }

    async createCampaign(userId: string, dto: any) {
        const biz = await this.assertBusiness(userId, dto.businessId);
        if (!dto.name?.trim()) throw new BadRequestException('Name is required');
        if (!dto.objective) throw new BadRequestException('Objective is required');

        return this.prisma.campaign.create({
            data: {
                businessId: biz.id,
                name: dto.name.trim(),
                description: dto.description,
                objective: dto.objective,
                status: dto.status ?? 'draft',
                channel: dto.channel ?? 'storefront',
                startsAt: dto.startsAt ? new Date(dto.startsAt) : null,
                endsAt: dto.endsAt ? new Date(dto.endsAt) : null,
                budgetMinor: BigInt(dto.budgetMinor ?? 0),
                audienceId: dto.audienceId ?? null,
            },
        });
    }

    async updateCampaign(userId: string, id: string, dto: any, businessId?: string) {
        const biz = await this.assertBusiness(userId, businessId);
        const c = await this.prisma.campaign.findFirst({ where: { id, businessId: biz.id } });
        if (!c) throw new NotFoundException('Campaign not found');
        const data: any = {};
        for (const k of ['name', 'description', 'objective', 'status', 'channel', 'startsAt', 'endsAt', 'audienceId']) {
            if (dto[k] !== undefined) data[k] = dto[k];
        }
        if (dto.budgetMinor !== undefined) data.budgetMinor = BigInt(dto.budgetMinor);
        if (data.startsAt) data.startsAt = new Date(data.startsAt);
        if (data.endsAt) data.endsAt = new Date(data.endsAt);
        return this.prisma.campaign.update({ where: { id }, data });
    }

    async deleteCampaign(userId: string, id: string, businessId?: string) {
        const biz = await this.assertBusiness(userId, businessId);
        await this.prisma.campaign.deleteMany({ where: { id, businessId: biz.id } });
        return { success: true };
    }

    async setCampaignStatus(userId: string, id: string, status: string, businessId?: string) {
        const biz = await this.assertBusiness(userId, businessId);
        const allowed = ['draft', 'scheduled', 'active', 'paused', 'completed', 'cancelled'];
        if (!allowed.includes(status)) throw new BadRequestException('Invalid status');
        const c = await this.prisma.campaign.findFirst({ where: { id, businessId: biz.id } });
        if (!c) throw new NotFoundException('Campaign not found');
        return this.prisma.campaign.update({ where: { id }, data: { status } });
    }

    // ─── 3. Coupons CRUD ───────────────────────────────────────
    async listCoupons(userId: string, businessId?: string) {
        const biz = await this.assertBusiness(userId, businessId);
        const items = await this.prisma.coupon.findMany({
            where: { businessId: biz.id },
            orderBy: { createdAt: 'desc' },
        });
        return items.map((c) => this.serialize(c));
    }

    async createCoupon(userId: string, dto: any) {
        const biz = await this.assertBusiness(userId, dto.businessId);
        if (!dto.code?.trim()) throw new BadRequestException('Code is required');
        return this.prisma.coupon.create({
            data: {
                businessId: biz.id,
                campaignId: dto.campaignId ?? null,
                code: dto.code.trim().toUpperCase(),
                type: dto.type ?? 'percentage',
                value: dto.value != null ? dto.value : null,
                minOrderMinor: dto.minOrderMinor != null ? BigInt(dto.minOrderMinor) : null,
                maxUses: dto.maxUses ?? null,
                perCustomerLimit: dto.perCustomerLimit ?? null,
                startsAt: dto.startsAt ? new Date(dto.startsAt) : null,
                expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
                isActive: dto.isActive ?? true,
            },
        });
    }

    async updateCoupon(userId: string, id: string, dto: any, businessId?: string) {
        const biz = await this.assertBusiness(userId, businessId);
        const c = await this.prisma.coupon.findFirst({ where: { id, businessId: biz.id } });
        if (!c) throw new NotFoundException('Coupon not found');
        const data: any = {};
        for (const k of ['code', 'type', 'value', 'maxUses', 'perCustomerLimit', 'startsAt', 'expiresAt', 'isActive']) {
            if (dto[k] !== undefined) data[k] = dto[k];
        }
        if (dto.minOrderMinor !== undefined) data.minOrderMinor = dto.minOrderMinor != null ? BigInt(dto.minOrderMinor) : null;
        if (data.startsAt) data.startsAt = new Date(data.startsAt);
        if (data.expiresAt) data.expiresAt = new Date(data.expiresAt);
        if (data.code) data.code = String(data.code).toUpperCase();
        return this.prisma.coupon.update({ where: { id }, data });
    }

    async deleteCoupon(userId: string, id: string, businessId?: string) {
        const biz = await this.assertBusiness(userId, businessId);
        await this.prisma.coupon.deleteMany({ where: { id, businessId: biz.id } });
        return { success: true };
    }

    // ─── 4. Promotions CRUD ────────────────────────────────────
    async listPromotions(userId: string, businessId?: string) {
        const biz = await this.assertBusiness(userId, businessId);
        const items = await this.prisma.promotion.findMany({
            where: { businessId: biz.id },
            orderBy: { createdAt: 'desc' },
        });
        return items.map((p) => this.serialize(p));
    }

    async createPromotion(userId: string, dto: any) {
        const biz = await this.assertBusiness(userId, dto.businessId);
        if (!dto.title?.trim()) throw new BadRequestException('Title is required');
        return this.prisma.promotion.create({
            data: {
                businessId: biz.id,
                campaignId: dto.campaignId ?? null,
                productId: dto.productId ?? null,
                title: dto.title.trim(),
                description: dto.description,
                type: dto.type ?? 'featured',
                discountMinor: dto.discountMinor != null ? BigInt(dto.discountMinor) : null,
                discountPct: dto.discountPct != null ? dto.discountPct : null,
                startsAt: dto.startsAt ? new Date(dto.startsAt) : null,
                endsAt: dto.endsAt ? new Date(dto.endsAt) : null,
                isActive: dto.isActive ?? true,
            },
        });
    }

    async updatePromotion(userId: string, id: string, dto: any, businessId?: string) {
        const biz = await this.assertBusiness(userId, businessId);
        const p = await this.prisma.promotion.findFirst({ where: { id, businessId: biz.id } });
        if (!p) throw new NotFoundException('Promotion not found');
        const data: any = {};
        for (const k of ['title', 'description', 'type', 'discountPct', 'startsAt', 'endsAt', 'isActive']) {
            if (dto[k] !== undefined) data[k] = dto[k];
        }
        if (dto.discountMinor !== undefined) data.discountMinor = dto.discountMinor != null ? BigInt(dto.discountMinor) : null;
        if (data.startsAt) data.startsAt = new Date(data.startsAt);
        if (data.endsAt) data.endsAt = new Date(data.endsAt);
        return this.prisma.promotion.update({ where: { id }, data });
    }

    async deletePromotion(userId: string, id: string, businessId?: string) {
        const biz = await this.assertBusiness(userId, businessId);
        await this.prisma.promotion.deleteMany({ where: { id, businessId: biz.id } });
        return { success: true };
    }

    // ─── 5. Audiences ──────────────────────────────────────────
    async listAudiences(userId: string, businessId?: string) {
        const biz = await this.assertBusiness(userId, businessId);
        return this.prisma.marketingAudience.findMany({
            where: { businessId: biz.id },
            orderBy: { name: 'asc' },
        });
    }

    async createAudience(userId: string, dto: any) {
        const biz = await this.assertBusiness(userId, dto.businessId);
        if (!dto.name?.trim()) throw new BadRequestException('Name is required');
        return this.prisma.marketingAudience.create({
            data: {
                businessId: biz.id,
                name: dto.name.trim(),
                description: dto.description,
                rules: dto.rules ?? {},
            },
        });
    }

    async updateAudience(userId: string, id: string, dto: any, businessId?: string) {
        const biz = await this.assertBusiness(userId, businessId);
        const a = await this.prisma.marketingAudience.findFirst({ where: { id, businessId: biz.id } });
        if (!a) throw new NotFoundException('Audience not found');
        return this.prisma.marketingAudience.update({
            where: { id },
            data: { name: dto.name, description: dto.description, rules: dto.rules },
        });
    }

    async deleteAudience(userId: string, id: string, businessId?: string) {
        const biz = await this.assertBusiness(userId, businessId);
        await this.prisma.marketingAudience.deleteMany({ where: { id, businessId: biz.id } });
        return { success: true };
    }

    // ─── 6. Budget ─────────────────────────────────────────────
    async listBudgets(userId: string, businessId?: string) {
        const biz = await this.assertBusiness(userId, businessId);
        const items = await this.prisma.marketingBudget.findMany({
            where: { businessId: biz.id },
            orderBy: { startsAt: 'desc' },
        });
        return items.map((b) => this.serialize(b));
    }

    async createBudget(userId: string, dto: any) {
        const biz = await this.assertBusiness(userId, dto.businessId);
        if (!dto.budgetMinor) throw new BadRequestException('Budget is required');
        return this.prisma.marketingBudget.create({
            data: {
                businessId: biz.id,
                period: dto.period ?? 'monthly',
                budgetMinor: BigInt(dto.budgetMinor),
                currencyCode: dto.currencyCode ?? 'TZS',
                startsAt: dto.startsAt ? new Date(dto.startsAt) : new Date(),
                endsAt: dto.endsAt ? new Date(dto.endsAt) : new Date(Date.now() + 30 * 86400000),
            },
        });
    }

    async deleteBudget(userId: string, id: string, businessId?: string) {
        const biz = await this.assertBusiness(userId, businessId);
        await this.prisma.marketingBudget.deleteMany({ where: { id, businessId: biz.id } });
        return { success: true };
    }

    // ─── 7. Campaign performance ───────────────────────────────
    async getCampaignPerformance(userId: string, campaignId: string, businessId?: string) {
        const biz = await this.assertBusiness(userId, businessId);
        const c = await this.prisma.campaign.findFirst({ where: { id: campaignId, businessId: biz.id } });
        if (!c) throw new NotFoundException('Campaign not found');
        const [metrics, totals] = await Promise.all([
            this.prisma.campaignMetric.findMany({ where: { campaignId }, orderBy: { date: 'asc' } }),
            this.prisma.campaignMetric.aggregate({
                where: { campaignId },
                _sum: { impressions: true, clicks: true, conversions: true, revenueMinor: true, spendMinor: true },
            }),
        ]);
        const sum = totals._sum;
        const clicks = sum.clicks ?? 0;
        const impressions = sum.impressions ?? 0;
        const conversions = sum.conversions ?? 0;
        const revenue = Number(sum.revenueMinor ?? 0n);
        const spend = Number(sum.spendMinor ?? 0n);
        return {
            campaign: this.serialize(c),
            metrics: metrics.map((m) => this.serialize(m)),
            totals: {
                impressions,
                clicks,
                conversions,
                revenueMinor: revenue.toString(),
                spendMinor: spend.toString(),
                ctr: impressions ? clicks / impressions : 0,
                conversionRate: clicks ? conversions / clicks : 0,
                roas: spend ? revenue / spend : 0,
            },
        };
    }

    // ─── 8. Settings ───────────────────────────────────────────
    async getSettings(userId: string, businessId?: string) {
        const biz = await this.assertBusiness(userId, businessId);
        let s = await this.prisma.marketingSettings.findUnique({ where: { businessId: biz.id } });
        if (!s) {
            s = await this.prisma.marketingSettings.create({ data: { businessId: biz.id } });
        }
        return s;
    }

    async updateSettings(userId: string, dto: any, businessId?: string) {
        const biz = await this.assertBusiness(userId, businessId);
        return this.prisma.marketingSettings.upsert({
            where: { businessId: biz.id },
            update: {
                defaultCurrency: dto.defaultCurrency,
                retargetingEnabled: dto.retargetingEnabled,
                consentRequired: dto.consentRequired,
            },
            create: {
                businessId: biz.id,
                defaultCurrency: dto.defaultCurrency ?? 'TZS',
                retargetingEnabled: dto.retargetingEnabled ?? false,
                consentRequired: dto.consentRequired ?? true,
            },
        });
    }
}