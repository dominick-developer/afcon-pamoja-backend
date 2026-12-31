import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { RegisterBusinessDto } from './dto/register-business.dto';
import { UpdateBusinessDto } from './dto/update-business.dto';

@Injectable()
export class BusinessesService {
  constructor(private readonly prisma: PrismaService) { }

  async updateBusiness(
    userId: string,
    businessId: string,
    dto: UpdateBusinessDto,
  ) {
    const biz = await this.prisma.business.findUnique({
      where: { id: businessId },
      include: { verifications: true },
    });
    if (!biz) throw new NotFoundException('Business not found');
    if (biz.ownerId !== userId)
      throw new ForbiddenException('Not your business');
    // Business inaweza ku-edit isipokuwa status === VERIFIED
    if (biz.status === 'VERIFIED') {
      throw new ForbiddenException(
        'Cannot edit business after verification approved',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      // Core fields
      if (
        dto.name ||
        dto.registrationNumber !== undefined ||
        dto.providerType !== undefined
      ) {
        await tx.business.update({
          where: { id: businessId },
          data: {
            ...(dto.name ? { name: dto.name } : {}),
            ...(dto.registrationNumber !== undefined
              ? { registrationNumber: dto.registrationNumber || null }
              : {}),
            ...(dto.providerType !== undefined
              ? { providerType: dto.providerType }
              : {}),
          },
        });
      }

      // Profile fields
      if (
        dto.description !== undefined ||
        dto.phone !== undefined ||
        dto.email !== undefined ||
        dto.logoUrl !== undefined ||
        dto.coverUrl !== undefined ||
        dto.providerDetails !== undefined
      ) {
        await tx.businessProfile.upsert({
          where: { businessId },
          update: {
            ...(dto.description !== undefined
              ? { description: dto.description }
              : {}),
            ...(dto.logoUrl !== undefined ? { logoUrl: dto.logoUrl } : {}),
            ...(dto.coverUrl !== undefined ? { coverUrl: dto.coverUrl } : {}),
            ...(dto.providerDetails !== undefined
              ? { providerDetails: dto.providerDetails as any }
              : {}),
          },
          create: {
            businessId,
            description: dto.description ?? null,
            logoUrl: dto.logoUrl ?? null,
            coverUrl: dto.coverUrl ?? null,
            providerDetails: (dto.providerDetails ?? {}) as any,
          },
        });
      }

      // Contact fields
      if (dto.contact) {
        await tx.businessProfile.upsert({
          where: { businessId },
          update: {
            phone: dto.contact.phone ?? null,
            email: dto.contact.email ?? null,
            website: dto.contact.website ?? null,
          },
          create: {
            businessId,
            phone: dto.contact.phone ?? null,
            email: dto.contact.email ?? null,
            website: dto.contact.website ?? null,
          },
        });
      }

      // Categories
      if (dto.categoryIds) {
        const categories = await tx.businessCategory.findMany({
          where: { id: { in: dto.categoryIds } },
          select: { id: true },
        });
        const valid = new Set(categories.map((c) => c.id));
        const invalid = dto.categoryIds.filter((id: string) => !valid.has(id));
        if (invalid.length) {
          throw new BadRequestException(
            `Invalid category ids: ${invalid.join(', ')}`,
          );
        }
        await tx.businessCategoryLink.deleteMany({ where: { businessId } });
        if (dto.categoryIds.length) {
          await tx.businessCategoryLink.createMany({
            data: dto.categoryIds.map((categoryId: string) => ({
              businessId,
              categoryId,
            })),
          });
        }
      }

      // Location
      if (dto.location) {
        await tx.businessLocation.deleteMany({ where: { businessId } });
        const loc = await tx.location.create({
          data: {
            countryId: dto.location.countryId,
            cityId: dto.location.cityId ?? null,
            name: `${dto.name ?? biz.name} - Main`,
            address: dto.location.address,
            latitude: dto.location.latitude ?? null,
            longitude: dto.location.longitude ?? null,
          },
        });
        await tx.businessLocation.create({
          data: {
            businessId,
            locationId: loc.id,
            address: dto.location.address,
            isPrimary: true,
          },
        });
      }

      // Opening hours
      if (dto.hours) {
        await tx.businessHour.deleteMany({ where: { businessId } });
        if (dto.hours.length) {
          await tx.businessHour.createMany({
            data: dto.hours.map(
              (h: {
                dayOfWeek: number;
                openingTime: string;
                closingTime: string;
              }) => ({
                businessId,
                dayOfWeek: h.dayOfWeek,
                openingTime: h.openingTime,
                closingTime: h.closingTime,
              }),
            ),
          });
        }
      }
    });

    return this.getMine(userId);
  }

