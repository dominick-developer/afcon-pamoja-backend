// @ts-nocheck
import { Inject,  Injectable, NotFoundException, BadRequestException  } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { BusinessesService } from '../businesses/businesses.service';

@Injectable()
export class AnalyticsService {
    constructor(
        @Inject(PrismaService) private readonly prisma: any,
        private readonly businesses: BusinessesService,
    ) { }

    // ─── Helpers ───────────────────────────────────────────────
    private async assertBusiness(userId: string, businessId?: string) {
        if (businessId) {
            const biz = await this.prisma.business.findUnique({ where: { id: businessId } });
            if (!biz || biz.ownerId !== userId) throw new NotFoundException('Business not found');
            return biz;
        }
        return this.businesses.getPrimaryForOwner(userId);
    }

    private parseRange(query: { from?: string; to?: string; period?: string }) {
        const now = new Date();
        let start: Date, end: Date;
        if (query.from && query.to) {
            start = new Date(query.from);
            end = new Date(query.to);
        } else {
            end = new Date(now);
            switch (query.period) {
                case 'today':
                    start = new Date(now); start.setHours(0, 0, 0, 0); end.setHours(23, 59, 59, 999); break;
                case 'month':
                    start = new Date(now.getFullYear(), now.getMonth(), 1); break;
                case 'year':
                    start = new Date(now.getFullYear(), 0, 1); break;
                case 'week':
                default:
                    start = new Date(now); start.setDate(now.getDate() - 6); start.setHours(0, 0, 0, 0);
            }
        }
        const span = end.getTime() - start.getTime();
        const prevEnd = new Date(start.getTime() - 1);
        const prevStart = new Date(prevEnd.getTime() - span);
        return { start, end, prevStart, prevEnd };
    }

    private growth(cur: number, prev: number): number | null {
        if (prev === 0) return cur > 0 ? 100 : null;
        return ((cur - prev) / prev) * 100;
    }

    private toStr(v: bigint | number | null | undefined): string {
        return (v ?? 0n).toString();
    }

    // ─── Financial breakdown helper ────────────────────────────
    private async financials(businessId: string, start: Date, end: Date) {
        const [orders, refunds, payments] = await Promise.all([
            this.prisma.order.findMany({
                where: { businessId, createdAt: { gte: start, lte: end } },
                select: {
                    id: true, status: true, totalMinor: true, subtotalMinor: true,
                    discountMinor: true, deliveryMinor: true, taxMinor: true,
                    currencyCode: true, createdAt: true,
                },
            }),
            this.prisma.order.findMany({
                where: { businessId, status: 'REFUNDED', createdAt: { gte: start, lte: end } },
                select: { totalMinor: true },
            }),
            this.prisma.order.count({
                where: { businessId, status: { in: ['PENDING', 'PROCESSING', 'CONFIRMED'] }, createdAt: { gte: start, lte: end } },
            }),
        ]);

        const grossSales = orders.reduce((s, o) => s + o.subtotalMinor, 0n);
        const discounts = orders.reduce((s, o) => s + (o.discountMinor ?? 0n), 0n);
        const refundsTotal = refunds.reduce((s, o) => s + o.totalMinor, 0n);
        const netSales = grossSales - discounts;
        const delivered = orders.filter((o) => ['DELIVERED', 'COMPLETED'].includes(o.status));
        const amountCollected = delivered.reduce((s, o) => s + o.totalMinor, 0n);
        const outstanding = orders
            .filter((o) => !['DELIVERED', 'COMPLETED', 'CANCELLED', 'REFUNDED', 'REJECTED'].includes(o.status))
            .reduce((s, o) => s + o.totalMinor, 0n);
        const platformFees = netSales * 5n / 100n; // placeholder: configurable in production

        return {
            grossSalesMinor: this.toStr(grossSales),
            discountsMinor: this.toStr(discounts),
            refundsMinor: this.toStr(refundsTotal),
            netSalesMinor: this.toStr(netSales),
            amountCollectedMinor: this.toStr(amountCollected),
            outstandingPaymentsMinor: this.toStr(outstanding),
            platformFeesMinor: this.toStr(platformFees),
            pendingOrders: payments,
        };
    }

