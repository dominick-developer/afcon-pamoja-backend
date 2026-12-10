import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class TourismService {
  constructor(private readonly prisma: PrismaService) {}

  listCategories() {
    return this.prisma.destinationCategory.findMany({ orderBy: { sortOrder: 'asc' } });
  }

  async listDestinations(query: { countryId?: string; categoryId?: string; search?: string }) {
    const where: any = { status: 'active' };
    if (query.categoryId) where.categoryId = query.categoryId;
    if (query.countryId) where.location = { countryId: query.countryId };
    if (query.search) where.name = { contains: query.search, mode: 'insensitive' };

    return this.prisma.destination.findMany({
      where,
      orderBy: [{ isFeatured: 'desc' }, { name: 'asc' }],
      include: {
        location: { include: { country: { select: { isoCode: true, name: true } } } },
        category: true,
      },
    });
  }

  async getDestination(id: string) {
    const d = await this.prisma.destination.findUnique({
      where: { id },
      include: {
        location: { include: { country: true } },
        category: true,
        media: { orderBy: { sortOrder: 'asc' } },
        activities: true,
      },
    });
    if (!d) throw new NotFoundException('Destination not found');
    return d;
  }

  async favorite(userId: string, destinationId: string) {
    await this.prisma.destinationFavorite.upsert({
      where: { userId_destinationId: { userId, destinationId } },
      update: {}, create: { userId, destinationId },
    });
    return { favorited: true };
  }

  async unfavorite(userId: string, destinationId: string) {
    await this.prisma.destinationFavorite.deleteMany({ where: { userId, destinationId } });
    return { favorited: false };
  }

  async listFavorites(userId: string) {
    const favs = await this.prisma.destinationFavorite.findMany({
      where: { userId },
      include: { destination: { include: { location: true, category: true } } },
    });
    return favs.map((f) => f.destination);
  }

  // Nearby via raw SQL (PostGIS not directly used; simple Haversine)
  async nearby(lat: number, lng: number, radiusKm = 100) {
    return this.prisma.$queryRaw`
      SELECT d.id, d.name, l.name AS location_name, l.latitude, l.longitude,
        (6371 * acos(
          cos(radians(${lat})) * cos(radians(l.latitude)) *
          cos(radians(l.longitude) - radians(${lng})) +
          sin(radians(${lat})) * sin(radians(l.latitude))
        )) AS distance_km
      FROM destinations d
      JOIN locations l ON l.id = d.location_id
      WHERE d.status = 'active' AND l.latitude IS NOT NULL AND l.longitude IS NOT NULL
      HAVING (6371 * acos(
          cos(radians(${lat})) * cos(radians(l.latitude)) *
          cos(radians(l.longitude) - radians(${lng})) +
          sin(radians(${lat})) * sin(radians(l.latitude))
        )) < ${radiusKm}
      ORDER BY distance_km ASC
      LIMIT 20;
    `;
  }
}
