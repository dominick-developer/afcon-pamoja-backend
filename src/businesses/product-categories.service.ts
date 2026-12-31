// @ts-nocheck
import { Inject,  BadRequestException, Injectable, NotFoundException  } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class ProductCategoriesService {
    constructor(@Inject(PrismaService) private readonly prisma: any) { }

    private async assertOwner(userId: string, businessId: string) {
        const biz = await this.prisma.business.findUnique({ where: { id: businessId } });
        if (!biz || biz.ownerId !== userId) throw new NotFoundException('Business not found');
    }

    async list(userId: string, businessId: string) {
        await this.assertOwner(userId, businessId);
        const items = await this.prisma.productCategory.findMany({
            where: { OR: [{ businessId }, { businessId: null }] },
            include: { _count: { select: { products: true } } },
            orderBy: { name: 'asc' },
        });
        return items.map((c) => ({
            id: c.id,
            name: c.name,
            imageUrl: c.imageUrl ?? null,
            isGlobal: c.businessId === null,
            productCount: c._count.products,
        }));
    }

    async create(userId: string, businessId: string, dto: any) {
        await this.assertOwner(userId, businessId);
        if (!dto.name) throw new BadRequestException('Category name is required');
        return this.prisma.productCategory.create({
            data: {
                businessId,
                name: dto.name,
                imageUrl: dto.imageUrl ?? null,
            },
        });
    }

    async update(userId: string, businessId: string, id: string, dto: any) {
        await this.assertOwner(userId, businessId);
        const cat = await this.prisma.productCategory.findFirst({
            where: { id, businessId },
        });
        if (!cat) throw new NotFoundException('Category not found (or is a MAVO global category)');
        return this.prisma.productCategory.update({
            where: { id },
            data: { name: dto.name ?? cat.name, imageUrl: dto.imageUrl ?? cat.imageUrl },
        });
    }

    async delete(userId: string, businessId: string, id: string) {
        await this.assertOwner(userId, businessId);
        const cat = await this.prisma.productCategory.findFirst({
            where: { id, businessId },
            include: { _count: { select: { products: true } } },
        });
        if (!cat) throw new NotFoundException('Category not found');
        if (cat._count.products > 0) {
            throw new BadRequestException(
                `Cannot delete: ${cat._count.products} product(s) still use this category`,
            );
        }
        await this.prisma.productCategory.delete({ where: { id } });
        return { deleted: true };
    }
}