import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class AdminOverviewService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(module: string) {
    switch (module) {
      case 'football':
        return this.football();
      case 'tourism':
        return this.tourism();
      case 'marketplace':
        return this.marketplace();
      case 'accommodation':
        return this.accommodation();
      case 'transport':
        return this.transport();
      case 'events':
        return this.events();
      case 'community':
        return this.community();
      case 'opportunities':
        return this.opportunities();
      case 'advertisements':
        return this.advertisements();
      case 'subscriptions':
        return this.subscriptions();
      case 'payments':
        return this.payments();
      case 'notifications':
        return this.notifications();
      case 'content':
        return this.content();
      case 'administration':
        return this.administration();
      default:
        return { module, error: 'Unknown module' };
    }
  }

  private async football() {
    const [tournaments, teams, matches, liveMatches] = await Promise.all([
      this.prisma.tournament.count(),
      this.prisma.team.count(),
      this.prisma.match.count(),
      this.prisma.match.count({ where: { status: 'LIVE' } }),
    ]);
    const items = await this.prisma.match.findMany({
      orderBy: { kickoffAt: 'desc' },
      take: 20,
      include: {
        homeTeam: { select: { name: true } },
        awayTeam: { select: { name: true } },
      },
    });
    return {
      module: 'football',
      stats: [
        { label: 'Tournaments', value: tournaments },
        { label: 'Teams', value: teams },
        { label: 'Matches', value: matches },
        { label: 'Live now', value: liveMatches, color: liveMatches > 0 ? 'danger' : 'primary' },
      ],
      columns: ['Match', 'Status', 'Kickoff'],
      items: items.map((m) => ({
        id: m.id,
        values: [
          `${m.homeTeam.name} vs ${m.awayTeam.name}`,
          m.status,
          new Date(m.kickoffAt).toLocaleString(),
        ],
      })),
    };
  }

  private async tourism() {
    const [destinations, categories, guides] = await Promise.all([
      this.prisma.destination.count(),
      this.prisma.destinationCategory.count(),
      this.prisma.tourGuide.count(),
    ]);
    const items = await this.prisma.destination.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: { location: { include: { country: true } }, category: true },
    });
    return {
      module: 'tourism',
      stats: [
        { label: 'Destinations', value: destinations },
        { label: 'Categories', value: categories },
        { label: 'Tour Guides', value: guides },
      ],
      columns: ['Destination', 'Country', 'Category'],
      items: items.map((d) => ({
        id: d.id,
        values: [d.name, d.location?.country?.name ?? '-', d.category?.name ?? '-'],
      })),
    };
  }

  private async marketplace() {
    const [products, orders, revenueByCurrency] = await Promise.all([
      this.prisma.product.count(),
      this.prisma.order.count(),
      this.prisma.order.groupBy({
        by: ['currencyCode'],
        _sum: { totalMinor: true },
        _count: true,
      }),
    ]);
    const items = await this.prisma.order.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: { business: { select: { name: true } }, user: { select: { email: true } } },
    });
    return {
      module: 'marketplace',
      stats: [
        { label: 'Products', value: products },
        { label: 'Orders', value: orders },
        ...revenueByCurrency.map((r) => ({
          label: `Revenue (${r.currencyCode})`,
          value: `${(Number(r._sum.totalMinor ?? 0) / 100).toLocaleString()}`,
        })),
      ],
      columns: ['Order #', 'Buyer', 'Seller', 'Total'],
      items: items.map((o) => ({
        id: o.id,
        values: [
          o.orderNumber,
          o.user?.email ?? '-',
          o.business?.name ?? '-',
          `${o.currencyCode} ${(Number(o.totalMinor) / 100).toLocaleString()}`,
        ],
      })),
    };
  }

  private async accommodation() {
    const [accommodations, bookings, pendingBookings] = await Promise.all([
      this.prisma.accommodation.count(),
      this.prisma.booking.count(),
      this.prisma.booking.count({ where: { status: 'PENDING' } }),
    ]);
    const items = await this.prisma.booking.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: { business: { select: { name: true } } },
    });
    return {
      module: 'accommodation',
      stats: [
        { label: 'Accommodations', value: accommodations },
        { label: 'Bookings', value: bookings },
        { label: 'Pending', value: pendingBookings },
      ],
      columns: ['Booking', 'Business', 'Status', 'Total'],
      items: items.map((b) => ({
        id: b.id,
        values: [
          b.id.slice(0, 8),
          b.business?.name ?? '-',
          b.status,
          `${b.currencyCode} ${(Number(b.totalMinor) / 100).toLocaleString()}`,
        ],
      })),
    };
  }

  private async transport() {
    const [providers, requests, pending] = await Promise.all([
      this.prisma.transportProvider.count(),
      this.prisma.transportRequest.count(),
      this.prisma.transportRequest.count({ where: { status: 'PENDING' } }),
    ]);
    const items = await this.prisma.transportRequest.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: { provider: { include: { business: { select: { name: true } } } } },
    });
    return {
      module: 'transport',
      stats: [
        { label: 'Providers', value: providers },
        { label: 'Requests', value: requests },
        { label: 'Pending', value: pending },
      ],
      columns: ['From → To', 'Provider', 'Status'],
      items: items.map((r) => ({
        id: r.id,
        values: [
          `${r.pickupLocation} → ${r.destinationLocation}`,
          r.provider?.business?.name ?? '-',
          r.status,
        ],
      })),
    };
  }

  private async events() {
    const [total, upcoming, registrations] = await Promise.all([
      this.prisma.event.count(),
      this.prisma.event.count({ where: { startAt: { gte: new Date() } } }),
      this.prisma.eventRegistration.count(),
    ]);
    const items = await this.prisma.event.findMany({
      orderBy: { startAt: 'desc' },
      take: 20,
      include: { category: true, _count: { select: { registrations: true } } },
    });
    return {
      module: 'events',
      stats: [
        { label: 'Events', value: total },
        { label: 'Upcoming', value: upcoming },
        { label: 'Registrations', value: registrations },
      ],
      columns: ['Event', 'Category', 'Start', 'Registered'],
      items: items.map((e) => ({
        id: e.id,
        values: [
          e.name,
          e.category?.name ?? '-',
          new Date(e.startAt).toLocaleDateString(),
          String(e._count.registrations),
        ],
      })),
    };
  }

  private async community() {
    const [posts, comments, reactions, pendingReports] = await Promise.all([
      this.prisma.post.count({ where: { status: 'ACTIVE' } }),
      this.prisma.comment.count(),
      this.prisma.reaction.count(),
      this.prisma.report.count({ where: { status: 'PENDING' } }),
    ]);
    const items = await this.prisma.post.findMany({
      where: { status: 'ACTIVE' },
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: {
        user: { include: { profile: { select: { fullName: true } } } },
        _count: { select: { comments: true, reactions: true } },
      },
    });
    return {
      module: 'community',
      stats: [
        { label: 'Posts', value: posts },
        { label: 'Comments', value: comments },
        { label: 'Reactions', value: reactions },
        { label: 'Pending reports', value: pendingReports, color: pendingReports > 0 ? 'warning' : 'primary' },
      ],
      columns: ['Author', 'Content', 'Comments', 'Reactions'],
      items: items.map((p) => ({
        id: p.id,
        values: [
          p.user?.profile?.fullName ?? 'Anonymous',
          p.content.slice(0, 60) + (p.content.length > 60 ? '...' : ''),
          String(p._count.comments),
          String(p._count.reactions),
        ],
      })),
    };
  }

  private async opportunities() {
    const [total, active] = await Promise.all([
      this.prisma.opportunity.count(),
      this.prisma.opportunity.count({ where: { status: 'active' } }),
    ]);
    const items = await this.prisma.opportunity.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
    return {
      module: 'opportunities',
      stats: [
        { label: 'Total', value: total },
        { label: 'Active', value: active },
      ],
      columns: ['Title', 'Type', 'Status', 'Closes'],
      items: items.map((o) => ({
        id: o.id,
        values: [
          o.title,
          o.type,
          o.status,
          o.closingAt ? new Date(o.closingAt).toLocaleDateString() : '-',
        ],
      })),
    };
  }

  private async advertisements() {
    const [total, active] = await Promise.all([
      this.prisma.advertisement.count(),
      this.prisma.advertisement.count({ where: { status: 'active' } }),
    ]);
    const items = await this.prisma.advertisement.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
    return {
      module: 'advertisements',
      stats: [
        { label: 'Total', value: total },
        { label: 'Active', value: active },
      ],
      columns: ['Title', 'Placement', 'Budget', 'Status'],
      items: items.map((a) => ({
        id: a.id,
        values: [
          a.title,
          a.placement,
          `${a.currencyCode} ${(Number(a.budgetMinor) / 100).toLocaleString()}`,
          a.status,
        ],
      })),
    };
  }

  private async subscriptions() {
    const [plans, activeSubscriptions, invoices] = await Promise.all([
      this.prisma.subscriptionPlan.count(),
      this.prisma.businessSubscription.count({ where: { status: 'ACTIVE' } }),
      this.prisma.subscriptionInvoice.count(),
    ]);
    const items = await this.prisma.businessSubscription.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: { plan: true, business: { select: { name: true } } },
    });
    return {
      module: 'subscriptions',
      stats: [
        { label: 'Plans', value: plans },
        { label: 'Active', value: activeSubscriptions },
        { label: 'Invoices', value: invoices },
      ],
      columns: ['Business', 'Plan', 'Status', 'Start', 'End'],
      items: items.map((s) => ({
        id: s.id,
        values: [
          s.business?.name ?? '-',
          s.plan?.name ?? '-',
          s.status,
          s.startAt ? new Date(s.startAt).toLocaleDateString() : '-',
          s.endAt ? new Date(s.endAt).toLocaleDateString() : '-',
        ],
      })),
    };
  }

  private async payments() {
    const revenueByCurrency = await this.prisma.paymentTransaction.groupBy({
      by: ['currencyCode', 'status'],
      _sum: { amountMinor: true },
      _count: true,
    });
    const recent = await this.prisma.paymentTransaction.findMany({
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
    const success = revenueByCurrency.filter((r) => r.status === 'SUCCESS');
    return {
      module: 'payments',
      stats: success.map((r) => ({
        label: `Revenue (${r.currencyCode})`,
        value: `${(Number(r._sum.amountMinor ?? 0) / 100).toLocaleString()} (${r._count})`,
      })),
      columns: ['Provider Ref', 'Amount', 'Status', 'Purpose', 'Date'],
      items: recent.map((t) => ({
        id: t.id,
        values: [
          t.providerReference,
          `${t.currencyCode} ${(Number(t.amountMinor) / 100).toLocaleString()}`,
          t.status,
          t.purpose,
          new Date(t.createdAt).toLocaleDateString(),
        ],
      })),
    };
  }

  private async notifications() {
    const [total, active] = await Promise.all([
      this.prisma.notificationTemplate.count(),
      this.prisma.notificationTemplate.count({ where: { active: true } }),
    ]);
    const items = await this.prisma.notificationTemplate.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
    return {
      module: 'notifications',
      stats: [
        { label: 'Templates', value: total },
        { label: 'Active', value: active },
      ],
      columns: ['Code', 'Title', 'Language', 'Channel', 'Active'],
      items: items.map((n) => ({
        id: n.id,
        values: [
          n.templateCode,
          n.title,
          n.language,
          n.channel,
          n.active ? 'Yes' : 'No',
        ],
      })),
    };
  }

  private async content() {
    const [pages, sections, banners] = await Promise.all([
      this.prisma.contentPage.count(),
      this.prisma.homepageSection.count(),
      this.prisma.homepageBanner.count(),
    ]);
    const items = await this.prisma.contentPage.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
    return {
      module: 'content',
      stats: [
        { label: 'Content Pages', value: pages },
        { label: 'Homepage Sections', value: sections },
        { label: 'Banners', value: banners },
      ],
      columns: ['Title', 'Slug', 'Language', 'Status'],
      items: items.map((p) => ({
        id: p.id,
        values: [p.title, p.slug, p.language, p.status],
      })),
    };
  }

  private async administration() {
    const [admins, roles, auditLogs] = await Promise.all([
      this.prisma.adminUser.count(),
      this.prisma.role.count(),
      this.prisma.auditLog.count(),
    ]);
    const items = await this.prisma.adminUser.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: {
        user: { select: { email: true, phone: true } },
        countryScopes: { include: { country: { select: { isoCode: true } } } },
      },
    });
    return {
      module: 'administration',
      stats: [
        { label: 'Admin Users', value: admins },
        { label: 'Roles', value: roles },
        { label: 'Audit Logs', value: auditLogs },
      ],
      columns: ['User', 'Status', 'Country Scopes', 'Created'],
      items: items.map((a) => ({
        id: a.id,
        values: [
          a.user?.email ?? a.user?.phone ?? '-',
          a.adminStatus,
          a.countryScopes.map((s) => s.country.isoCode).join(', ') || 'Global',
          new Date(a.createdAt).toLocaleDateString(),
        ],
      })),
    };
  }
}
