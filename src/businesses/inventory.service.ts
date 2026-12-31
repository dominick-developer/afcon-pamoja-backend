import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class InventoryService {
    constructor(private readonly prisma: PrismaService) { }

    private async assertOwner(userId: string, businessId: string) {
        const biz = await this.prisma.business.findUnique({ where: { id: businessId } });
        if (!biz || biz.ownerId !== userId) throw new NotFoundException('Business not found');
    }

    async summary(userId: string, businessId: string) {
        await this.assertOwner(userId, businessId);
        const inv = await this.prisma.inventory.findMany({
            where: { variant: { product: { businessId } } },
            include: {
                variant: {
                    include: {
                        product: { select: { name: true, costPriceMinor: true } },
                    },
                },
            },
        });
        const totalItems = inv.length;
        const totalValue = inv.reduce(
            (s, i) => s + Number(i.variant.product.costPriceMinor ?? 0) * i.quantity,
            0,
        );
        const lowStock = inv.filter((i) => i.quantity > 0 && i.quantity < 10).length;
        const outOfStock = inv.filter((i) => i.quantity === 0).length;
        return {
            totalItems,
            totalValueMinor: totalValue.toString(),
            lowStock,
            outOfStock,
        };
    }

    async list(userId: string, businessId: string, q: any) {
        await this.assertOwner(userId, businessId);
        const where: any = { variant: { product: { businessId } } };
        if (q.stockStatus === 'LOW') where.quantity = { gt: 0, lt: 10 };
        if (q.stockStatus === 'OUT') where.quantity = 0;
        if (q.stockStatus === 'IN') where.quantity = { gte: 10 };

        const items = await this.prisma.inventory.findMany({
            where,
            include: {
                variant: {
                    include: {
                        product: { select: { id: true, name: true, sku: true, status: true } },
                    },
                },
            },
            orderBy: { quantity: 'asc' },
        });
        return items.map((i) => ({
            variantId: i.variantId,
            productId: i.variant.product.id,
            productName: i.variant.product.name,
            sku: i.variant.sku ?? i.variant.product.sku,
            quantity: i.quantity,
            reservedQuantity: i.reservedQuantity,
            available: i.quantity - i.reservedQuantity,
            priceMinor: i.variant.priceMinor.toString(),
            stockStatus: i.quantity === 0 ? 'OUT' : i.quantity < 10 ? 'LOW' : 'IN',
        }));
    }

    // Manual adjustment (restock, correction, damage, return)
    async adjust(userId: string, businessId: string, dto: any) {
        await this.assertOwner(userId, businessId);
        if (!dto.variantId) throw new BadRequestException('variantId required');
        if (dto.quantity === undefined || dto.quantity === 0) {
            throw new BadRequestException('Non-zero quantity required');
        }
        const validTypes = ['RESTOCK', 'ADJUSTMENT', 'RETURN', 'DAMAGED', 'CORRECTION', 'TRANSFER'];
        if (!validTypes.includes(dto.type)) {
            throw new BadRequestException('Invalid adjustment type');
        }

        const variant = await this.prisma.productVariant.findFirst({
            where: { id: dto.variantId, product: { businessId } },
            include: { inventory: true, product: true },
        });
        if (!variant || !variant.inventory) throw new NotFoundException('Variant not found');

        const newQty = variant.inventory.quantity + dto.quantity;
        if (newQty < 0 && !variant.product.allowBackorders) {
            throw new BadRequestException('Insufficient stock (backorders not allowed)');
        }

        const updated = await this.prisma.inventory.update({
            where: { id: variant.inventory.id },
            data: { quantity: newQty },
        });
        await this.prisma.inventoryMovement.create({
            data: {
                variantId: variant.id,
                type: dto.type,
                quantity: dto.quantity,
                reason: dto.reason ?? null,
                referenceType: 'MANUAL',
                performedBy: userId,
            },
        });
        return { variantId: variant.id, newQuantity: updated.quantity };
    }

    async movements(userId: string, businessId: string, variantId?: string) {
        await this.assertOwner(userId, businessId);
        const where: any = { variant: { product: { businessId } } };
        if (variantId) where.variantId = variantId;
        const items = await this.prisma.inventoryMovement.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            take: 100,
            include: {
                variant: {
                    include: { product: { select: { name: true } } },
                },
            },
        });
        return items.map((m) => ({
            id: m.id,
            variantId: m.variantId,
            productName: m.variant.product.name,
            type: m.type,
            quantity: m.quantity,
            reason: m.reason,
            referenceType: m.referenceType,
            createdAt: m.createdAt,
        }));
    }

    async lowStock(userId: string, businessId: string) {
        await this.assertOwner(userId, businessId);
        return this.list(userId, businessId, { stockStatus: 'LOW' });
    }
}