import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
    PENDING: ['CONFIRMED', 'REJECTED', 'CANCELLED'],
    CONFIRMED: ['PROCESSING', 'CANCELLED'],
    PROCESSING: ['READY', 'CANCELLED'],
    READY: ['DISPATCHED', 'COMPLETED', 'CANCELLED'],
    DISPATCHED: ['IN_DELIVERY', 'COMPLETED', 'CANCELLED'],
    IN_DELIVERY: ['COMPLETED', 'CANCELLED'],
    SHIPPED: ['IN_DELIVERY', 'COMPLETED', 'CANCELLED'], // legacy
    DELIVERED: ['RETURN_REQUESTED'],
    COMPLETED: ['RETURN_REQUESTED'],
    RETURN_REQUESTED: ['RETURN_APPROVED', 'COMPLETED'],
    RETURN_APPROVED: ['RETURNED'],
    RETURNED: ['REFUND_PENDING'],
    REFUND_PENDING: ['REFUNDED'],
};

@Injectable()
export class OrdersService {
    constructor(private readonly prisma: PrismaService) { }

    private async assertOwner(userId: string, businessId: string) {
        const biz = await this.prisma.business.findUnique({ where: { id: businessId } });
        if (!biz || biz.ownerId !== userId) throw new NotFoundException('Business not found');
        return biz;
    }

    // ─── LIST + COUNTS ───
    async list(userId: string, businessId: string, q: any) {
        const page = Math.max(1, parseInt(q?.page ?? '1', 10) || 1);
        const limit = Math.max(1, Math.min(parseInt(q?.limit ?? '20', 10) || 20, 100));
        const emptyCounts = {
            pending: 0,
            confirmed: 0,
            processing: 0,
            ready: 0,
            dispatched: 0,
            inDelivery: 0,
            completed: 0,
            cancelled: 0,
            rejected: 0,
        };

        let resolvedId = businessId?.trim() ?? '';
        try {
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
        } catch {
            return { total: 0, page, limit, counts: emptyCounts, items: [] };
        }

        if (!resolvedId) {
            return { total: 0, page, limit, counts: emptyCounts, items: [] };
        }

        const counts = await this.statusCounts(resolvedId);
        const statusFilter = q?.status ? String(q.status).trim().toUpperCase() : '';

        try {
            const where: any = { businessId: resolvedId };
            if (statusFilter && statusFilter !== 'ALL') {
                where.status = statusFilter;
            }
            const [total, items] = await Promise.all([
                this.prisma.order.count({ where }),
                this.prisma.order.findMany({
                    where,
                    orderBy: { createdAt: 'desc' },
                    skip: (page - 1) * limit,
                    take: limit,
                    include: {
                        user: { include: { profile: true } },
                        items: { include: { variant: { include: { product: true } } } },
                    },
                }),
            ]);
            return {
                total,
                page,
                limit,
                counts,
                items: items.map((o) => this.serialize(o)),
            };
        } catch (err) {
            console.error('[OrdersService.list] fallback:', err);
            try {
                const rows = await this.prisma.order.findMany({
                    where: { businessId: resolvedId },
                    orderBy: { createdAt: 'desc' },
                    skip: (page - 1) * limit,
                    take: limit,
                    select: {
                        id: true,
                        userId: true,
                        businessId: true,
                        totalMinor: true,
                        currencyCode: true,
                        status: true,
                        createdAt: true,
                        updatedAt: true,
                    },
                });
                const filtered = statusFilter && statusFilter !== 'ALL'
                    ? rows.filter((r) => String(r.status).toUpperCase() === statusFilter)
                    : rows;
                return {
                    total: filtered.length,
                    page,
                    limit,
                    counts,
                    items: filtered.map((o) => this.serialize(o)),
                };
            } catch {
                return { total: 0, page, limit, counts, items: [] };
            }
        }
    }

    async statusCounts(businessId: string) {
        const counts = {
            pending: 0,
            confirmed: 0,
            processing: 0,
            ready: 0,
            dispatched: 0,
            inDelivery: 0,
            completed: 0,
            cancelled: 0,
            rejected: 0,
        };
        try {
            const rows = await this.prisma.order.findMany({
                where: { businessId },
                select: { status: true },
            });
            for (const r of rows) {
                const s = String(r.status ?? '').toUpperCase();
                if (s === 'PENDING') counts.pending++;
                else if (s === 'CONFIRMED') counts.confirmed++;
                else if (s === 'PROCESSING') counts.processing++;
                else if (s === 'READY') counts.ready++;
                else if (s === 'DISPATCHED') counts.dispatched++;
                else if (s === 'IN_DELIVERY') counts.inDelivery++;
                else if (s === 'DELIVERED' || s === 'COMPLETED') counts.completed++;
                else if (s === 'CANCELLED') counts.cancelled++;
                else if (s === 'REJECTED') counts.rejected++;
            }
        } catch (err) {
            console.error('[OrdersService.statusCounts] fallback:', err);
        }
        return counts;
    }

