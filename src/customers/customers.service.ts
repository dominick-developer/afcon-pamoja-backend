import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { BusinessesService } from '../businesses/businesses.service';

@Injectable()
export class CustomersService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly businesses: BusinessesService,
    ) { }

    async listForOwner(userId: string) {
        const business = await this.businesses.getPrimaryForOwner(userId);

        const orders = await this.prisma.order.findMany({
            where: { businessId: business.id },
            include: { user: { include: { profile: true } } },
            orderBy: { createdAt: 'desc' },
        });

        const map = new Map<string, {
            id: string;
            name: string;
            email: string | null;
            phone: string | null;
            orderCount: number;
            totalSpentMinor: bigint;
            currencyCode: string;
            lastOrderAt: Date;
        }>();

        for (const o of orders) {
            const u = o.user;
            if (!u) continue;
            const prev = map.get(u.id);
            if (prev) {
                prev.orderCount += 1;
                prev.totalSpentMinor += o.totalMinor;
                if (o.createdAt > prev.lastOrderAt) prev.lastOrderAt = o.createdAt;
            } else {
                map.set(u.id, {
                    id: u.id,
                    name: u.profile?.fullName ?? u.email ?? u.phone ?? 'Customer',
                    email: u.email,
                    phone: u.phone,
                    orderCount: 1,
                    totalSpentMinor: o.totalMinor,
                    currencyCode: o.currencyCode,
                    lastOrderAt: o.createdAt,
                });
            }
        }

        return Array.from(map.values()).map((c) => ({
            ...c,
            totalSpentMinor: c.totalSpentMinor.toString(), // BigInt -> string for JSON
        }));
    }
}