  async submitForReview(userId: string, businessId: string) {
    const biz = await this.prisma.business.findUnique({
      where: { id: businessId },
      include: { verifications: true },
    });
    if (!biz) throw new NotFoundException('Business not found');
    if (biz.ownerId !== userId)
      throw new ForbiddenException('Not your business');

    if (biz.verifications.length === 0) {
      throw new BadRequestException(
        'At least one verification document is required before submitting',
      );
    }

    // Business is already PENDING by default. No status change needed.
    return { success: true, submittedAt: new Date() };
  }

  listCategories() {
    return this.prisma.businessCategory.findMany({
      where: { parentId: null },
      orderBy: { sortOrder: 'asc' },
      include: { children: true },
    });
  }

  // Public listing — only VERIFIED
  async listPublic(query: {
    countryId?: string;
    categoryId?: string;
    search?: string;
  }) {
    const where: any = { status: 'VERIFIED' };
    if (query.countryId) where.countryId = query.countryId;
    if (query.categoryId)
      where.categoryLinks = { some: { categoryId: query.categoryId } };
    if (query.search)
      where.name = { contains: query.search, mode: 'insensitive' };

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
        reviews: {
          where: { status: 'published' },
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
      },
    });
    if (!b) throw new NotFoundException('Business not found');

    // Preview mode: PENDING businesses can be viewed with isPreview flag
    // Frontend inaonyesha "This business is not yet verified" banner
    const isPreview = b.status !== 'VERIFIED';

    return {
      ...b,
      isPreview,
    };
  }

async register(userId: string, dto: RegisterBusinessDto) {
  const country = await this.prisma.country.findUnique({
    where: { isoCode: dto.countryCode },
  });
  if (!country) throw new BadRequestException('Invalid country')
  const business = await this.prisma.business.create({
    data: {
      ownerId: userId,
      countryId: country.id,
      name: dto.name,
      registrationNumber: dto.registrationNumber,
    },
    include: { profile: true, verifications: true },
  });

  // Kama categoryIds zimetumwa — validate na link
  if (dto.categoryIds?.length) {
    const categories = await this.prisma.businessCategory.findMany({
      where: { id: { in: dto.categoryIds } },
      select: { id: true },
    });
    const valid = new Set(categories.map((c) => c.id));
    const invalid = dto.categoryIds.filter((id) => !valid.has(id));
    if (invalid.length) {
      throw new BadRequestException(
        `Invalid category ids: ${invalid.join(', ')}`,
      );
    }
    await this.prisma.businessCategoryLink.createMany({
      data: dto.categoryIds.map((categoryId) => ({
        businessId: business.id,
        categoryId,
      })),
    });
  }

  return this.getMine(userId); // au return business
}
  async getMine(userId: string) {
    try {
      return await this.prisma.business.findMany({
        where: { ownerId: userId },
        include: { profile: true, verifications: true },
      });
    } catch (err) {
      console.error('[BusinessesService.getMine] fallback triggered:', err);
      return this.prisma.business.findMany({
        where: { ownerId: userId },
        select: {
          id: true,
          ownerId: true,
          countryId: true,
          name: true,
          registrationNumber: true,
          status: true,
          createdAt: true,
          updatedAt: true,
        },
      });
    }
  }
  async getPrimaryForOwner(userId: string) {
    const biz = await this.prisma.business.findFirst({
      where: { ownerId: userId },
      include: { profile: true, verifications: true },
      orderBy: { createdAt: 'asc' },
    });
    if (!biz) throw new NotFoundException('Business not found');
    return biz;
  }
  async submitVerification(
    userId: string,
    businessId: string,
    documentType: string,
    documentReference: string,
  ) {
    const biz = await this.prisma.business.findUnique({
      where: { id: businessId },
    });
    if (!biz) throw new NotFoundException('Business not found');
    if (biz.ownerId !== userId)
      throw new ForbiddenException('Not your business');

    return this.prisma.businessVerification.create({
      data: { businessId, documentType, documentReference, status: 'pending' },
    });
  }

  async addReview(
    userId: string,
    businessId: string,
    rating: number,
    comment?: string,
  ) {
    if (rating < 1 || rating > 5)
      throw new BadRequestException('Rating must be 1-5');
    const biz = await this.prisma.business.findUnique({
      where: { id: businessId },
    });
    if (!biz || biz.status !== 'VERIFIED')
      throw new NotFoundException('Business not found or not verified');

    return this.prisma.businessReview.upsert({
      where: { businessId_userId: { businessId, userId } },
      update: { rating, comment },
      create: { businessId, userId, rating, comment },
    });
  }
}