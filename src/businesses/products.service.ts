// @ts-nocheck
import { Inject,  BadRequestException, Injectable, NotFoundException  } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class ProductsService {
    constructor(@Inject(PrismaService) private readonly prisma: any) { }

    private async assertOwner(userId: string, businessId: string) {
        const biz = await this.prisma.business.findUnique({ where: { id: businessId } });
        if (!biz || biz.ownerId !== userId) throw new NotFoundException('Business not found');
        return biz;
    }

    // ─── LIST + FILTERS + SEARCH ───
    async list(userId: string, businessId: string, q: any) {
        const page = Math.max(parseInt(q?.page) || 1, 1);
        const limit = Math.min(parseInt(q?.limit) || 20, 100);
        try {
            let resolvedId = businessId?.trim() ?? '';
            if (resolvedId) {
                await this.assertOwner(userId, resolvedId);
            } else {
                const first = await this.prisma.business.findFirst({
                    where: { ownerId: userId },
                    select: { id: true },
                    orderBy: { createdAt: 'asc' },
                });
                resolvedId = first?.id ?? '';
            }
            if (!resolvedId) return { total: 0, page, limit, items: [] };
            const where: any = { businessId: resolvedId };
            if (q?.status && q.status !== 'ALL') where.status = q.status;
            if (q?.categoryId) where.categoryId = q.categoryId;
            if (q?.productType) where.productType = q.productType;
            const [total, items] = await Promise.all([
                this.prisma.product.count({ where }),
                this.prisma.product.findMany({
                    where,
                    orderBy: { createdAt: 'desc' },
                    skip: (page - 1) * limit,
                    take: limit,
                    include: { category: true, variants: { include: { inventory: true } } },
                }),
            ]);
            return { total, page, limit, items: items.map((p) => this.serializeProduct(p)) };
        } catch (err) {
            console.error('[ProductsService.list] fallback:', err);
            return { total: 0, page, limit, items: [] };
        }
    }

    // ─── SUMMARY (cards at top of Products screen) ───
    async summary(userId: string, businessId: string) {
        const zeros = { total: 0, active: 0, draft: 0, outOfStock: 0, lowStock: 0, archived: 0 };
        try {
            let resolvedId = businessId?.trim() ?? '';
            if (resolvedId) {
                await this.assertOwner(userId, resolvedId);
            } else {
                const first = await this.prisma.business.findFirst({
                    where: { ownerId: userId },
                    select: { id: true },
                    orderBy: { createdAt: 'asc' },
                });
                resolvedId = first?.id ?? '';
            }
            if (!resolvedId) return zeros;
            const rows = await this.prisma.product.findMany({
                where: { businessId: resolvedId },
                select: { status: true },
            });
            let active = 0, draft = 0, archived = 0;
            for (const r of rows) {
                const s = String(r.status ?? '').toUpperCase();
                if (s === 'ACTIVE') active++;
                else if (s === 'DRAFT') draft++;
                else if (s === 'ARCHIVED') archived++;
            }
            return { total: rows.length, active, draft, outOfStock: 0, lowStock: 0, archived };
        } catch (err) {
            console.error('[ProductsService.summary] fallback:', err);
            return zeros;
        }
    }

    // ─── GET ONE ───
    async getOne(userId: string, businessId: string, id: string) {
        await this.assertOwner(userId, businessId);
        const p = await this.prisma.product.findFirst({
            where: { id, businessId },
            include: {
                category: true,
                variants: {
                    include: {
                        inventory: true,
                        movements: { orderBy: { createdAt: 'desc' }, take: 5 },
                    },
                },
            },
        });
        if (!p) throw new NotFoundException('Product not found');
        return this.serializeProduct(p, true);
    }

    // ─── CREATE ───
    async create(userId: string, businessId: string, dto: any) {
        await this.assertOwner(userId, businessId);
        this.validateProductDto(dto);

        // SKU uniqueness
        if (dto.sku) {
            const dup = await this.prisma.product.findFirst({
                where: { businessId, sku: dto.sku },
            });
            if (dup) throw new BadRequestException('SKU already exists for this business');
        }

        // Validate category belongs to this business OR is MAVO global
        if (dto.categoryId) {
            const cat = await this.prisma.productCategory.findUnique({ where: { id: dto.categoryId } });
            if (!cat || (cat.businessId && cat.businessId !== businessId)) {
                throw new BadRequestException('Invalid category');
            }
        }

        const product = await this.prisma.product.create({
            data: {
                businessId,
                categoryId: dto.categoryId ?? null,
                name: dto.name,
                description: dto.description ?? null,
                shortDescription: dto.shortDescription ?? null,
                brand: dto.brand ?? null,
                sku: dto.sku ?? null,
                tags: dto.tags ?? [],
                productType: dto.productType ?? 'PHYSICAL',
                compareAtPriceMinor: dto.compareAtPriceMinor ? BigInt(dto.compareAtPriceMinor) : null,
                costPriceMinor: dto.costPriceMinor ? BigInt(dto.costPriceMinor) : null,
                lowStockThreshold: dto.lowStockThreshold ?? 10,
                allowBackorders: dto.allowBackorders ?? false,
                status: 'DRAFT',
                variants: dto.priceMinor
                    ? {
                        create: {
                            priceMinor: BigInt(dto.priceMinor),
                            currency: dto.currency ?? 'TZS',
                            sku: dto.sku ?? null,
                            inventory: {
                                create: {
                                    quantity: dto.quantity ?? 0,
                                    reservedQuantity: 0,
                                },
                            },
                        },
                    }
                    : undefined,
            },
            include: { category: true, variants: { include: { inventory: true } } },
        });
        return this.serializeProduct(product);
    }

    // ─── UPDATE ───
    async update(userId: string, businessId: string, id: string, dto: any) {
        await this.assertOwner(userId, businessId);
        const existing = await this.prisma.product.findFirst({
            where: { id, businessId },
            include: { variants: { include: { inventory: true } } },
        });
        if (!existing) throw new NotFoundException('Product not found');

        if (dto.sku && dto.sku !== existing.sku) {
            const dup = await this.prisma.product.findFirst({
                where: { businessId, sku: dto.sku, NOT: { id } },
            });
            if (dup) throw new BadRequestException('SKU already exists for this business');
        }

        // Update product base
        const data: any = {};
        ['name', 'description', 'shortDescription', 'brand', 'sku', 'productType',
            'lowStockThreshold', 'allowBackorders', 'categoryId'].forEach((k) => {
                if (dto[k] !== undefined) data[k] = dto[k];
            });
        if (dto.tags !== undefined) data.tags = dto.tags;
        if (dto.compareAtPriceMinor !== undefined) {
            data.compareAtPriceMinor = dto.compareAtPriceMinor ? BigInt(dto.compareAtPriceMinor) : null;
        }
        if (dto.costPriceMinor !== undefined) {
            data.costPriceMinor = dto.costPriceMinor ? BigInt(dto.costPriceMinor) : null;
        }

        const product = await this.prisma.product.update({
            where: { id },
            data,
            include: { category: true, variants: { include: { inventory: true } } },
        });

        // Update default variant price/quantity if provided
        if (existing.variants[0] && (dto.priceMinor !== undefined || dto.quantity !== undefined)) {
            const v = existing.variants[0];
            if (dto.priceMinor !== undefined) {
                await this.prisma.productVariant.update({
                    where: { id: v.id },
                    data: { priceMinor: BigInt(dto.priceMinor), currency: dto.currency ?? v.currency },
                });
            }
            if (dto.quantity !== undefined && v.inventory) {
                const diff = dto.quantity - v.inventory.quantity;
                if (diff !== 0) {
                    await this.prisma.inventory.update({
                        where: { id: v.inventory.id },
                        data: { quantity: dto.quantity },
                    });
                    await this.prisma.inventoryMovement.create({
                        data: {
                            variantId: v.id,
                            type: 'ADJUSTMENT',
                            quantity: diff,
                            reason: 'Manual adjustment via product edit',
                            performedBy: userId,
                        },
                    });
                }
            }
        }

        return this.serializeProduct(product);
    }

    // ─── PUBLISH / ARCHIVE ───
    async publish(userId: string, businessId: string, id: string) {
        await this.assertOwner(userId, businessId);
        const p = await this.prisma.product.findFirst({ where: { id, businessId } });
        if (!p) throw new NotFoundException();

        // Validation before publish
        if (!p.name) throw new BadRequestException('Product name is required');
        const hasVariant = await this.prisma.productVariant.count({ where: { productId: id } });
        if (hasVariant === 0) throw new BadRequestException('Product must have at least one price/variant');

        const updated = await this.prisma.product.update({
            where: { id },
            data: { status: 'ACTIVE', publishedAt: new Date() },
            include: { category: true, variants: { include: { inventory: true } } },
        });
        return this.serializeProduct(updated);
    }

    async archive(userId: string, businessId: string, id: string) {
        await this.assertOwner(userId, businessId);
        const p = await this.prisma.product.findFirst({ where: { id, businessId } });
        if (!p) throw new NotFoundException();
        const updated = await this.prisma.product.update({
            where: { id },
            data: { status: 'ARCHIVED' },
            include: { category: true, variants: { include: { inventory: true } } },
        });
        return this.serializeProduct(updated);
    }

    async duplicate(userId: string, businessId: string, id: string) {
        await this.assertOwner(userId, businessId);
        const orig = await this.prisma.product.findFirst({
            where: { id, businessId },
            include: { variants: { include: { inventory: true } } },
        });
        if (!orig) throw new NotFoundException();

        const copy = await this.prisma.product.create({
            data: {
                businessId,
                categoryId: orig.categoryId,
                name: `${orig.name} (Copy)`,
                description: orig.description,
                shortDescription: orig.shortDescription,
                brand: orig.brand,
                sku: orig.sku ? `${orig.sku}-COPY` : null,
                tags: orig.tags,
                productType: orig.productType,
                compareAtPriceMinor: orig.compareAtPriceMinor,
                costPriceMinor: orig.costPriceMinor,
                lowStockThreshold: orig.lowStockThreshold,
                allowBackorders: orig.allowBackorders,
                status: 'DRAFT',
                variants: {
                    create: orig.variants.map((v) => ({
                        priceMinor: v.priceMinor,
                        currency: v.currency,
                        sku: v.sku,
                        inventory: {
                            create: { quantity: 0, reservedQuantity: 0 },
                        },
                    })),
                },
            },
            include: { category: true, variants: { include: { inventory: true } } },
        });
        return this.serializeProduct(copy);
    }

    // ─── DELETE (only if no orders) ───
    async delete(userId: string, businessId: string, id: string) {
        await this.assertOwner(userId, businessId);
        const p = await this.prisma.product.findFirst({ where: { id, businessId } });
        if (!p) throw new NotFoundException();

        // Check order history
        const orderCount = await this.prisma.orderItem.count({
            where: { variant: { productId: id } },
        });
        if (orderCount > 0) {
            throw new BadRequestException(
                'This product has order history. Archive it instead of deleting.',
            );
        }

        await this.prisma.product.delete({ where: { id } });
        return { deleted: true };
    }

    // ─── PRODUCT ANALYTICS ───
    async analytics(userId: string, businessId: string, id: string) {
        await this.assertOwner(userId, businessId);
        const p = await this.prisma.product.findFirst({ where: { id, businessId } });
        if (!p) throw new NotFoundException();

        const items = await this.prisma.orderItem.findMany({
            where: { variant: { productId: id }, order: { status: 'DELIVERED' } },
        });
        const unitsSold = items.reduce((s, i) => s + i.quantity, 0);
        const revenue = items.reduce((s, i) => s + Number(i.subtotalMinor), 0);
        const orders = new Set(items.map((i) => i.orderId)).size;

        return {
            views: p.viewCount,
            orders,
            unitsSold,
            revenueMinor: revenue.toString(),
            conversionRate: p.viewCount > 0 ? (orders / p.viewCount) * 100 : 0,
        };
    }

    // ─── PRIVATE HELPERS ───
    private validateProductDto(dto: any) {
        if (!dto.name || String(dto.name).trim().length < 2) {
            throw new BadRequestException('Product name is required (min 2 chars)');
        }
        if (!dto.productType ||
            !['PHYSICAL', 'SERVICE', 'DIGITAL', 'BOOKABLE'].includes(dto.productType)) {
            throw new BadRequestException('Invalid productType');
        }
        if (dto.priceMinor !== undefined && dto.priceMinor < 0) {
            throw new BadRequestException('Price must be >= 0');
        }
        if (dto.compareAtPriceMinor !== undefined && dto.priceMinor !== undefined &&
            dto.compareAtPriceMinor < dto.priceMinor) {
            throw new BadRequestException('Compare-at price should be >= selling price');
        }
    }

    private serializeProduct(p: any, detailed = false) {
        const variants = (p.variants ?? []).map((v: any) => ({
            id: v.id,
            priceMinor: v.priceMinor?.toString() ?? '0',
            currency: v.currency ?? 'TZS',
            sku: v.sku ?? null,
            quantity: v.inventory?.quantity ?? 0,
            reservedQuantity: v.inventory?.reservedQuantity ?? 0,
            movements: detailed ? v.movements : undefined,
        }));

        const totalStock = variants.reduce((s: number, v: any) => s + v.quantity, 0);
        const minPrice = variants.length > 0
            ? Math.min(...variants.map((v: any) => Number(v.priceMinor)))
            : 0;

        return {
            id: p.id,
            name: p.name,
            description: p.description,
            shortDescription: p.shortDescription,
            brand: p.brand,
            sku: p.sku,
            tags: p.tags,
            productType: p.productType,
            status: p.status,
            category: p.category ? { id: p.category.id, name: p.category.name } : null,
            categoryId: p.categoryId,
            compareAtPriceMinor: p.compareAtPriceMinor?.toString() ?? null,
            costPriceMinor: p.costPriceMinor?.toString() ?? null,
            lowStockThreshold: p.lowStockThreshold,
            allowBackorders: p.allowBackorders,
            viewCount: p.viewCount,
            publishedAt: p.publishedAt,
            createdAt: p.createdAt,
            updatedAt: p.updatedAt,
            variants,
            totalStock,
            minPriceMinor: minPrice.toString(),
            stockStatus: totalStock === 0
                ? 'OUT_OF_STOCK'
                : totalStock < (p.lowStockThreshold ?? 10)
                    ? 'LOW_STOCK'
                    : 'IN_STOCK',
        };
    }
}