    // ─── 1. Overview ───────────────────────────────────────────
    async getOverview(userId: string, businessId: string | undefined, query: { from?: string; to?: string; period?: string }) {
        const biz = await this.assertBusiness(userId, businessId);
        const { start, end, prevStart, prevEnd } = this.parseRange(query);

        const [revCur, revPrev, ordCur, ordPrev, custCur, custPrev, fin] = await Promise.all([
            this.prisma.order.aggregate({
                where: { businessId: biz.id, status: { in: ['DELIVERED', 'COMPLETED'] }, createdAt: { gte: start, lte: end } },
                _sum: { totalMinor: true },
            }),
            this.prisma.order.aggregate({
                where: { businessId: biz.id, status: { in: ['DELIVERED', 'COMPLETED'] }, createdAt: { gte: prevStart, lte: prevEnd } },
                _sum: { totalMinor: true },
            }),
            this.prisma.order.count({ where: { businessId: biz.id, createdAt: { gte: start, lte: end } } }),
            this.prisma.order.count({ where: { businessId: biz.id, createdAt: { gte: prevStart, lte: prevEnd } } }),
            this.prisma.customer.count({ where: { businessId: biz.id, createdAt: { gte: start, lte: end } } }),
            this.prisma.customer.count({ where: { businessId: biz.id, createdAt: { gte: prevStart, lte: prevEnd } } }),
            this.financials(biz.id, start, end),
        ]);

        const rC = Number(revCur._sum.totalMinor ?? 0n);
        const rP = Number(revPrev._sum.totalMinor ?? 0n);

        return {
            dateRange: { from: start, to: end },
            revenue: { valueMinor: this.toStr(revCur._sum.totalMinor), growth: this.growth(rC, rP) },
            orders: { value: ordCur, growth: this.growth(ordCur, ordPrev) },
            newCustomers: { value: custCur, growth: this.growth(custCur, custPrev) },
            financials: fin,
        };
    }

    // ─── 2. Sales Analytics ────────────────────────────────────
    async getSales(userId: string, businessId: string | undefined, query: { from?: string; to?: string; period?: string; groupBy?: string }) {
        const biz = await this.assertBusiness(userId, businessId);
        const { start, end, prevStart, prevEnd } = this.parseRange(query);

        const orders = await this.prisma.order.findMany({
            where: { businessId: biz.id, status: { in: ['DELIVERED', 'COMPLETED'] }, createdAt: { gte: start, lte: end } },
            select: { totalMinor: true, createdAt: true, currencyCode: true },
            orderBy: { createdAt: 'asc' },
        });
        const prevOrders = await this.prisma.order.aggregate({
            where: { businessId: biz.id, status: { in: ['DELIVERED', 'COMPLETED'] }, createdAt: { gte: prevStart, lte: prevEnd } },
            _sum: { totalMinor: true },
        });

        const buckets = new Map<string, bigint>();
        const groupBy = query.groupBy ?? 'day';
        for (const o of orders) {
            const key = groupBy === 'month'
                ? o.createdAt.toISOString().slice(0, 7)
                : o.createdAt.toISOString().slice(0, 10);
            buckets.set(key, (buckets.get(key) ?? 0n) + o.totalMinor);
        }
        const points = Array.from(buckets.entries())
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([date, totalMinor]) => ({ date, totalMinor: totalMinor.toString() }));

