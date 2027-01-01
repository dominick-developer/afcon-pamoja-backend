import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { AuditService } from '../audit/audit.service';

function normalizePagination(pageValue: number | undefined, limitValue: number | undefined, defaultLimit: number, maxLimit: number) {
  const page = Number.isFinite(pageValue) ? Math.max(1, Math.floor(pageValue!)) : 1;
  const limit = Number.isFinite(limitValue)
    ? Math.min(maxLimit, Math.max(1, Math.floor(limitValue!)))
    : defaultLimit;
  return { page, limit };
}

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  // ============================================================
  // DASHBOARD (Section 32 overview)
  // Per Section G: DO NOT mix currencies without explicit conversion.
  // We return per-currency totals, not a single grand total.
  // ============================================================
  async getDashboard(countryIds?: string[]) {
    // `undefined` means global administrator; an empty array means no access.
    const scoped = countryIds !== undefined;
    const businessScope: any = scoped ? { countryId: { in: countryIds } } : {};
    const userScope: any = scoped ? { profile: { countryId: { in: countryIds } } } : {};
    const productScope: any = scoped ? { business: businessScope } : {};
    const [
      usersTotal,
      usersActive,
      businessesTotal,
      businessesPending,
      businessesVerified,
      productsPublished,
      ordersTotal,
      bookingsTotal,
      subscriptionsActive,
      moderationPending,
    ] = await Promise.all([
      this.prisma.user.count({ where: { deletedAt: null, ...userScope } }),
      this.prisma.user.count({ where: { status: 'ACTIVE', deletedAt: null, ...userScope } }),
      this.prisma.business.count({ where: businessScope }),
      this.prisma.business.count({ where: { status: 'PENDING', ...businessScope } }),
      this.prisma.business.count({ where: { status: 'VERIFIED', ...businessScope } }),
      this.prisma.product.count({ where: { status: 'ACTIVE', ...productScope } }),
      this.prisma.order.count({ where: scoped ? { business: businessScope } : {} }),
      this.prisma.booking.count({ where: scoped ? { business: businessScope } : {} }),
      this.prisma.businessSubscription.count({ where: { status: 'ACTIVE', ...(scoped ? { business: businessScope } : {}) } }),
      scoped ? Promise.resolve(0) : this.prisma.report.count({ where: { status: 'PENDING' } }),
    ]);

    // Revenue by currency (per Section G, never mix currencies)
    const revenueByCurrency = await this.prisma.paymentTransaction.groupBy({
      by: ['currencyCode'],
      where: { status: 'PAID', ...(scoped ? { business: businessScope } : {}) },
      _sum: { amountMinor: true },
      _count: true,
    });

    // Country comparison
    const countryStats = await this.prisma.country.findMany({
      where: { isActive: true, ...(scoped ? { id: { in: countryIds } } : {}) },
      select: { id: true, isoCode: true, name: true, currencyCode: true },
    });
    const usersByCountry = await this.prisma.userProfile.groupBy({
      by: ['countryId'],
      where: scoped ? { countryId: { in: countryIds } } : {},
      _count: true,
    });

    return {
      users: { total: usersTotal, active: usersActive },
      businesses: { total: businessesTotal, pending: businessesPending, verified: businessesVerified },
      products: { published: productsPublished },
      orders: { total: ordersTotal },
      bookings: { total: bookingsTotal },
      subscriptions: { active: subscriptionsActive },
      moderation: { pending: moderationPending },
      revenueByCurrency: revenueByCurrency.map((r) => ({
        currency: r.currencyCode,
        totalMinor: String(r._sum?.amountMinor ?? 0n),
        transactionCount: r._count,
      })),
      countries: countryStats.map((c) => ({
        ...c,
        userCount: usersByCountry.find((u) => u.countryId === c.id)?._count ?? 0,
      })),
    };
  }

  // ============================================================
  // USER MANAGEMENT
  // ============================================================
  async listUsers(params: { page?: number; limit?: number; search?: string; status?: string; countryIds?: string[] }) {
    const { page, limit } = normalizePagination(params.page, params.limit, 20, 100);
    const where: any = { deletedAt: null };
    if (params.countryIds !== undefined) where.profile = { countryId: { in: params.countryIds } };
    if (params.status) where.status = params.status;
    if (params.search) {
      where.OR = [
        { email: { contains: params.search, mode: 'insensitive' } },
        { phone: { contains: params.search } },
      ];
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where, skip: (page - 1) * limit, take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          profile: { select: { fullName: true, country: { select: { isoCode: true } } } },
          userRoles: { include: { role: { select: { name: true } } } },
        },
      }),
      this.prisma.user.count({ where }),
    ]);
    return {
      items: items.map((u) => ({
        id: u.id,
        email: u.email,
        phone: u.phone,
        status: u.status,
        fullName: u.profile?.fullName,
        country: u.profile?.country?.isoCode,
        roles: u.userRoles.map((ur) => ur.role.name),
        createdAt: u.createdAt,
      })),
      meta: { page, limit, total },
    };
  }

  async updateUserStatus(actorId: string, userId: string, status: string, reason?: string, ip?: string, countryIds?: string[]) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, include: { profile: true } });
    if (!user) throw new NotFoundException('User not found');
    if (countryIds !== undefined && (!user.profile?.countryId || !countryIds.includes(user.profile.countryId))) {
      throw new ForbiddenException('User belongs to a country outside your assigned scope');
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { status: status as any },
    });

    await this.audit.log({
      actorId,
      action: 'user.status_change',
      resourceType: 'user',
      resourceId: userId,
      metadata: { from: user.status, to: status, reason },
      ipAddress: ip,
    });

    return { id: updated.id, status: updated.status };
  }

  // ============================================================
  // BUSINESS VERIFICATION (Section 21 Rule 4)
  // ============================================================
  async listBusinesses(params: { status?: string; page?: number; limit?: number; countryIds?: string[] }) {
    const page = params.page ?? 1;
    const limit = Math.min(params.limit ?? 20, 100);
    const where: any = {};
    if (params.countryIds !== undefined) where.countryId = { in: params.countryIds };
    if (params.status) where.status = params.status;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.business.findMany({
        where, skip: (page - 1) * limit, take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          profile: true,
          country: { select: { isoCode: true, name: true } },
          verifications: { orderBy: { submittedAt: 'desc' }, take: 1 },
        },
      }),
      this.prisma.business.count({ where }),
    ]);
    return { items, meta: { page, limit, total } };
  }

  async verifyBusiness(actorId: string, businessId: string, status: 'VERIFIED' | 'REJECTED', notes?: string, countryIds?: string[]) {
    const business = await this.prisma.business.findUnique({ where: { id: businessId } });
    if (!business) throw new NotFoundException('Business not found');
    if (countryIds !== undefined && !countryIds.includes(business.countryId)) {
      throw new ForbiddenException('Business belongs to a country outside your assigned scope');
    }

    const updated = await this.prisma.business.update({
      where: { id: businessId },
      data: { status },
    });

    await this.audit.log({
      actorId,
      action: `business.${status.toLowerCase()}`,
      resourceType: 'business',
      resourceId: businessId,
      metadata: { previous: business.status, notes },
    });

    return { id: updated.id, status: updated.status };
  }

  // ============================================================
  // AUDIT LOGS
  // ============================================================
  async listAuditLogs(params: { page?: number; limit?: number; actorId?: string; action?: string }) {
    const { page, limit } = normalizePagination(params.page, params.limit, 50, 200);
    const where: any = {};
    if (params.actorId) where.actorId = params.actorId;
    if (params.action) where.action = params.action;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        where, skip: (page - 1) * limit, take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return { items, meta: { page, limit, total } };
  }

  // ============================================================
  // SYSTEM SETTINGS
  // ============================================================
  async listSettings() {
    return this.prisma.systemSetting.findMany({ orderBy: { settingKey: 'asc' } });
  }

  async updateSetting(actorId: string, key: string, value: any) {
    const existing = await this.prisma.systemSetting.findUnique({ where: { settingKey: key } });
    const updated = await this.prisma.systemSetting.upsert({
      where: { settingKey: key },
      update: { settingValue: value },
      create: { settingKey: key, settingValue: value },
    });

    await this.audit.log({
      actorId,
      action: 'setting.update',
      resourceType: 'system_setting',
      resourceId: key,
      metadata: { previous: existing?.settingValue, new: value },
    });

    return updated;
  }

  // ============================================================
  // REPORTS (Community reports)
  // ============================================================
  async listReports(params: { status?: string }) {
    const where: any = {};
    if (params.status) where.status = params.status;
    return this.prisma.report.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { actions: { orderBy: { createdAt: 'desc' }, take: 1 } },
    });
  }
}
