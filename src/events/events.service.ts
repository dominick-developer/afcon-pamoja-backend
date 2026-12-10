import {
  BadRequestException, Injectable, NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class EventsService {
  constructor(private readonly prisma: PrismaService) {}

  async listCategories() {
    return this.prisma.eventCategory.findMany({ orderBy: { sortOrder: 'asc' } });
  }

  async list(query: { categoryId?: string; search?: string; upcoming?: boolean }) {
    const where: any = { status: 'published' };
    if (query.categoryId) where.categoryId = query.categoryId;
    if (query.search) where.name = { contains: query.search, mode: 'insensitive' };
    if (query.upcoming !== false) where.startAt = { gte: new Date() };

    return this.prisma.event.findMany({
      where,
      orderBy: { startAt: 'asc' },
      include: {
        category: true,
        media: { orderBy: { sortOrder: 'asc' }, take: 1 },
        _count: { select: { registrations: true } },
      },
    });
  }

  async getById(id: string) {
    const e = await this.prisma.event.findUnique({
      where: { id },
      include: {
        category: true,
        media: { orderBy: { sortOrder: 'asc' } },
        ticketingPartners: true,
        _count: { select: { registrations: true } },
      },
    });
    if (!e) throw new NotFoundException('Event not found');
    if (e.status !== 'published') throw new BadRequestException('Event is not available');
    return e;
  }

  async register(userId: string, eventId: string) {
    const e = await this.prisma.event.findUnique({
      where: { id: eventId },
      include: { _count: { select: { registrations: true } } },
    });
    if (!e) throw new NotFoundException('Event not found');
    if (e.status !== 'published') throw new BadRequestException('Event is not open');
    if (e.startAt < new Date()) throw new BadRequestException('Event already started');
    if (e.capacity && e._count.registrations >= e.capacity) {
      throw new BadRequestException('Event is full');
    }

    return this.prisma.eventRegistration.upsert({
      where: { eventId_userId: { eventId, userId } },
      update: { status: 'REGISTERED' },
      create: { eventId, userId, status: 'REGISTERED' },
    });
  }

  async unregister(userId: string, eventId: string) {
    await this.prisma.eventRegistration.deleteMany({ where: { eventId, userId } });
    return { cancelled: true };
  }

  async myEvents(userId: string) {
    const regs = await this.prisma.eventRegistration.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        event: {
          include: { category: true, _count: { select: { registrations: true } } },
        },
      },
    });
    return regs.map((r) => ({
      id: r.id, status: r.status, registeredAt: r.createdAt,
      event: r.event,
    }));
  }
}
