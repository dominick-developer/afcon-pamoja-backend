import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { BusinessesService } from '../businesses/businesses.service';

@Injectable()
export class CustomersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly businesses: BusinessesService,
  ) {}

  // ─── Helpers ───────────────────────────────────────────────
  private async assertBusiness(userId: string, businessId?: string) {
    if (businessId) {
      const biz = await this.prisma.business.findUnique({ where: { id: businessId } });
      if (!biz || biz.ownerId !== userId) throw new NotFoundException('Business not found');
      return biz;
    }
    return this.businesses.getPrimaryForOwner(userId);
  }

  private async assertCustomer(businessId: string, customerId: string) {
    const c = await this.prisma.customer.findFirst({
      where: { id: customerId, businessId },
    });
    if (!c) throw new NotFoundException('Customer not found');
    return c;
  }

  private serialize(c: any) {
    return {
      ...c,
      monetaryTotalMinor: c.monetaryTotalMinor?.toString?.() ?? '0',
    };
  }

  // ─── 1. Overview Dashboard ─────────────────────────────────
  async getOverview(userId: string, businessId?: string) {
    const biz = await this.assertBusiness(userId, businessId);
    const [total, active, vip, inactive, newThisMonth, returning, totalSpent, avgOrder] =
      await Promise.all([
        this.prisma.customer.count({ where: { businessId: biz.id } }),
        this.prisma.customer.count({ where: { businessId: biz.id, status: 'active' } }),
        this.prisma.customer.count({ where: { businessId: biz.id, status: 'vip' } }),
        this.prisma.customer.count({ where: { businessId: biz.id, status: 'inactive' } }),
        this.prisma.customer.count({
          where: {
            businessId: biz.id,
            createdAt: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) },
          },
        }),
        this.prisma.customer.count({
          where: { businessId: biz.id, frequencyCount: { gte: 2 } },
        }),
        this.prisma.customer.aggregate({
          where: { businessId: biz.id },
          _sum: { monetaryTotalMinor: true },
        }),
        this.prisma.customer.aggregate({
          where: { businessId: biz.id, frequencyCount: { gt: 0 } },
          _avg: { monetaryTotalMinor: true },
        }),
      ]);

    return {
      totalCustomers: total,
      activeCustomers: active,
      vipCustomers: vip,
      inactiveCustomers: inactive,
      newThisMonth,
      returningCustomers: returning,
      totalSpentMinor: (totalSpent._sum.monetaryTotalMinor ?? 0n).toString(),
      averageOrderValueMinor: (avgOrder._avg.monetaryTotalMinor ?? 0n).toString(),
    };
  }

  // ─── 2. List Customers (with filters) ──────────────────────
  async list(
    userId: string,
    businessId: string | undefined,
    query: {
      status?: string;
      segment?: string;
      groupId?: string;
      tagId?: string;
      search?: string;
      page?: string;
      limit?: string;
    },
  ) {
    const biz = await this.assertBusiness(userId, businessId);
    const page = Math.max(1, parseInt(query.page ?? '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(query.limit ?? '20', 10) || 20));

    const where: any = { businessId: biz.id };
    if (query.status) where.status = query.status;
    if (query.segment) where.rfmSegment = query.segment;
    if (query.groupId) where.groupLinks = { some: { groupId: query.groupId } };
    if (query.tagId) where.tagLinks = { some: { tagId: query.tagId } };
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
        { phone: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.customer.findMany({
        where,
        orderBy: { lastOrderAt: { sort: 'desc', nulls: 'last' } },
        skip: (page - 1) * limit,
        take: limit,
        include: {
          groupLinks: { include: { group: true } },
          tagLinks: { include: { tag: true } },
        },
      }),
      this.prisma.customer.count({ where }),
    ]);

    return {
      items: items.map((c) => this.serialize(c)),
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
    };
  }

  // ─── 3. Get one customer ───────────────────────────────────
  async getOne(userId: string, customerId: string, businessId?: string) {
    const biz = await this.assertBusiness(userId, businessId);
    const c = await this.prisma.customer.findFirst({
      where: { id: customerId, businessId: biz.id },
      include: {
        groupLinks: { include: { group: true } },
        tagLinks: { include: { tag: true } },
        customerNotes: { orderBy: { createdAt: 'desc' } },
        communications: { orderBy: { createdAt: 'desc' }, take: 20 },
        country: true,
        city: true,
      },
    });
    if (!c) throw new NotFoundException('Customer not found');
    return this.serialize(c);
  }

  // ─── 4. Create customer ────────────────────────────────────
  async create(
    userId: string,
    dto: {
      businessId?: string;
      name: string;
      email?: string;
      phone?: string;
      whatsapp?: string;
      countryId?: string;
      cityId?: string;
      address?: string;
      notes?: string;
      status?: string;
      source?: string;
      marketingConsent?: boolean;
      preferredLanguage?: string;
      preferredChannel?: string;
    },
  ) {
    const biz = await this.assertBusiness(userId, dto.businessId);
    if (!dto.name?.trim()) throw new BadRequestException('Name is required');

    return this.prisma.customer.create({
      data: {
        businessId: biz.id,
        name: dto.name.trim(),
        email: dto.email,
        phone: dto.phone,
        whatsapp: dto.whatsapp,
        countryId: dto.countryId,
        cityId: dto.cityId,
        address: dto.address,
        notes: dto.notes,
        status: dto.status ?? 'active',
        source: dto.source ?? 'manual',
        marketingConsent: dto.marketingConsent ?? false,
        preferredLanguage: dto.preferredLanguage,
        preferredChannel: dto.preferredChannel,
      },
    });
  }

  // ─── 5. Update customer ────────────────────────────────────
  async update(
    userId: string,
    customerId: string,
    dto: Record<string, any>,
    businessId?: string,
  ) {
    const biz = await this.assertBusiness(userId, businessId);
    await this.assertCustomer(biz.id, customerId);

    const allowed = [
      'name', 'email', 'phone', 'whatsapp', 'countryId', 'cityId',
      'address', 'notes', 'status', 'marketingConsent',
      'preferredLanguage', 'preferredChannel',
    ];
    const data: any = {};
    for (const k of allowed) if (dto[k] !== undefined) data[k] = dto[k];

    return this.prisma.customer.update({ where: { id: customerId }, data });
  }

  // ─── 6. Delete customer ────────────────────────────────────
  async remove(userId: string, customerId: string, businessId?: string) {
    const biz = await this.assertBusiness(userId, businessId);
    await this.assertCustomer(biz.id, customerId);
    await this.prisma.customer.delete({ where: { id: customerId } });
    return { success: true };
  }

  // ─── 7. RFM recalculation ──────────────────────────────────
  async recalculateRFM(userId: string, businessId?: string) {
    const biz = await this.assertBusiness(userId, businessId);
    const customers = await this.prisma.customer.findMany({
      where: { businessId: biz.id },
    });

    const now = Date.now();
    let updated = 0;

    for (const c of customers) {
      const recencyDays = c.lastOrderAt
        ? Math.floor((now - c.lastOrderAt.getTime()) / (1000 * 60 * 60 * 24))
        : null;

      let segment = 'new';
      if (c.frequencyCount > 0 && recencyDays !== null) {
        if (recencyDays <= 30 && c.frequencyCount >= 3) segment = 'champion';
        else if (recencyDays <= 60 && c.frequencyCount >= 2) segment = 'loyal';
        else if (recencyDays <= 30) segment = 'recent';
        else if (recencyDays <= 90) segment = 'at_risk';
        else if (recencyDays <= 180) segment = 'dormant';
        else segment = 'lost';
      }

      await this.prisma.customer.update({
        where: { id: c.id },
        data: { recencyDays, rfmSegment: segment },
      });
      updated++;
    }

    return { updated };
  }

  // ─── 8. Segments list ──────────────────────────────────────
  async listSegments(userId: string, businessId?: string) {
    const biz = await this.assertBusiness(userId, businessId);
    const rows = await this.prisma.customer.groupBy({
      by: ['rfmSegment'],
      where: { businessId: biz.id },
      _count: { _all: true },
    });
    return rows.map((r) => ({
      segment: r.rfmSegment ?? 'unknown',
      count: r._count._all,
    }));
  }

  // ─── 9. Groups CRUD ────────────────────────────────────────
  listGroups(userId: string, businessId?: string) {
    return this.assertBusiness(userId, businessId).then((biz) =>
      this.prisma.customerGroup.findMany({
        where: { businessId: biz.id },
        include: { _count: { select: { links: true } } },
        orderBy: { name: 'asc' },
      }),
    );
  }

  async createGroup(userId: string, dto: { businessId?: string; name: string; description?: string; color?: string }) {
    const biz = await this.assertBusiness(userId, dto.businessId);
    if (!dto.name?.trim()) throw new BadRequestException('Group name is required');
    return this.prisma.customerGroup.create({
      data: { businessId: biz.id, name: dto.name.trim(), description: dto.description, color: dto.color },
    });
  }

  async updateGroup(userId: string, groupId: string, dto: Record<string, any>, businessId?: string) {
    const biz = await this.assertBusiness(userId, businessId);
    const g = await this.prisma.customerGroup.findFirst({ where: { id: groupId, businessId: biz.id } });
    if (!g) throw new NotFoundException('Group not found');
    return this.prisma.customerGroup.update({
      where: { id: groupId },
      data: { name: dto.name, description: dto.description, color: dto.color },
    });
  }

  async deleteGroup(userId: string, groupId: string, businessId?: string) {
    const biz = await this.assertBusiness(userId, businessId);
    await this.prisma.customerGroup.deleteMany({ where: { id: groupId, businessId: biz.id } });
    return { success: true };
  }

  async addCustomerToGroup(userId: string, customerId: string, groupId: string, businessId?: string) {
    const biz = await this.assertBusiness(userId, businessId);
    await this.assertCustomer(biz.id, customerId);
    return this.prisma.customerGroupLink.upsert({
      where: { customerId_groupId: { customerId, groupId } },
      update: {},
      create: { customerId, groupId },
    });
  }

  async removeCustomerFromGroup(userId: string, customerId: string, groupId: string, businessId?: string) {
    const biz = await this.assertBusiness(userId, businessId);
    await this.prisma.customerGroupLink.deleteMany({
      where: { customerId, groupId, customer: { businessId: biz.id } },
    });
    return { success: true };
  }

  // ─── 10. Tags CRUD ─────────────────────────────────────────
  listTags(userId: string, businessId?: string) {
    return this.assertBusiness(userId, businessId).then((biz) =>
      this.prisma.customerTag.findMany({
        where: { businessId: biz.id },
        include: { _count: { select: { links: true } } },
        orderBy: { name: 'asc' },
      }),
    );
  }

  async createTag(userId: string, dto: { businessId?: string; name: string; color?: string }) {
    const biz = await this.assertBusiness(userId, dto.businessId);
    if (!dto.name?.trim()) throw new BadRequestException('Tag name is required');
    return this.prisma.customerTag.create({
      data: { businessId: biz.id, name: dto.name.trim(), color: dto.color },
    });
  }

  async deleteTag(userId: string, tagId: string, businessId?: string) {
    const biz = await this.assertBusiness(userId, businessId);
    await this.prisma.customerTag.deleteMany({ where: { id: tagId, businessId: biz.id } });
    return { success: true };
  }

  async addCustomerToTag(userId: string, customerId: string, tagId: string, businessId?: string) {
    const biz = await this.assertBusiness(userId, businessId);
    await this.assertCustomer(biz.id, customerId);
    return this.prisma.customerTagLink.upsert({
      where: { customerId_tagId: { customerId, tagId } },
      update: {},
      create: { customerId, tagId },
    });
  }

  async removeCustomerFromTag(userId: string, customerId: string, tagId: string, businessId?: string) {
    const biz = await this.assertBusiness(userId, businessId);
    await this.prisma.customerTagLink.deleteMany({
      where: { customerId, tagId, customer: { businessId: biz.id } },
    });
    return { success: true };
  }

  // ─── 11. Notes ─────────────────────────────────────────────
  async addNote(userId: string, customerId: string, content: string, businessId?: string, isPinned = false) {
    const biz = await this.assertBusiness(userId, businessId);
    await this.assertCustomer(biz.id, customerId);
    if (!content?.trim()) throw new BadRequestException('Content is required');
    return this.prisma.customerNote.create({
      data: { customerId, authorId: userId, content: content.trim(), isPinned },
    });
  }

  async listNotes(userId: string, customerId: string, businessId?: string) {
    const biz = await this.assertBusiness(userId, businessId);
    await this.assertCustomer(biz.id, customerId);
    return this.prisma.customerNote.findMany({
      where: { customerId },
      orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
      include: { author: { include: { profile: true } } },
    });
  }

  async deleteNote(userId: string, noteId: string, businessId?: string) {
    const biz = await this.assertBusiness(userId, businessId);
    await this.prisma.customerNote.deleteMany({
      where: { id: noteId, customer: { businessId: biz.id } },
    });
    return { success: true };
  }

  // ─── 12. Communication history ─────────────────────────────
  async listCommunications(userId: string, customerId: string, businessId?: string) {
    const biz = await this.assertBusiness(userId, businessId);
    await this.assertCustomer(biz.id, customerId);
    return this.prisma.customerCommunication.findMany({
      where: { customerId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  // ─── 13. Purchase history (from Orders) ────────────────────
  async getPurchaseHistory(userId: string, customerId: string, businessId?: string) {
    const biz = await this.assertBusiness(userId, businessId);
    const c = await this.assertCustomer(biz.id, customerId);
    if (!c.userId) return { orders: [], totalSpentMinor: '0', orderCount: 0 };

    const orders = await this.prisma.order.findMany({
      where: { businessId: biz.id, userId: c.userId },
      orderBy: { createdAt: 'desc' },
      include: { items: true },
      take: 100,
    });

    return {
      orders: orders.map((o) => ({
        ...o,
        totalMinor: o.totalMinor.toString(),
      })),
      totalSpentMinor: orders.reduce((s, o) => s + o.totalMinor, 0n).toString(),
      orderCount: orders.length,
    };
  }

  // ─── 14. Import (bulk) ─────────────────────────────────────
  async importCustomers(userId: string, rows: Array<{ name: string; email?: string; phone?: string; countryId?: string }>, businessId?: string) {
    const biz = await this.assertBusiness(userId, businessId);
    let created = 0, skipped = 0, errors: string[] = [];

    for (const r of rows) {
      if (!r.name?.trim()) { skipped++; continue; }
      try {
        await this.prisma.customer.create({
          data: {
            businessId: biz.id,
            name: r.name.trim(),
            email: r.email,
            phone: r.phone,
            countryId: r.countryId,
            source: 'import',
          },
        });
        created++;
      } catch (e: any) {
        skipped++;
        errors.push(`${r.name}: ${e?.message ?? 'error'}`);
      }
    }
    return { created, skipped, errors };
  }

  // ─── 15. Export ────────────────────────────────────────────
  async exportCustomers(userId: string, businessId?: string) {
    const biz = await this.assertBusiness(userId, businessId);
    const customers = await this.prisma.customer.findMany({
      where: { businessId: biz.id },
      orderBy: { name: 'asc' },
    });
    return customers.map((c) => ({
      name: c.name,
      email: c.email ?? '',
      phone: c.phone ?? '',
      status: c.status,
      frequencyCount: c.frequencyCount,
      monetaryTotalMinor: c.monetaryTotalMinor.toString(),
      rfmSegment: c.rfmSegment ?? '',
      lastOrderAt: c.lastOrderAt?.toISOString() ?? '',
    }));
  }
}