    // ─── GET ONE ───
    async getOne(userId: string, businessId: string, id: string) {
        await this.assertOwner(userId, businessId);
        const o = await this.prisma.order.findFirst({
            where: { id, businessId },
            include: {
                user: { include: { profile: true } },
                items: { include: { variant: { include: { product: true } } } },
                statusHistory: { orderBy: { createdAt: 'desc' } },
                approvals: { orderBy: { createdAt: 'desc' } },
            },
        });
        if (!o) throw new NotFoundException('Order not found');
        return this.serialize(o, true);
    }

    // ─── CONFIRM (business approval) ───
    async confirm(userId: string, businessId: string, id: string) {
        await this.assertOwner(userId, businessId);
        const o = await this.prisma.order.findFirst({
            where: { id, businessId },
            include: {
                items: { include: { variant: { include: { inventory: true, product: true } } } },
            },
        });
        if (!o) throw new NotFoundException('Order not found');
        if (o.status !== 'PENDING') throw new BadRequestException('Order is not pending');

        // Verify stock
        for (const item of o.items) {
            const inv = item.variant.inventory;
            const available = inv ? inv.quantity - inv.reservedQuantity : 0;
            if (available < item.quantity && !item.variant.product.allowBackorders) {
                throw new BadRequestException(
                    `Insufficient stock for ${item.variant.product.name} (available: ${available})`,
                );
            }
        }

        // Reserve stock
        for (const item of o.items) {
            if (item.variant.inventory) {
                await this.prisma.inventory.update({
                    where: { id: item.variant.inventory.id },
                    data: { reservedQuantity: item.variant.inventory.reservedQuantity + item.quantity },
                });
            }
        }

        const updated = await this.prisma.order.update({
            where: { id },
            data: { status: 'CONFIRMED', confirmedBy: userId, confirmedAt: new Date() },
            include: {
                user: { include: { profile: true } },
                items: { include: { variant: { include: { product: true } } } },
            },
        });

        await Promise.all([
            this.prisma.orderStatusHistory.create({
                data: { orderId: id, fromStatus: 'PENDING', toStatus: 'CONFIRMED', changedBy: userId },
            }),
            this.prisma.orderApproval.create({
                data: { orderId: id, reviewedBy: userId, decision: 'CONFIRMED' },
            }),
        ]);

        await this.notifyCustomer(o.userId, 'Order Confirmed',
            `Your order #${o.orderNumber} has been confirmed.`);

        return this.serialize(updated, true);
    }

    // ─── REJECT (business decision, requires reason) ───
    async reject(userId: string, businessId: string, id: string, reason: string) {
        await this.assertOwner(userId, businessId);
        if (!reason || reason.trim().length < 5) {
            throw new BadRequestException('Rejection reason required (min 5 characters)');
        }
        const o = await this.prisma.order.findFirst({ where: { id, businessId } });
        if (!o) throw new NotFoundException();
        if (o.status !== 'PENDING') throw new BadRequestException('Order is not pending');

        const updated = await this.prisma.order.update({
            where: { id },
            data: {
                status: 'REJECTED',
                rejectedBy: userId,
                rejectedAt: new Date(),
                rejectionReason: reason,
            },
            include: {
                user: { include: { profile: true } },
                items: { include: { variant: { include: { product: true } } } },
            },
        });

        await Promise.all([
            this.prisma.orderStatusHistory.create({
                data: { orderId: id, fromStatus: 'PENDING', toStatus: 'REJECTED', changedBy: userId, note: reason },
            }),
            this.prisma.orderApproval.create({
                data: { orderId: id, reviewedBy: userId, decision: 'REJECTED', decisionReason: reason },
            }),
        ]);

        await this.notifyCustomer(o.userId, 'Order Rejected',
            `Your order #${o.orderNumber} was rejected: ${reason}`);

        return this.serialize(updated, true);
    }

