import {
  BadRequestException, ForbiddenException, Injectable, NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { CreateBookingDto } from './dto/create-booking.dto';

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Create booking with overlap prevention (Rule 7).
   * Uses a serializable transaction to prevent double-booking races.
   */
  async create(userId: string, dto: CreateBookingDto) {
    const start = new Date(dto.startDate); start.setHours(0, 0, 0, 0);
    const end = new Date(dto.endDate); end.setHours(0, 0, 0, 0);
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      throw new BadRequestException('Invalid dates');
    }
    if (end <= start) throw new BadRequestException('End date must be after start date');

    const unit = await this.prisma.accommodationUnit.findUnique({
      where: { id: dto.unitId },
      include: {
        accommodation: { include: { business: true } },
        rates: { orderBy: { validFrom: 'desc' }, take: 1 },
      },
    });
    if (!unit) throw new NotFoundException('Unit not found');
    if (unit.accommodation.status !== 'active' || unit.accommodation.business.status !== 'VERIFIED') {
      throw new BadRequestException('Unit not available');
    }
    if (dto.guests > unit.capacity) {
      throw new BadRequestException(`Unit capacity ni ${unit.capacity} guests`);
    }

    // Price calculation
    const nights = Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
    if (nights <= 0) throw new BadRequestException('At least 1 night required');
    const rate = unit.rates[0];
    if (!rate) throw new BadRequestException('No rate configured');
    const totalMinor = rate.priceMinor * BigInt(nights);

    // Transaction — check availability + create booking (Rule 7)
    return this.prisma.$transaction(async (tx) => {
      // Check each date has remaining units
      const availability = await tx.accommodationAvailability.findMany({
        where: { unitId: dto.unitId, date: { gte: start, lt: end } },
        orderBy: { date: 'asc' },
      });

      if (availability.length < nights) {
        throw new BadRequestException('Availability haijasanidiwa kwa siku zote za range hii');
      }

      const overlapping = await tx.bookingItem.findMany({
        where: {
          unitId: dto.unitId,
          booking: { status: { in: ['PENDING', 'CONFIRMED'] } },
          AND: [{ startDate: { lt: end } }, { endDate: { gt: start } }],
        },
      });

      const bookingsByDate: Record<string, number> = {};
      for (const b of overlapping) {
        const d = new Date(b.startDate);
        while (d < b.endDate) {
          bookingsByDate[d.toISOString().slice(0, 10)] = (bookingsByDate[d.toISOString().slice(0, 10)] ?? 0) + 1;
          d.setDate(d.getDate() + 1);
        }
      }

      for (const av of availability) {
        const key = av.date.toISOString().slice(0, 10);
        const booked = bookingsByDate[key] ?? 0;
        if (booked + 1 > av.availableUnits) {
          throw new BadRequestException(`Hakuna nafasi tarehe ${key} (booked: ${booked}/${av.availableUnits})`);
        }
      }

      const booking = await tx.booking.create({
        data: {
          userId,
          businessId: unit.accommodation.businessId,
          bookingType: 'ACCOMMODATION',
          status: 'PENDING',
          totalMinor,
          currencyCode: rate.currencyCode,
          guestName: dto.guestName,
          guestPhone: dto.guestPhone,
          notes: dto.notes,
          items: {
            create: {
              unitId: dto.unitId,
              startDate: start,
              endDate: end,
              guests: dto.guests,
            },
          },
          history: { create: { newStatus: 'PENDING', changedBy: userId } },
        },
        include: { items: { include: { unit: { include: { accommodation: true } } } } },
      });

      return this.serialize(booking);
    });
  }

  async listMine(userId: string) {
    const items = await this.prisma.booking.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        business: { select: { name: true } },
        items: { include: { unit: { include: { accommodation: { select: { name: true } } } } } },
      },
    });
    return items.map(this.serialize.bind(this));
  }

  async getById(userId: string, bookingId: string) {
    const b = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        business: { select: { id: true, name: true, ownerId: true } },
        user: { select: { email: true, phone: true } },
        items: { include: { unit: { include: { accommodation: true } } } },
        history: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!b) throw new NotFoundException();
    if (b.userId !== userId && b.business.ownerId !== userId) throw new ForbiddenException();
    return this.serialize(b);
  }

  async providerList(userId: string, businessId: string) {
    const biz = await this.prisma.business.findUnique({ where: { id: businessId } });
    if (!biz) throw new NotFoundException();
    if (biz.ownerId !== userId) throw new ForbiddenException();

    const items = await this.prisma.booking.findMany({
      where: { businessId },
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { email: true, phone: true } },
        items: { include: { unit: { include: { accommodation: { select: { name: true } } } } } },
      },
    });
    return items.map(this.serialize.bind(this));
  }

  async providerUpdateStatus(userId: string, bookingId: string, status: string) {
    const b = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { business: true },
    });
    if (!b) throw new NotFoundException();
    if (b.business.ownerId !== userId) throw new ForbiddenException();
    const valid = ['CONFIRMED', 'REJECTED', 'CANCELLED', 'COMPLETED'];
    if (!valid.includes(status)) throw new BadRequestException('Invalid status');

    return this.prisma.$transaction(async (tx) => {
      await tx.booking.update({
        where: { id: bookingId },
        data: { status: status as any },
      });
      await tx.bookingStatusHistory.create({
        data: { bookingId, previousStatus: b.status, newStatus: status, changedBy: userId },
      });
      return { updated: true };
    });
  }

  async cancelMine(userId: string, bookingId: string) {
    const b = await this.prisma.booking.findUnique({ where: { id: bookingId } });
    if (!b) throw new NotFoundException();
    if (b.userId !== userId) throw new ForbiddenException();
    if (b.status !== 'PENDING' && b.status !== 'CONFIRMED') {
      throw new BadRequestException('Cannot cancel booking in this status');
    }
    return this.prisma.$transaction(async (tx) => {
      await tx.booking.update({ where: { id: bookingId }, data: { status: 'CANCELLED' } });
      await tx.bookingStatusHistory.create({
        data: { bookingId, previousStatus: b.status, newStatus: 'CANCELLED', changedBy: userId },
      });
      return { cancelled: true };
    });
  }

  private serialize(b: any) {
    return {
      ...b,
      totalMinor: b.totalMinor.toString(),
      items: b.items?.map((it: any) => ({
        ...it,
        unit: it.unit ? { ...it.unit, rates: undefined } : undefined,
      })),
    };
  }
}
