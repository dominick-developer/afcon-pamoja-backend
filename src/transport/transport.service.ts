import {
  BadRequestException, ForbiddenException, Injectable, NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { CreateTransportRequestDto } from './dto/transport.dto';

@Injectable()
export class TransportService {
  constructor(private readonly prisma: PrismaService) {}

  async listCategories() {
    return this.prisma.transportCategory.findMany({ orderBy: { sortOrder: 'asc' } });
  }

  async listProviders(query: { categoryId?: string; search?: string }) {
    const where: any = { status: 'active', business: { status: 'VERIFIED' } };
    if (query.categoryId) where.categoryId = query.categoryId;
    if (query.search) where.business = { ...where.business, name: { contains: query.search, mode: 'insensitive' } };

    const items = await this.prisma.transportProvider.findMany({
      where,
      include: {
        business: { select: { id: true, name: true, country: { select: { name: true, isoCode: true } } } },
        category: true,
        vehicles: true,
        services: true,
      },
    });
    return items.map((p) => ({
      ...p,
      services: p.services.map((s) => ({ ...s, basePriceMinor: s.basePriceMinor.toString() })),
    }));
  }

  async getProvider(id: string) {
    const p = await this.prisma.transportProvider.findUnique({
      where: { id },
      include: { business: true, category: true, vehicles: true, services: true },
    });
    if (!p) throw new NotFoundException();
    return { ...p, services: p.services.map((s) => ({ ...s, basePriceMinor: s.basePriceMinor.toString() })) };
  }

  async createRequest(userId: string, dto: CreateTransportRequestDto) {
    const p = await this.prisma.transportProvider.findUnique({
      where: { id: dto.providerId },
      include: { business: true },
    });
    if (!p) throw new NotFoundException('Provider not found');
    if (p.status !== 'active' || p.business.status !== 'VERIFIED') {
      throw new BadRequestException('Provider not available');
    }

    const pickupAt = new Date(dto.pickupAt);
    if (isNaN(pickupAt.getTime())) throw new BadRequestException('Invalid pickup date');
    if (pickupAt < new Date()) throw new BadRequestException('Pickup time must be in the future');

    const req = await this.prisma.transportRequest.create({
      data: {
        userId,
        providerId: dto.providerId,
        pickupLocation: dto.pickupLocation,
        destinationLocation: dto.destinationLocation,
        pickupAt,
        passengers: dto.passengers,
        notes: dto.notes,
        status: 'PENDING',
        history: { create: { newStatus: 'PENDING', changedBy: userId } },
      },
    });
    return { ...req, quotedPriceMinor: req.quotedPriceMinor?.toString() };
  }

  async listMine(userId: string) {
    const items = await this.prisma.transportRequest.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: { provider: { include: { business: { select: { name: true } } } } },
    });
    return items.map((i) => ({ ...i, quotedPriceMinor: i.quotedPriceMinor?.toString() }));
  }

  async getRequest(userId: string, id: string) {
    const r = await this.prisma.transportRequest.findUnique({
      where: { id },
      include: {
        provider: { include: { business: true } },
        user: { select: { email: true, phone: true } },
        history: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!r) throw new NotFoundException();
    if (r.userId !== userId && r.provider.business.ownerId !== userId) throw new ForbiddenException();
    return { ...r, quotedPriceMinor: r.quotedPriceMinor?.toString() };
  }

  async providerListRequests(userId: string, businessId: string) {
    const biz = await this.prisma.business.findUnique({ where: { id: businessId } });
    if (!biz) throw new NotFoundException();
    if (biz.ownerId !== userId) throw new ForbiddenException();

    const p = await this.prisma.transportProvider.findUnique({ where: { businessId } });
    if (!p) return [];

    const items = await this.prisma.transportRequest.findMany({
      where: { providerId: p.id },
      orderBy: { createdAt: 'desc' },
      include: { user: { select: { email: true, phone: true } } },
    });
    return items.map((i) => ({ ...i, quotedPriceMinor: i.quotedPriceMinor?.toString() }));
  }

  async providerUpdateStatus(userId: string, requestId: string, status: string, quotedPriceMinor?: string) {
    const r = await this.prisma.transportRequest.findUnique({
      where: { id: requestId },
      include: { provider: { include: { business: true } } },
    });
    if (!r) throw new NotFoundException();
    if (r.provider.business.ownerId !== userId) throw new ForbiddenException();

    const valid = ['ACCEPTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'REJECTED'];
    if (!valid.includes(status)) throw new BadRequestException('Invalid status');

    return this.prisma.$transaction(async (tx) => {
      await tx.transportRequest.update({
        where: { id: requestId },
        data: {
          status: status as any,
          ...(quotedPriceMinor ? { quotedPriceMinor: BigInt(quotedPriceMinor) } : {}),
        },
      });
      await tx.transportRequestHistory.create({
        data: { requestId, previousStatus: r.status, newStatus: status, changedBy: userId },
      });
      return { updated: true };
    });
  }

  async cancelMine(userId: string, requestId: string) {
    const r = await this.prisma.transportRequest.findUnique({ where: { id: requestId } });
    if (!r) throw new NotFoundException();
    if (r.userId !== userId) throw new ForbiddenException();
    if (!['PENDING', 'ACCEPTED'].includes(r.status)) {
      throw new BadRequestException('Cannot cancel in this status');
    }
    return this.prisma.$transaction(async (tx) => {
      await tx.transportRequest.update({ where: { id: requestId }, data: { status: 'CANCELLED' } });
      await tx.transportRequestHistory.create({
        data: { requestId, previousStatus: r.status, newStatus: 'CANCELLED', changedBy: userId },
      });
      return { cancelled: true };
    });
  }
}