    // ─── SET FULFILLMENT ───
    async setFulfillment(userId: string, businessId: string, id: string, dto: any) {
        await this.assertOwner(userId, businessId);
        const validTypes = ['CUSTOMER_PICKUP', 'BUSINESS_DELIVERY', 'MAVO_PROVIDER'];
        if (!validTypes.includes(dto.type)) {
            throw new BadRequestException('Invalid fulfillment type');
        }
        const o = await this.prisma.order.findFirst({ where: { id, businessId } });
        if (!o) throw new NotFoundException();
        if (['CANCELLED', 'REJECTED', 'COMPLETED', 'DELIVERED', 'REFUNDED'].includes(o.status)) {
            throw new BadRequestException('Cannot change fulfillment in current status');
        }

        const data: any = { fulfillmentType: dto.type };

        if (dto.type === 'BUSINESS_DELIVERY') {
            if (!dto.deliveryAddress || String(dto.deliveryAddress).trim().length < 5) {
                throw new BadRequestException('Delivery address required for business delivery');
            }
            data.deliveryAddress = dto.deliveryAddress;
            data.driverId = dto.driverId ?? null;
            data.deliveryTrackingRef = dto.deliveryTrackingRef ?? null;
            if (dto.deliveryFeeMinor !== undefined) {
                data.deliveryMinor = BigInt(dto.deliveryFeeMinor);
                data.totalMinor = o.subtotalMinor + BigInt(dto.deliveryFeeMinor);
            }
        } else if (dto.type === 'MAVO_PROVIDER') {
            if (!dto.deliveryAddress || String(dto.deliveryAddress).trim().length < 5) {
                throw new BadRequestException('Delivery address required for MAVO Provider delivery');
            }
            data.deliveryAddress = dto.deliveryAddress;
            data.providerId = dto.providerId ?? null;
            data.deliveryTrackingRef = dto.deliveryTrackingRef ?? null;
        } else {
            // CUSTOMER_PICKUP
            data.deliveryAddress = null;
            // Generate 6-digit pickup code
            const code = Math.floor(100000 + Math.random() * 900000).toString();
            data.pickupCode = dto.pickupCode ?? code;
        }

        const updated = await this.prisma.order.update({
            where: { id },
            data,
            include: {
                user: { include: { profile: true } },
                items: { include: { variant: { include: { product: true } } } },
            },
        });

        await this.prisma.orderStatusHistory.create({
            data: {
                orderId: id, fromStatus: o.status, toStatus: o.status,
                changedBy: userId,
                note: `Fulfillment: ${dto.type}` + (data.pickupCode ? ` (pickup code: ${data.pickupCode})` : ''),
            },
        });

        // Notify customer if delivery fee changed
        if (data.totalMinor && data.totalMinor !== o.totalMinor) {
            await this.notifyCustomer(o.userId, 'Order Updated',
                `Order #${o.orderNumber} total updated to ${o.currencyCode} ${Number(data.totalMinor) / 100}`);
        }

        return this.serialize(updated, true);
    }

    // ─── UPDATE STATUS (with transition validation) ───
    async updateStatus(userId: string, businessId: string, id: string, newStatus: string, note?: string) {
        await this.assertOwner(userId, businessId);
        const o = await this.prisma.order.findFirst({ where: { id, businessId } });
        if (!o) throw new NotFoundException('Order not found');

        const allowed = ALLOWED_TRANSITIONS[o.status] ?? [];
        if (!allowed.includes(newStatus)) {
            throw new BadRequestException(
                `Cannot transition from ${o.status} to ${newStatus}. Allowed: ${allowed.join(', ') || 'none'}`,
            );
        }

        const data: any = { status: newStatus };
        if (newStatus === 'COMPLETED' || newStatus === 'DELIVERED') {
            data.completedAt = new Date();
            // Release reserved stock and deduct
            const items = await this.prisma.orderItem.findMany({
                where: { orderId: id },
                include: { variant: { include: { inventory: true } } },
            });
            for (const it of items) {
                if (it.variant.inventory) {
                    await this.prisma.inventory.update({
                        where: { id: it.variant.inventory.id },
                        data: {
                            quantity: Math.max(0, it.variant.inventory.quantity - it.quantity),
                            reservedQuantity: Math.max(0, it.variant.inventory.reservedQuantity - it.quantity),
                        },
                    });
                    await this.prisma.inventoryMovement.create({
                        data: {
                            variantId: it.variantId,
                            type: 'SALE',
                            quantity: -it.quantity,
                            referenceType: 'ORDER',
                            referenceId: id,
                            performedBy: userId,
                        },
                    });
                }
            }
            await this.notifyCustomer(o.userId, 'Order Completed',
                `Your order #${o.orderNumber} has been completed.`);
        }

        if (newStatus === 'IN_DELIVERY' && !o.fulfillmentType) {
            throw new BadRequestException('Select fulfillment method before dispatching');
        }

        const updated = await this.prisma.order.update({
            where: { id },
            data,
            include: {
                user: { include: { profile: true } },
                items: { include: { variant: { include: { product: true } } } },
            },
        });

        await this.prisma.orderStatusHistory.create({
            data: { orderId: id, fromStatus: o.status, toStatus: newStatus, changedBy: userId, note },
        });

        return this.serialize(updated, true);
    }

