import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { BusinessesService } from '../businesses/businesses.service';

@Injectable()
export class ReviewsService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly businesses: BusinessesService,
    ) { }

    async listForOwner(userId: string) {
        const business = await this.businesses.getPrimaryForOwner(userId);

        const items = await this.prisma.businessReview.findMany({
            where: { businessId: business.id },
            orderBy: { createdAt: 'desc' },
            take: 100,
        });

        const avg =
            items.length > 0
                ? items.reduce((s, r) => s + r.rating, 0) / items.length
                : 0;

        return {
            averageRating: Number(avg.toFixed(2)),
            total: items.length,
            items: items.map((r) => ({
                id: r.id,
                rating: r.rating,
                comment: r.comment,
                userId: r.userId,
                status: r.status,
                createdAt: r.createdAt,
            })),
        };
    }
}