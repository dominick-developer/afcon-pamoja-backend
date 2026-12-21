import { Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { BusinessesService } from '../businesses/businesses.service';

@Injectable()
export class AnalyticsService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly businesses: BusinessesService,
    ) { }

    async overview(userId: string) {
        const business = await this.businesses.getPrimaryForOwner(userId);

        const [productCount, orderCount, revenueAgg, reviewCount, ratingAgg] =
            await Promise.all([
                this.prisma.product.count({ where: { businessId: business.id } }),
                this.prisma.order.count({ where: { businessId: business.id } }),
                this.prisma.order.aggregate({
                    where: { businessId: business.id },
                    _sum: { totalMinor: true },
                }),
                this.prisma.businessReview.count({
                    where: { businessId: business.id },
                }),
                this.prisma.businessReview.aggregate({
                    where: { businessId: business.id },
                    _avg: { rating: true },
                }),
            ]);

        return {
            products: productCount,
            orders: orderCount,
            revenueMinor: (revenueAgg._sum.totalMinor ?? 0n).toString(),
            reviews: reviewCount,
            averageRating: Number((ratingAgg._avg.rating ?? 0).toFixed(2)),
        };
    }
}