    // ─── TIMELINE ───
    async timeline(userId: string, businessId: string, id: string) {
        await this.assertOwner(userId, businessId);
        return this.prisma.orderStatusHistory.findMany({
            where: { orderId: id },
            orderBy: { createdAt: 'desc' },
        });
    }

    // ─── SOURCE ANALYTICS ───
    async sourceAnalytics(userId: string, businessId: string) {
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
            if (!resolvedId) return [];
            const orders = await this.prisma.order.findMany({
                where: { businessId: resolvedId },
                select: { totalMinor: true, sourceChannel: true },
            });
            const map = new Map<string, { channel: string; orders: number; revenueMinor: number }>();
            for (const o of orders) {
                const ch = String((o as any).sourceChannel ?? 'MAVO_FAN');
                const cur = map.get(ch) ?? { channel: ch, orders: 0, revenueMinor: 0 };
                cur.orders += 1;
                cur.revenueMinor += Number(o.totalMinor ?? 0);
                map.set(ch, cur);
            }
            return Array.from(map.values()).map((x) => ({
                channel: x.channel,
                orders: x.orders,
                revenueMinor: String(x.revenueMinor),
            }));
        } catch (err) {
            console.error('[OrdersService.sourceAnalytics] fallback:', err);
            return [];
        }
    }

    // ─── HELPERS ───
    private async notifyCustomer(userId: string, title: string, body: string) {
        try {
            await this.prisma.notification.create({
                data: { userId, type: 'ORDER', title, body },
            });
        } catch { }
    }

    private serialize(o: any, detailed = false) {
        return {
            id: o.id,
            orderNumber: o.orderNumber,
            customerName: o.user?.profile?.fullName ?? o.user?.email ?? 'Customer',
            customerEmail: o.user?.email,
            customerPhone: o.user?.profile?.phone,
            currencyCode: o.currencyCode,
            subtotalMinor: o.subtotalMinor.toString(),
            deliveryMinor: o.deliveryMinor.toString(),
            totalMinor: o.totalMinor.toString(),
            status: o.status,
            paymentStatus: o.paymentStatus ?? 'PENDING',
            sourceChannel: o.sourceChannel ?? 'MAVO_FAN',
            sourceReference: o.sourceReference,
            fulfillmentType: o.fulfillmentType,
            deliveryAddress: o.deliveryAddress,
            deliveryTrackingRef: o.deliveryTrackingRef,
            pickupCode: o.pickupCode,
            providerId: o.providerId,
            driverId: o.driverId,
            confirmedBy: o.confirmedBy,
            confirmedAt: o.confirmedAt,
            rejectedBy: o.rejectedBy,
            rejectedAt: o.rejectedAt,
            rejectionReason: o.rejectionReason,
            completedAt: o.completedAt,
            createdAt: o.createdAt,
            updatedAt: o.updatedAt,
            items: (o.items ?? []).map((i: any) => ({
                id: i.id,
                variantId: i.variantId,
                productName: i.variant?.product?.name ?? 'Product',
                quantity: i.quantity,
                unitPriceMinor: i.unitPriceMinor.toString(),
                subtotalMinor: i.subtotalMinor.toString(),
            })),
            statusHistory: detailed
                ? (o.statusHistory ?? []).map((h: any) => ({
                    id: h.id,
                    fromStatus: h.fromStatus,
                    toStatus: h.toStatus,
                    note: h.note,
                    changedBy: h.changedBy,
                    createdAt: h.createdAt,
                }))
                : undefined,
            approvals: detailed
                ? (o.approvals ?? []).map((a: any) => ({
                    id: a.id,
                    decision: a.decision,
                    decisionReason: a.decisionReason,
                    reviewNotes: a.reviewNotes,
                    reviewedBy: a.reviewedBy,
                    createdAt: a.createdAt,
                }))
                : undefined,
        };
    }
}