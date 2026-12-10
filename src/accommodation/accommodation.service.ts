import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class AccommodationService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: { city?: string; search?: string; countryId?: string }) {
    const where: any = { status: 'active', business: { status: 'VERIFIED' } };
    if (query.search) where.name = { contains: query.search, mode: 'insensitive' };
    if (query.countryId) where.business = { ...where.business, countryId: query.countryId };

    const items = await this.prisma.accommodation.findMany({
      where,
      orderBy: { name: 'asc' },
      include: {
        business: { select: { id: true, name: true, country: { select: { isoCode: true, name: true } } } },
        units: { include: { rates: true } },
      },
    });
    return items.map((a) => ({
      id: a.id, name: a.name, description: a.description,
      address: a.address, latitude: a.latitude, longitude: a.longitude,
      business: a.business,
      startingPriceMinor: a.units.length > 0 && a.units[0].rates.length > 0
        ? a.units[0].rates[0].priceMinor.toString()
        : null,
      currency: a.units[0]?.rates[0]?.currencyCode ?? 'TZS',
    }));
  }

  async getById(id: string) {
    const a = await this.prisma.accommodation.findUnique({
      where: { id },
      include: {
        business: { include: { country: true } },
        units: { include: { rates: true } },
        media: { orderBy: { sortOrder: 'asc' } },
      },
    });
    if (!a) throw new NotFoundException('Accommodation not found');
    if (a.status !== 'active' || a.business.status !== 'VERIFIED') {
      throw new BadRequestException('Accommodation not available');
    }
    return {
      ...a,
      units: a.units.map((u) => ({
        ...u,
        rates: u.rates.map((r) => ({ ...r, priceMinor: r.priceMinor.toString() })),
      })),
    };
  }

  /**
   * Check availability for a unit over a date range.
   * Returns list of dates with remaining units (Rule 7 transactional check happens in booking service).
   */
  async checkAvailability(unitId: string, startDate: string, endDate: string) {
    const start = new Date(startDate); start.setHours(0, 0, 0, 0);
    const end = new Date(endDate); end.setHours(0, 0, 0, 0);
    if (end < start) throw new BadRequestException('End date must be after start date');

    // Bookings that overlap this range and are PENDING/CONFIRMED
    const overlapping = await this.prisma.bookingItem.findMany({
      where: {
        unitId,
        booking: { status: { in: ['PENDING', 'CONFIRMED'] } },
        AND: [{ startDate: { lt: end } }, { endDate: { gt: start } }],
      },
    });

    const bookingsByDate: Record<string, number> = {};
    for (const b of overlapping) {
      const d = new Date(b.startDate);
      while (d < b.endDate) {
        const key = d.toISOString().slice(0, 10);
        bookingsByDate[key] = (bookingsByDate[key] ?? 0) + 1;
        d.setDate(d.getDate() + 1);
      }
    }

    const availability = await this.prisma.accommodationAvailability.findMany({
      where: { unitId, date: { gte: start, lt: end } },
      orderBy: { date: 'asc' },
    });

    const days = availability.map((av) => ({
      date: av.date.toISOString().slice(0, 10),
      available: av.availableUnits,
      booked: bookingsByDate[av.date.toISOString().slice(0, 10)] ?? 0,
      remaining: Math.max(0, av.availableUnits - (bookingsByDate[av.date.toISOString().slice(0, 10)] ?? 0)),
    }));

    return { unitId, startDate: startDate, endDate: endDate, days };
  }
}
