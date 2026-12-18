import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { ExploreDestinationsQueryDto } from './dto/explore-destinations-query.dto';

@Injectable()
export class ExploreService {
    constructor(private readonly prisma: PrismaService) { }

    // ─────────────────────────────────────────────────
    // 1. Categories for a country
    // ─────────────────────────────────────────────────
    async getCategories(countryIsoCode: string) {
        const country = await this.prisma.country.findUnique({
            where: { isoCode: countryIsoCode.toUpperCase() },
        });
        if (!country) throw new BadRequestException('Country not found');

        const [destinations, businesses, events, tourGuides] = await Promise.all([
            this.prisma.destination.count({
                where: { location: { countryId: country.id }, status: 'active' },
            }),
            this.prisma.business.count({
                where: { countryId: country.id, status: 'VERIFIED' },
            }),
            this.prisma.event.count({
                where: { status: 'published' },
            }),
            this.prisma.tourGuide.count({
                where: { verificationStatus: 'approved' },
            }),
        ]);

        return {
            country: { isoCode: country.isoCode, name: country.name },
            categories: [
                { key: 'destinations', label: 'Destinations', count: destinations, enabled: true },
                { key: 'businesses', label: 'Businesses', count: businesses, enabled: true },
                { key: 'events', label: 'Events', count: events, enabled: true },
                { key: 'tour_guides', label: 'Tour Guides', count: tourGuides, enabled: true },
            ],
        };
    }

    // ─────────────────────────────────────────────────
    // 2. Destination results (with filters + pagination)
    // ─────────────────────────────────────────────────
    async getDestinations(countryIsoCode: string, query: ExploreDestinationsQueryDto) {
        const country = await this.prisma.country.findUnique({
            where: { isoCode: countryIsoCode.toUpperCase() },
        });
        if (!country) throw new BadRequestException('Country not found');

        const page = query.page ?? 1;
        const limit = Math.min(query.limit ?? 20, 50);
        const skip = (page - 1) * limit;

        // Build where clause
        const where: any = {
            status: 'active',
            location: { countryId: country.id },
        };

        if (query.type && query.type.length > 0) {
            where.category = { name: { in: query.type } };
        }
        if (query.region && query.region.length > 0) {
            where.location.city = { region: { name: { in: query.region } } };
        }
        if (query.experience && query.experience.length > 0) {
            where.experienceTags = { hasSome: query.experience };
        }
        if (query.family_friendly) {
            where.familyFriendly = true;
        }
        if (query.verified_only) {
            where.verificationStatus = 'verified';
        }
        if (query.search && query.search.trim()) {
            where.name = { contains: query.search.trim(), mode: 'insensitive' };
        }

        const [items, total] = await Promise.all([
            this.prisma.destination.findMany({
                where,
                include: {
                    location: {
                        include: { city: { include: { region: true } }, country: true },
                    },
                    category: true,
                    media: { take: 1, orderBy: { sortOrder: 'asc' } },
                },
                orderBy: [{ isFeatured: 'desc' }, { name: 'asc' }],
                skip,
                take: limit,
            }),
            this.prisma.destination.count({ where }),
        ]);

        return {
            success: true,
            data: {
                items: items.map((d) => ({
                    id: d.id,
                    name: d.name,
                    slug: d.slug,
                    description: d.description,
                    coverUrl: d.coverUrl,
                    categoryName: d.category?.name ?? null,
                    countryName: d.location.country.name,
                    regionName: d.location.city?.region?.name ?? null,
                    cityName: d.location.city?.name ?? null,
                    isFeatured: d.isFeatured,
                    familyFriendly: d.familyFriendly,
                    verificationStatus: d.verificationStatus,
                    experienceTags: d.experienceTags,
                    latitude: d.location.latitude,
                    longitude: d.location.longitude,
                })),
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.ceil(total / limit),
                },
                appliedFilters: {
                    type: query.type ?? [],
                    region: query.region ?? [],
                    experience: query.experience ?? [],
                    family_friendly: query.family_friendly ?? null,
                    verified_only: query.verified_only ?? null,
                    search: query.search ?? null,
                },
            },
        };
    }

    // ─────────────────────────────────────────────────
    // 3. Destination filter definitions
    // ─────────────────────────────────────────────────
    async getDestinationFilters(countryIsoCode: string) {
        const country = await this.prisma.country.findUnique({
            where: { isoCode: countryIsoCode.toUpperCase() },
        });
        if (!country) throw new BadRequestException('Country not found');

        // Dynamic options
        const [categories, regions] = await Promise.all([
            this.prisma.destinationCategory.findMany({ orderBy: { sortOrder: 'asc' } }),
            this.prisma.region.findMany({
                where: { countryId: country.id },
                orderBy: { name: 'asc' },
            }),
        ]);

        return {
            country: { isoCode: country.isoCode, name: country.name },
            filters: [
                {
                    key: 'type',
                    label: 'Destination Type',
                    inputType: 'multi-select',
                    options: categories.map((c) => ({ value: c.name, label: c.name })),
                },
                {
                    key: 'region',
                    label: 'Region',
                    inputType: 'multi-select',
                    options: regions.map((r) => ({ value: r.name, label: r.name })),
                },
                {
                    key: 'experience',
                    label: 'Experience',
                    inputType: 'multi-select',
                    options: [
                        { value: 'adventure', label: 'Adventure' },
                        { value: 'wildlife', label: 'Wildlife' },
                        { value: 'relaxation', label: 'Relaxation' },
                        { value: 'culture', label: 'Culture' },
                        { value: 'heritage', label: 'Heritage' },
                        { value: 'photography', label: 'Photography' },
                        { value: 'family', label: 'Family Activities' },
                    ],
                },
                {
                    key: 'family_friendly',
                    label: 'Family Friendly',
                    inputType: 'toggle',
                },
                {
                    key: 'verified_only',
                    label: 'Verified Information Only',
                    inputType: 'toggle',
                },
            ],
        };
    }
}