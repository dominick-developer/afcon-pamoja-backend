import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class TourGuidesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: { search?: string; language?: string }) {
    const where: any = { verificationStatus: 'verified' };
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { biography: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.language) {
      where.languages = { has: query.language };
    }
    return this.prisma.tourGuide.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  }

  async getById(id: string) {
    const g = await this.prisma.tourGuide.findUnique({ where: { id } });
    if (!g) throw new NotFoundException('Guide not found');
    return g;
  }
}
