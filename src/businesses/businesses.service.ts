import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { RegisterBusinessDto } from './dto/register-business.dto';

@Injectable()
export class BusinessesService {
  constructor(private readonly prisma: PrismaService) {}

  listCategories() {
    return this.prisma.businessCategory.findMany({
      where: { parentId: null },
      orderBy: { sortOrder: 'asc' },
      include: { children: true },
    });
  }

  // Public listing — only VERIFIED (Section 21 rule 4)
  async listPublic(query: { countryId?: string; categoryId?: string; search?: string }) {
    const where: any = { status: 'VERIFIED' };
    if (query.countryId) where.countryId = query.countryId;
    if (query.categoryId) where.categoryLinks = { some: { categoryId: query.categoryId } };
    if (query.search) where.name = { contains: query.search, mode: 'insensitive' };

    return this.prisma.business.findMany({
      where,
      orderBy: { name: 'asc' },
      include: {
        profile: true,
        country: { select: { isoCode: true, name: true } },
        categoryLinks: { include: { category: true } },
        locations: { include: { location: true } },
      },
    });
  }

  async getPublic(id: string) {
    const b = await this.prisma.business.findUnique({
      where: { id },
      include: {
        profile: true,
        country: true,
        categoryLinks: { include: { category: true } },
        locations: { include: { location: true } },
        hours: { orderBy: { dayOfWeek: 'asc' } },
        reviews: { where: { status: 'published' }, orderBy: { createdAt: 'desc' }, take: 20 },
      },
    });
    if (!b) throw new NotFoundException('Business not found');
    if (b.status !== 'VERIFIED') {
      throw new ForbiddenException('Business not verified');
    }
    return b;
  }

  async register(userId: string, dto: RegisterBusinessDto) {
    const country = await this.prisma.country.findUnique({ where: { isoCode: dto.countryCode } });
    if (!country) throw new BadRequestException('Invalid country');

    return this.prisma.business.create({
      data: {
        ownerId: userId,
        countryId: country.id,
        name: dto.name,
        registrationNumber: dto.registrationNumber,
        status: 'PENDING',
        profile: {
          create: { description: dto.description, phone: dto.phone, email: dto.email },
        },
      },
      include: { profile: true },
    });
  }

  async getMine(userId: string) {
    return this.prisma.business.findMany({
      where: { ownerId: userId },
      include: { profile: true, verifications: true },
    });
  }

  async submitVerification(userId: string, businessId: string, documentType: string, documentReference: string) {
    const biz = await this.prisma.business.findUnique({ where: { id: businessId } });
    if (!biz) throw new NotFoundException('Business not found');
    if (biz.ownerId !== userId) throw new ForbiddenException('Not your business');

    return this.prisma.businessVerification.create({
      data: { businessId, documentType, documentReference, status: 'pending' },
    });
  }

  async addReview(userId: string, businessId: string, rating: number, comment?: string) {
    if (rating < 1 || rating > 5) throw new BadRequestException('Rating must be 1-5');
    const biz = await this.prisma.business.findUnique({ where: { id: businessId } });
    if (!biz || biz.status !== 'VERIFIED') throw new NotFoundException('Business not found or not verified');

    return this.prisma.businessReview.upsert({
      where: { businessId_userId: { businessId, userId } },
      update: { rating, comment },
      create: { businessId, userId, rating, comment },
    });
  }
}