        const total = orders.reduce((s, o) => s + o.totalMinor, 0n);
        const prev = Number(prevOrders._sum.totalMinor ?? 0n);
        return {
            totalMinor: total.toString(),
            growth: this.growth(Number(total), prev),
            currencyCode: orders[0]?.currencyCode ?? 'TZS',
            points,
            dateRange: { from: start, to: end },
        };
    }

    // ─── 3. Orders Analytics ───────────────────────────────────
    async getOrders(userId: string, businessId: string | undefined, query: any) {
        const biz = await this.assertBusiness(userId, businessId);
        const { start, end } = this.parseRange(query);

        const statuses = ['PENDING', 'PROCESSING', 'CONFIRMED', 'SHIPPED', 'DISPATCHED', 'READY', 'IN_DELIVERY', 'DELIVERED', 'COMPLETED', 'CANCELLED', 'REFUNDED', 'REJECTED'];
        const counts = await Promise.all(
            statuses.map((s) => this.prisma.order.count({ where: { businessId: biz.id, status: s, createdAt: { gte: start, lte: end } } })),
        );
        const byStatus = Object.fromEntries(statuses.map((s, i) => [s, counts[i]]));

        const totals = await this.prisma.order.aggregate({
            where: { businessId: biz.id, createdAt: { gte: start, lte: end } },
            _sum: { totalMinor: true }, _avg: { totalMinor: true }, _count: { _all: true },
        });

        return {
            byStatus,
            totalOrders: totals._count._all,
            totalValueMinor: this.toStr(totals._sum.totalMinor),
            averageOrderValueMinor: this.toStr(totals._avg.totalMinor ? BigInt(Math.round(Number(totals._avg.totalMinor))) : 0n),
            dateRange: { from: start, to: end },
        };
    }

    // ─── 4. Product Analytics ──────────────────────────────────
    async getProducts(userId: string, businessId: string | undefined, query: any) {
        const biz = await this.assertBusiness(userId, businessId);
        const { start, end } = this.parseRange(query);

        const items = await this.prisma.orderItem.findMany({
            where: {
                order: { businessId: biz.id, status: { in: ['DELIVERED', 'COMPLETED'] }, createdAt: { gte: start, lte: end } },
            },
            include: { variant: { include: { product: true } } },
        });

        const map = new Map<string, { name: string; units: number; revenue: bigint }>();
        for (const it of items) {
            const p = it.variant.product;
            const cur = map.get(p.id);
            if (cur) { cur.units += it.quantity; cur.revenue += it.subtotalMinor; }
            else map.set(p.id, { name: p.name, units: it.quantity, revenue: it.subtotalMinor });
        }

        const topProducts = Array.from(map.entries())
            .sort(([, a], [, b]) => Number(b.revenue - a.revenue))
            .slice(0, 20)
            .map(([id, d]) => ({ productId: id, name: d.name, unitsSold: d.units, revenueMinor: d.revenue.toString() }));

        const lowStock = await this.prisma.inventory.count({
            where: { quantity: { lt: 10 }, variant: { product: { businessId: biz.id } } },
        });

        return { topProducts, totalProductsSold: map.size, lowStockCount: lowStock, dateRange: { from: start, to: end } };
    }

    // ─── 5. Customer Analytics ─────────────────────────────────
    async getCustomers(userId: string, businessId: string | undefined, query: any) {
        const biz = await this.assertBusiness(userId, businessId);
        const { start, end } = this.parseRange(query);

        const [newCustomers, returning, segments, topCustomers] = await Promise.all([
            this.prisma.customer.count({ where: { businessId: biz.id, createdAt: { gte: start, lte: end } } }),
            this.prisma.customer.count({ where: { businessId: biz.id, frequencyCount: { gte: 2 } } }),
            this.prisma.customer.groupBy({
                by: ['rfmSegment'],
                where: { businessId: biz.id },
                _count: { _all: true },
            }),
            this.prisma.customer.findMany({
                where: { businessId: biz.id },
                orderBy: { monetaryTotalMinor: 'desc' },
                take: 10,
                select: { id: true, name: true, email: true, monetaryTotalMinor: true, frequencyCount: true, rfmSegment: true },
            }),
        ]);

        return {
            newCustomers,
            returningCustomers: returning,
            segments: segments.map((s) => ({ segment: s.rfmSegment ?? 'unknown', count: s._count._all })),
            topCustomers: topCustomers.map((c) => ({ ...c, monetaryTotalMinor: c.monetaryTotalMinor.toString() })),
            dateRange: { from: start, to: end },
        };
    }

    // ─── 6. Marketing Analytics ────────────────────────────────
    async getMarketing(userId: string, businessId: string | undefined, query: any) {
        const biz = await this.assertBusiness(userId, businessId);
        const { start, end } = this.parseRange(query);

        const [campaigns, metrics, coupons] = await Promise.all([
            this.prisma.campaign.findMany({
                where: { businessId: biz.id, createdAt: { gte: start, lte: end } },
                select: { id: true, name: true, status: true, budgetMinor: true, spentMinor: true },
            }),
            this.prisma.campaignMetric.aggregate({
                where: { campaign: { businessId: biz.id }, date: { gte: start, lte: end } },
                _sum: { impressions: true, clicks: true, conversions: true, revenueMinor: true, spendMinor: true },
            }),
            this.prisma.coupon.findMany({ where: { businessId: biz.id }, select: { usedCount: true, isActive: true } }),
        ]);

        const s = metrics._sum;
        const spend = Number(s.spendMinor ?? 0n);
        const revenue = Number(s.revenueMinor ?? 0n);
        return {
            campaigns: campaigns.map((c) => ({
                ...c, budgetMinor: c.budgetMinor.toString(), spentMinor: c.spentMinor.toString(),
            })),
            totals: {
                impressions: s.impressions ?? 0,
                clicks: s.clicks ?? 0,
                conversions: s.conversions ?? 0,
                revenueMinor: revenue.toString(),
                spendMinor: spend.toString(),
                roas: spend ? revenue / spend : 0,
            },
            coupons: {
                total: coupons.length,
                active: coupons.filter((c) => c.isActive).length,
                totalRedemptions: coupons.reduce((sum, c) => sum + c.usedCount, 0),
            },
            dateRange: { from: start, to: end },
        };
    }

    // ─── 7. Traffic & Engagement ───────────────────────────────
    async getTraffic(userId: string, businessId: string | undefined, query: any) {
        const biz = await this.assertBusiness(userId, businessId);
        const { start, end } = this.parseRange(query);

        const events = await this.prisma.analyticsEvent.findMany({
            where: { businessId: biz.id, occurredAt: { gte: start, lte: end } },
            select: { eventType: true, channel: true, sessionId: true, userId: true },
        });

        const byType = new Map<string, number>();
        const byChannel = new Map<string, number>();
        const sessions = new Set<string>();
        const users = new Set<string>();
        for (const e of events) {
            byType.set(e.eventType, (byType.get(e.eventType) ?? 0) + 1);
            if (e.channel) byChannel.set(e.channel, (byChannel.get(e.channel) ?? 0) + 1);
            if (e.sessionId) sessions.add(e.sessionId);
            if (e.userId) users.add(e.userId);
        }

        return {
            totalEvents: events.length,
            uniqueSessions: sessions.size,
            uniqueUsers: users.size,
            byType: Array.from(byType.entries()).map(([type, count]) => ({ type, count })),
            byChannel: Array.from(byChannel.entries()).map(([channel, count]) => ({ channel, count })),
            dateRange: { from: start, to: end },
        };
    }

    // ─── 8. Revenue Reports ────────────────────────────────────
    async getRevenue(userId: string, businessId: string | undefined, query: any) {
        const biz = await this.assertBusiness(userId, businessId);
        const { start, end, prevStart, prevEnd } = this.parseRange(query);
        const [cur, prev] = await Promise.all([
            this.financials(biz.id, start, end),
            this.financials(biz.id, prevStart, prevEnd),
        ]);
        return { current: cur, previous: prev, dateRange: { from: start, to: end } };
    }

    // ─── 9. Inventory Analytics ────────────────────────────────
    async getInventory(userId: string, businessId: string | undefined, query: any) {
        const biz = await this.assertBusiness(userId, businessId);
        const { start, end } = this.parseRange(query);

        const [inventory, movements] = await Promise.all([
            this.prisma.inventory.findMany({
                where: { variant: { product: { businessId: biz.id } } },
                include: { variant: { include: { product: { select: { name: true } } } } },
                take: 500,
            }),
            this.prisma.inventoryMovement.aggregate({
                where: { variant: { product: { businessId: biz.id } }, createdAt: { gte: start, lte: end } },
                _sum: { quantity: true },
            }),
        ]);

        const lowStock = inventory.filter((i) => i.quantity < 10).length;
        const outOfStock = inventory.filter((i) => i.quantity <= 0).length;
        const totalUnits = inventory.reduce((s, i) => s + i.quantity, 0);

        return {
            totalVariants: inventory.length,
            totalUnits,
            lowStockCount: lowStock,
            outOfStockCount: outOfStock,
            movementsTotal: movements._sum.quantity ?? 0,
            lowStockItems: inventory.filter((i) => i.quantity < 10).slice(0, 20).map((i) => ({
                productName: i.variant.product.name,
                variantId: i.variantId,
                quantity: i.quantity,
            })),
            dateRange: { from: start, to: end },
        };
    }

    // ─── 10. Sales Channel Performance ─────────────────────────
    async getChannels(userId: string, businessId: string | undefined, query: any) {
        const biz = await this.assertBusiness(userId, businessId);
        const { start, end } = this.parseRange(query);

        const events = await this.prisma.analyticsEvent.groupBy({
            by: ['channel'],
            where: { businessId: biz.id, occurredAt: { gte: start, lte: end }, eventType: 'purchase' },
            _count: { _all: true },
        });

        return {
            channels: events.map((e) => ({ channel: e.channel ?? 'unknown', purchases: e._count._all })),
            dateRange: { from: start, to: end },
        };
    }

    // ─── 11. Branch Performance ────────────────────────────────
    async getBranches(userId: string, businessId: string | undefined, query: any) {
        const biz = await this.assertBusiness(userId, businessId);
        const { start, end } = this.parseRange(query);

        const locations = await this.prisma.businessLocation.findMany({
            where: { businessId: biz.id },
            include: { location: true },
        });

        const results = [];
        for (const bl of locations) {
            const orders = await this.prisma.order.aggregate({
                where: { businessId: biz.id, createdAt: { gte: start, lte: end } },
                _sum: { totalMinor: true }, _count: { _all: true },
            });
            results.push({
                branchId: bl.id,
                name: bl.location.name,
                address: bl.location.address,
                orders: orders._count._all,
                revenueMinor: this.toStr(orders._sum.totalMinor),
            });
        }
        return { branches: results, dateRange: { from: start, to: end } };
    }

    // ─── 12. Saved Reports ─────────────────────────────────────
    async listSavedReports(userId: string, businessId?: string) {
        const biz = await this.assertBusiness(userId, businessId);
        return this.prisma.savedReport.findMany({
            where: { businessId: biz.id },
            orderBy: { createdAt: 'desc' },
        });
    }

    async createSavedReport(userId: string, dto: any) {
        const biz = await this.assertBusiness(userId, dto.businessId);
        if (!dto.name?.trim()) throw new BadRequestException('Name is required');
        if (!dto.reportType) throw new BadRequestException('Report type is required');
        return this.prisma.savedReport.create({
            data: {
                businessId: biz.id,
                name: dto.name.trim(),
                reportType: dto.reportType,
                filters: dto.filters ?? {},
                dateRange: dto.dateRange ?? null,
                isScheduled: dto.isScheduled ?? false,
                scheduleCron: dto.scheduleCron ?? null,
                createdBy: userId,
            },
        });
    }

    async deleteSavedReport(userId: string, id: string, businessId?: string) {
        const biz = await this.assertBusiness(userId, businessId);
        await this.prisma.savedReport.deleteMany({ where: { id, businessId: biz.id } });
        return { success: true };
    }

    // ─── 13. Export History ────────────────────────────────────
    async listExports(userId: string, businessId?: string) {
        const biz = await this.assertBusiness(userId, businessId);
        return this.prisma.exportHistory.findMany({
            where: { businessId: biz.id },
            orderBy: { createdAt: 'desc' },
            take: 50,
        });
    }

    async createExport(userId: string, dto: { businessId?: string; reportType: string; format: string; filters?: any; dateRange?: any; savedReportId?: string }) {
        const biz = await this.assertBusiness(userId, dto.businessId);
        const allowedFormats = ['pdf', 'csv', 'xlsx'];
        if (!allowedFormats.includes(dto.format)) throw new BadRequestException('Invalid format');
        return this.prisma.exportHistory.create({
            data: {
                businessId: biz.id,
                savedReportId: dto.savedReportId ?? null,
                reportType: dto.reportType,
                format: dto.format,
                filters: dto.filters ?? {},
                dateRange: dto.dateRange ?? null,
                status: 'pending',
                createdBy: userId,
            },
        });
    }

    // ─── 14. Track event (with dedup) ──────────────────────────
    async trackEvent(userId: string | null, dto: {
        businessId: string; eventType: string; entityType?: string; entityId?: string;
        channel?: string; sessionId?: string; referrer?: string; metadata?: any; dedupKey?: string;
    }) {
        const biz = await this.prisma.business.findUnique({ where: { id: dto.businessId } });
        if (!biz) throw new NotFoundException('Business not found');

        if (dto.dedupKey) {
            const existing = await this.prisma.analyticsEvent.findUnique({ where: { dedupKey: dto.dedupKey } });
            if (existing) return existing;
        }
        return this.prisma.analyticsEvent.create({
            data: {
                businessId: dto.businessId,
                eventType: dto.eventType,
                entityType: dto.entityType,
                entityId: dto.entityId,
                channel: dto.channel,
                userId,
                sessionId: dto.sessionId,
                referrer: dto.referrer,
                metadata: dto.metadata ?? {},
                dedupKey: dto.dedupKey,
            },
        });
    }
}
export { AnalyticsService as AdminAnalyticsService };
