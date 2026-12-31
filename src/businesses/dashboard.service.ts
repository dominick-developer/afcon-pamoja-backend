import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class BusinessDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  private async safe<T>(label: string, fallback: T, fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (err) {
      console.error(`[BusinessDashboardService.${label}]`, err);
      return fallback;
    }
  }

  private async resolveOwnedBusiness(userId: string, businessId?: string) {
    return this.safe('resolveOwnedBusiness', null, async () => {
      const trimmed = businessId?.trim();
      if (trimmed && UUID_REGEX.test(trimmed)) {
        const biz = await this.prisma.business.findUnique({
          where: { id: trimmed },
          select: { id: true, ownerId: true, name: true },
        });
        if (biz && biz.ownerId === userId) return biz;
        return null;
      }
      return this.prisma.business.findFirst({
        where: { ownerId: userId },
        select: { id: true, ownerId: true, name: true },
        orderBy: { createdAt: 'asc' },
      });
    });
  }

  private periodRange(period: string, from?: string, to?: string) {
    const now = new Date();
    let start: Date;
    let end: Date;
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
    if (prev === 0) return cur > 0 ? 100 : 0;
    return Number((((cur - prev) / prev) * 100).toFixed(1));
  }

  private dayLabel(d: Date): string {
    return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()];
  }

  private emptyOverview(period = 'week') {
    return {
      period,
      revenue: { valueMinor: '0', growth: 0, comparison: 'vs previous period', subtitle: null },
      orders: { value: '0', growth: 0, comparison: 'vs previous period', subtitle: null },
      customers: { value: '0', growth: 0, comparison: 'vs previous period', subtitle: null },
      activeProducts: { value: '0', growth: 0, comparison: 'active listings', subtitle: '0 low stock' },
    };
  }

  async getOverview(userId: string, businessId?: string, period = 'week') {
    const biz = await this.resolveOwnedBusiness(userId, businessId);
    if (!biz) return this.emptyOverview(period);

    const { start, end, prevStart, prevEnd } = this.periodRange(period);
    const id = biz.id;

    const [revCur, revPrev, ordCur, ordPrev, custCur, custPrev, productsCount] =
      await Promise.all([
        this.safe('revCur', 0, async () => {
          const r = await this.prisma.order.aggregate({
            where: { businessId: id, createdAt: { gte: start, lte: end } },
            _sum: { totalMinor: true },
          });
          return Number(r._sum?.totalMinor ?? 0);
        }),
        this.safe('revPrev', 0, async () => {
          const r = await this.prisma.order.aggregate({
            where: { businessId: id, createdAt: { gte: prevStart, lte: prevEnd } },
            _sum: { totalMinor: true },
          });
          return Number(r._sum?.totalMinor ?? 0);
        }),
        this.safe('ordCur', 0, () =>
          this.prisma.order.count({
            where: { businessId: id, createdAt: { gte: start, lte: end } },
          }),
        ),
        this.safe('ordPrev', 0, () =>
          this.prisma.order.count({
            where: { businessId: id, createdAt: { gte: prevStart, lte: prevEnd } },
          }),
        ),
        this.safe('custCur', 0, async () => {
          const rows = await this.prisma.order.findMany({
            where: { businessId: id, createdAt: { gte: start, lte: end } },
            select: { userId: true },
            distinct: ['userId'],
          });
          return rows.length;
        }),
        this.safe('custPrev', 0, async () => {
          const rows = await this.prisma.order.findMany({
            where: { businessId: id, createdAt: { gte: prevStart, lte: prevEnd } },
            select: { userId: true },
            distinct: ['userId'],
          });
          return rows.length;
        }),
        this.safe('productsCount', 0, () =>
          this.prisma.product.count({ where: { businessId: id } }),
        ),
      ]);

    return {
      period,
      revenue: {
        valueMinor: String(revCur),
        growth: this.growth(revCur, revPrev),
        comparison: 'vs previous period',
        subtitle: null,
      },
      orders: {
        value: String(ordCur),
        growth: this.growth(ordCur, ordPrev),
        comparison: 'vs previous period',
        subtitle: null,
      },
      customers: {
        value: String(custCur),
        growth: this.growth(custCur, custPrev),
        comparison: 'vs previous period',
        subtitle: null,
      },
      activeProducts: {
        value: String(productsCount),
        growth: 0,
        comparison: 'active listings',
        subtitle: '0 low stock',
      },
    };
  }

  async getSales(
    userId: string,
    businessId?: string,
    period = 'week',
    from?: string,
    to?: string,
  ) {
    const biz = await this.resolveOwnedBusiness(userId, businessId);
    const { start, end } = this.periodRange(period, from, to);

    const orders = biz
      ? await this.safe('getSales', [] as Array<{ createdAt: Date; totalMinor: bigint | number }>, () =>
          this.prisma.order.findMany({
            where: { businessId: biz.id, createdAt: { gte: start, lte: end } },
            select: { createdAt: true, totalMinor: true },
          }),
        )
      : [];

    const buckets = new Map<string, { label: string; sum: number }>();
    const cursor = new Date(start);
    cursor.setHours(0, 0, 0, 0);
    const endDay = new Date(end);
    endDay.setHours(0, 0, 0, 0);

    while (cursor <= endDay && buckets.size < 31) {
      const key = cursor.toISOString().slice(0, 10);
      buckets.set(key, { label: this.dayLabel(cursor), sum: 0 });
      cursor.setDate(cursor.getDate() + 1);
    }

    let total = 0;
    for (const o of orders) {
      const amount = Number(o.totalMinor ?? 0);
      total += amount;
      const key = new Date(o.createdAt).toISOString().slice(0, 10);
      const b = buckets.get(key);
      if (b) b.sum += amount;
    }

    return {
      totalMinor: String(total),
      period,
      points: Array.from(buckets.entries()).map(([date, v]) => ({
        date,
        label: v.label,
        valueMinor: String(v.sum),
      })),
    };
  }

  async getOrderStats(userId: string, businessId?: string) {
    const biz = await this.resolveOwnedBusiness(userId, businessId);
    if (!biz) {
      return {
        newOrders: 0,
        processing: 0,
        readyToShip: 0,
        cancelled: 0,
        completed: 0,
      };
    }

    const rows = await this.safe(
      'getOrderStats',
      [] as Array<{ status: string }>,
      () =>
        this.prisma.order.findMany({
          where: { businessId: biz.id },
          select: { status: true },
        }),
    );

    let newOrders = 0;
    let processing = 0;
    let readyToShip = 0;
    let cancelled = 0;
    let completed = 0;

    for (const r of rows) {
      const s = String(r.status ?? '').toUpperCase();
      if (s === 'PENDING' || s === 'NEW') newOrders++;
      else if (s === 'CONFIRMED' || s === 'PROCESSING') processing++;
      else if (s === 'READY' || s === 'SHIPPED' || s === 'DISPATCHED' || s === 'IN_DELIVERY') readyToShip++;
      else if (s === 'CANCELLED' || s === 'REJECTED' || s === 'REFUNDED') cancelled++;
      else if (s === 'DELIVERED' || s === 'COMPLETED') completed++;
    }

    return { newOrders, processing, readyToShip, cancelled, completed };
  }

  async getRecentOrders(userId: string, businessId?: string, limit = 5) {
    const biz = await this.resolveOwnedBusiness(userId, businessId);
    if (!biz) return [];

    const take = Math.max(1, Math.min(Number(limit) || 5, 50));
    return this.safe('getRecentOrders', [] as any[], async () => {
      const orders = await this.prisma.order.findMany({
        where: { businessId: biz.id },
        orderBy: { createdAt: 'desc' },
        take,
        select: {
          id: true,
          totalMinor: true,
          currencyCode: true,
          status: true,
          createdAt: true,
        },
      });
      return orders.map((o) => ({
        id: o.id,
        orderNumber: `#${o.id.slice(0, 8).toUpperCase()}`,
        customerName: 'Customer',
        itemsSummary: 'Order',
        totalMinor: String(o.totalMinor ?? 0),
        currencyCode: o.currencyCode ?? 'TZS',
        status: String(o.status ?? 'PENDING'),
        createdAt: o.createdAt.toISOString(),
      }));
    });
  }

  async getTopProducts(userId: string, businessId?: string, limit = 3) {
    const biz = await this.resolveOwnedBusiness(userId, businessId);
    if (!biz) return [];

    const take = Math.max(1, Math.min(Number(limit) || 3, 20));
    return this.safe('getTopProducts', [] as any[], async () => {
      const products = await this.prisma.product.findMany({
        where: { businessId: biz.id },
        take,
        select: { id: true, name: true },
      });
      return products.map((p) => ({
        productId: p.id,
        name: p.name ?? '',
        unitsSold: 0,
        revenueMinor: '0',
      }));
    });
  }

  async getInsights(userId: string, businessId?: string) {
    const biz = await this.resolveOwnedBusiness(userId, businessId);
    if (!biz) return [];
    return [];
  }

  async getActivities(userId: string, businessId?: string, limit = 10) {
    const biz = await this.resolveOwnedBusiness(userId, businessId);
    if (!biz) return [];

    const take = Math.max(1, Math.min(Number(limit) || 10, 50));
    return this.safe('getActivities', [] as any[], async () => {
      const orders = await this.prisma.order.findMany({
        where: { businessId: biz.id },
        orderBy: { createdAt: 'desc' },
        take,
        select: { id: true, status: true, createdAt: true },
      });
      return orders.map((o) => ({
        type: 'ORDER',
        title: `Order #${o.id.slice(0, 8).toUpperCase()}`,
        subtitle: `Status: ${o.status}`,
        timestamp: o.createdAt.toISOString(),
        route: null,
      }));
    });
  }
  async getNotifications(userId: string, limit = 5) {
    const take = Math.max(1, Math.min(Number(limit) || 5, 50));
    return this.safe('getNotifications', [] as any[], () =>
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take,
      }),
    );
  }
}
