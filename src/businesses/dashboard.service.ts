import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class BusinessDashboardService {
    constructor(private readonly prisma: PrismaService) { }

    private async assertOwner(userId: string, businessId?: string) {
        if (!businessId || !UUID_REGEX.test(businessId.trim())) {
            throw new NotFoundException('Business not found');
        }
        const biz = await this.prisma.business.findUnique({
            where: { id: businessId.trim() },
        });
        if (!biz || biz.ownerId !== userId) {
            throw new NotFoundException('Business not found');
        }
        return biz;
    }

    private periodRange(period: string, from?: string, to?: string) {
        const now = new Date();
        let start: Date, end: Date;
        if (from && to) {
            start = new Date(from);
            end = new Date(to);
        } else {
            end = new Date(now);
            switch (period) {
                case 'today':
                    start = new Date(now);
                    start.setHours(0, 0, 0, 0);
                    end.setHours(23, 59, 59, 999);
                    break;
                case 'month':
                    start = new Date(now.getFullYear(), now.getMonth(), 1);
                    break;
                case 'year':
                    start = new Date(now.getFullYear(), 0, 1);
                    break;
                case 'week':
                default:
                    start = new Date(now);
                    start.setDate(now.getDate() - 6);
                    start.setHours(0, 0, 0, 0);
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

    private dayLabel(d: Date): string {
        return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()];
    }

    // ─── 1. Overview ───
    async getOverview(userId: string, businessId: string, period = 'week') {
        await this.assertOwner(userId, businessId);
        const { start, end, prevStart, prevEnd } = this.periodRange(period);

        const [
            revCur, revPrev,
            ordCur, ordPrev,
            custCur, custPrev,
            productsCount,
            lowStockCount,
        ] = await Promise.all([
            this.prisma.order.aggregate({
                where: {
                    businessId,
                    status: { in: ['DELIVERED', 'COMPLETED'] },
                    createdAt: { gte: start, lte: end },
                },
                _sum: { totalMinor: true },
            }),
            this.prisma.order.aggregate({
                where: {
                    businessId,
                    status: { in: ['DELIVERED', 'COMPLETED'] },
                    createdAt: { gte: prevStart, lte: prevEnd },
                },
                _sum: { totalMinor: true },
            }),
            this.prisma.order.count({ where: { businessId, createdAt: { gte: start, lte: end } } }),
            this.prisma.order.count({ where: { businessId, createdAt: { gte: prevStart, lte: prevEnd } } }),
            this.prisma.order.findMany({
                where: { businessId, createdAt: { gte: start, lte: end } },
                select: { userId: true },
                distinct: ['userId'],
            }),
            this.prisma.order.findMany({
                where: { businessId, createdAt: { gte: prevStart, lte: prevEnd } },
                select: { userId: true },
                distinct: ['userId'],
            }),
            this.prisma.product.count({ where: { businessId, status: 'ACTIVE' } }),
            this.prisma.inventory.count({
                where: { quantity: { lt: 10 }, variant: { product: { businessId } } },
            }),
        ]);

        const rC = Number(revCur._sum.totalMinor ?? 0);
        const rP = Number(revPrev._sum.totalMinor ?? 0);
        const cC = custCur.length;
        const cP = custPrev.length;

        return {
            period,
            revenue: {
                valueMinor: rC.toString(),
                growth: this.growth(rC, rP),
                comparison: 'vs previous period',
            },
            orders: {
                value: ordCur,
                growth: this.growth(ordCur, ordPrev),
                comparison: 'vs previous period',
            },
            customers: {
                value: cC,
                growth: this.growth(cC, cP),
                comparison: 'vs previous period',
            },
            activeProducts: {
                value: productsCount,
                subtitle: lowStockCount > 0 ? `${lowStockCount} low-stock` : null,
            },
        };
    }

    // ─── 2. Sales chart ───
    async getSales(
        userId: string,
        businessId: string,
        period = 'week',
        from?: string,
        to?: string,
    ) {
        await this.assertOwner(userId, businessId);
        const { start, end } = this.periodRange(period, from, to);

        const orders = await this.prisma.order.findMany({
            where: {
                businessId,
                status: { in: ['DELIVERED', 'COMPLETED'] },
                createdAt: { gte: start, lte: end },
            },
            select: { totalMinor: true, createdAt: true },
            orderBy: { createdAt: 'asc' },
        });

        const buckets = new Map<string, number>();
        for (const o of orders) {
            const key = o.createdAt.toISOString().slice(0, 10);
            buckets.set(key, (buckets.get(key) ?? 0) + Number(o.totalMinor));
        }

        const points: { date: string; label: string; valueMinor: string }[] = [];
        const d = new Date(start);
        while (d <= end) {
            const key = d.toISOString().slice(0, 10);
            points.push({
                date: key,
                label: this.dayLabel(d),
                valueMinor: (buckets.get(key) ?? 0).toString(),
            });
            d.setDate(d.getDate() + 1);
        }

        const total = points.reduce((s, p) => s + Number(p.valueMinor), 0);
        return { totalMinor: total.toString(), period, points };
    }

    // ─── 3. Order stats by status ───
    async getOrderStats(userId: string, businessId: string) {
        await this.assertOwner(userId, businessId);
        const [n, p, c, sh, d, ca, re, rej] = await Promise.all([
            this.prisma.order.count({ where: { businessId, status: 'PENDING' } }),
            this.prisma.order.count({ where: { businessId, status: 'PROCESSING' } }),
            this.prisma.order.count({ where: { businessId, status: 'CONFIRMED' } }),
            this.prisma.order.count({
                where: { businessId, status: { in: ['SHIPPED', 'DISPATCHED', 'READY', 'IN_DELIVERY'] } },
            }),
            this.prisma.order.count({
                where: { businessId, status: { in: ['DELIVERED', 'COMPLETED'] } },
            }),
            this.prisma.order.count({ where: { businessId, status: 'CANCELLED' } }),
            this.prisma.order.count({ where: { businessId, status: 'REFUNDED' } }),
            this.prisma.order.count({ where: { businessId, status: 'REJECTED' } }),
        ]);
        return {
            newOrders: n,
            processing: p + c,
            readyToShip: sh,
            cancelled: ca + re + rej,
            completed: d,
        };
    }

    // ─── 4. Recent orders ───
    async getRecentOrders(userId: string, businessId: string, limit = 5) {
        await this.assertOwner(userId, businessId);
        const orders = await this.prisma.order.findMany({
            where: { businessId },
            orderBy: { createdAt: 'desc' },
            take: limit,
            include: {
                user: { include: { profile: true } },
                items: { include: { variant: { include: { product: true } } } },
            },
        });
        return orders.map((o) => ({
            id: o.id,
            orderNumber: o.orderNumber,
            customerName: o.user?.profile?.fullName ?? o.user?.email ?? 'Customer',
            itemsSummary: o.items
                .map((i) => `${i.quantity}× ${i.variant?.product?.name ?? 'Product'}`)
                .join(', '),
            totalMinor: o.totalMinor.toString(),
            currencyCode: o.currencyCode,
            status: o.status,
            createdAt: o.createdAt,
        }));
    }

    // ─── 5. Top products ───
    async getTopProducts(userId: string, businessId: string, limit = 3) {
        await this.assertOwner(userId, businessId);
        const items = await this.prisma.orderItem.findMany({
            where: { order: { businessId, status: { in: ['DELIVERED', 'COMPLETED'] } } },
            include: { variant: { include: { product: true } } },
        });
        const byProduct = new Map<string, { name: string; units: number; revenue: bigint }>();
        for (const it of items) {
            const p = it.variant?.product;
            if (!p) continue;
            const prev = byProduct.get(p.id);
            const sub = BigInt(it.subtotalMinor ?? 0);
            if (prev) {
                prev.units += it.quantity;
                prev.revenue += sub;
            } else {
                byProduct.set(p.id, { name: p.name, units: it.quantity, revenue: sub });
            }
        }
        return Array.from(byProduct.entries())
            .sort((a, b) => Number(b[1].revenue - a[1].revenue))
            .slice(0, limit)
            .map(([id, d]) => ({
                productId: id,
                name: d.name,
                unitsSold: d.units,
                revenueMinor: d.revenue.toString(),
            }));
    }

    // ─── 6. Insights ───
    async getInsights(userId: string, businessId: string) {
        await this.assertOwner(userId, businessId);
        const insights: any[] = [];

        const lowStock = await this.prisma.inventory.count({
            where: { quantity: { lt: 10 }, variant: { product: { businessId } } },
        });
        if (lowStock > 0) {
            insights.push({
                type: 'LOW_STOCK',
                title: 'Low Stock Alert',
                message: `${lowStock} products are running low on stock.`,
                actionLabel: 'Manage Inventory',
                actionRoute: '/businesses/me/products',
            });
        }

        const since7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
        const newReviews = await this.prisma.businessReview.count({
            where: { businessId, createdAt: { gte: since7d } },
        });
        if (newReviews > 0) {
            insights.push({
                type: 'NEW_REVIEW',
                title: 'New Customer Review',
                message: `You have ${newReviews} new review${newReviews > 1 ? 's' : ''}.`,
                actionLabel: 'View Reviews',
                actionRoute: '/businesses/me/reviews',
            });
        }

        const { start, end, prevStart, prevEnd } = this.periodRange('week');
        const [cur, pre] = await Promise.all([
            this.prisma.order.aggregate({
                where: {
                    businessId,
                    status: { in: ['DELIVERED', 'COMPLETED'] },
                    createdAt: { gte: start, lte: end },
                },
                _sum: { totalMinor: true },
            }),
            this.prisma.order.aggregate({
                where: {
                    businessId,
                    status: { in: ['DELIVERED', 'COMPLETED'] },
                    createdAt: { gte: prevStart, lte: prevEnd },
                },
                _sum: { totalMinor: true },
            }),
        ]);
        const c = Number(cur._sum.totalMinor ?? 0);
        const p = Number(pre._sum.totalMinor ?? 0);
        const g = this.growth(c, p);
        if (g !== null && g > 0) {
            insights.push({
                type: 'SALES_GROWTH',
                title: 'Sales Growth',
                message: `Your sales increased ${g.toFixed(1)}% vs last week.`,
                actionLabel: 'View Analytics',
                actionRoute: '/businesses/me/analytics',
            });
        }

        return insights;
    }

    // ─── 7. Activities ───
    async getActivities(userId: string, businessId: string, limit = 10) {
        await this.assertOwner(userId, businessId);
        const [orders, reviews, products] = await Promise.all([
            this.prisma.order.findMany({
                where: { businessId },
                orderBy: { createdAt: 'desc' },
                take: limit,
                include: { user: { include: { profile: true } } },
            }),
            this.prisma.businessReview.findMany({
                where: { businessId },
                orderBy: { createdAt: 'desc' },
                take: limit,
            }),
            this.prisma.product.findMany({
                where: { businessId },
                orderBy: { createdAt: 'desc' },
                take: limit,
            }),
        ]);

        const activities: any[] = [];
        for (const o of orders) {
            activities.push({
                type: 'ORDER',
                title: `New order #${o.orderNumber}`,
                subtitle: o.user?.profile?.fullName ?? 'Customer',
                timestamp: o.createdAt,
                route: `/marketplace/orders/${o.id}`,
            });
        }
        for (const r of reviews) {
            activities.push({
                type: 'REVIEW',
                title: `New ${r.rating}★ review`,
                subtitle: r.comment ?? '',
                timestamp: r.createdAt,
                route: '/businesses/me/reviews',
            });
        }
        for (const p of products) {
            activities.push({
                type: 'PRODUCT',
                title: `Product added: ${p.name}`,
                subtitle: '',
                timestamp: p.createdAt,
                route: `/marketplace/products/${p.id}`,
            });
        }
        return activities
            .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
            .slice(0, limit);
    }

    // ─── 8. Notifications ───
    async getNotifications(userId: string, limit = 5) {
        return this.prisma.notification.findMany({
            where: { userId, readAt: null },
            orderBy: { createdAt: 'desc' },
            take: limit,
        });
    }
}
