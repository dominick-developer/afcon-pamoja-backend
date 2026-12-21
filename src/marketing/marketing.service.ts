import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { BusinessesService } from '../businesses/businesses.service';

@Injectable()
export class MarketingService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly businesses: BusinessesService,
    ) { }

    async listForOwner(userId: string) {
        const business = await this.businesses.getPrimaryForOwner(userId);

        const ads = await this.prisma.advertisement.findMany({
            where: { businessId: business.id },
            orderBy: { createdAt: 'desc' },
        });

        return {
            advertisements: ads.map((a) => ({
                id: a.id,
                title: a.title,
                placement: a.placement,
                budgetMinor: a.budgetMinor.toString(),
                currencyCode: a.currencyCode,
                status: a.status,
                createdAt: a.createdAt,
            })),
            campaigns: [] as Array<{
                id: string; name: string; status: string;
                budgetMinor: string; spentMinor: string;
            }>,
        };
    }
}