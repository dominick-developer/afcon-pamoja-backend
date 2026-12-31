// @ts-nocheck
import { Inject,  BadRequestException, ForbiddenException, Injectable, NotFoundException  } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class BusinessManageService {
    constructor(@Inject(PrismaService) private readonly prisma: any) { }

    async assertOwner(userId: string, businessId: string) {
        const biz = await this.prisma.business.findUnique({ where: { id: businessId } });
        if (!biz) throw new NotFoundException('Business not found');
        if (biz.ownerId !== userId) throw new ForbiddenException('Not your business');
        return biz;
    }

    private slugify(t: string) {
        return t.toLowerCase().trim().replace(/[^a-z0-9\s-]/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').substring(0, 80);
    }

    // ─── Profile + Info + Completion ───
    async getProfile(userId: string, businessId: string) {
        const safe = async <T>(fallback: T, fn: () => Promise<T>): Promise<T> => {
            try {
                return await fn();
            } catch {
                return fallback;
            }
        };

        const base = await safe<any>(null, async () => {
            if (businessId && businessId.trim()) {
                const b = await this.prisma.business.findUnique({
                    where: { id: businessId.trim() },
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
                if (b && b.ownerId === userId) return b;
            }
            return this.prisma.business.findFirst({
                where: { ownerId: userId },
                orderBy: { createdAt: 'asc' },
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
        });

        if (!base) {
            const emptyBiz = {
                id: '',
                name: '',
                status: 'PENDING',
                profile: null,
                country: null,
                categoryLinks: [],
                locations: [],
                hours: [],
                media: [],
                verifications: [],
                staff: [],
                settings: null,
                metrics: null,
            };
            return { business: emptyBiz, completion: { percent: 0, missing: [] } };
        }

        const id = base.id;
        const [
            profile,
            country,
            categoryLinks,
            locations,
            hours,
            media,
            verifications,
            staff,
            settings,
            metrics,
        ] = await Promise.all([
            safe(null, () => this.prisma.businessProfile.findUnique({ where: { businessId: id } })),
            safe(null, () =>
                base.countryId
                    ? this.prisma.country.findUnique({
                          where: { id: base.countryId },
                          select: { id: true, isoCode: true, name: true },
                      })
                    : Promise.resolve(null),
            ),
            safe([], () =>
                this.prisma.businessCategoryLink.findMany({
                    where: { businessId: id },
                    include: { category: true },
                }),
            ),
            safe([], () =>
                this.prisma.businessLocation.findMany({
                    where: { businessId: id },
                    include: { location: true },
                }),
            ),
            safe([], () => this.prisma.businessHour.findMany({ where: { businessId: id } })),
            safe([], () => this.prisma.businessMedia.findMany({ where: { businessId: id } })),
            safe([], () =>
                this.prisma.businessVerification.findMany({
                    where: { businessId: id },
                    orderBy: { submittedAt: 'desc' },
                }),
            ),
            safe([], () => this.prisma.businessStaff.findMany({ where: { businessId: id } })),
            safe(null, () => this.prisma.businessSettings.findUnique({ where: { businessId: id } })),
            safe(null, () => this.prisma.businessMetrics.findUnique({ where: { businessId: id } })),
        ]);

        const biz = {
            ...base,
            profile,
            country,
            categoryLinks,
            locations,
            hours,
            media,
            verifications,
            staff,
            settings,
            metrics,
        };
        const completion = this.completionScore(biz);
        return { business: biz, completion };
    }

    private completionScore(biz: any) {
        let score = 0;
        const missing: string[] = [];
        const p = biz.profile;
        if (p?.logoUrl) score += 10; else missing.push('logo');
        if (p?.coverUrl) score += 5; else missing.push('cover');
        if (p?.description) score += 10; else missing.push('description');
        if (p?.tagline) score += 5; else missing.push('tagline');
        if (p?.legalName) score += 5; else missing.push('legalName');
        if (p?.phone) score += 5; else missing.push('phone');
        if (p?.whatsappNumber) score += 5; else missing.push('whatsapp');
        if (p?.email) score += 5; else missing.push('email');
        if (p?.website) score += 5; else missing.push('website');
        if (biz.locations?.length) score += 10; else missing.push('location');
        if (biz.hours?.length) score += 10; else missing.push('hours');
        if (biz.media?.length) score += 5; else missing.push('gallery');
        if (biz.categoryLinks?.length) score += 5; else missing.push('category');
        if (biz.verifications?.some((v: any) => v.status === 'verified')) score += 15;
        else missing.push('verification');
        return { percent: Math.min(score, 100), missing };
    }

    async updateProfile(userId: string, businessId: string, dto: any) {
        await this.assertOwner(userId, businessId);
        const data: any = {};
        for (const k of ['name', 'registrationNumber']) {
            if (dto[k] !== undefined) data[k] = dto[k];
        }
        if (dto.name && !data.profileSlug) {
            const slug = this.slugify(dto.name);
            const exists = await this.prisma.businessProfile.findFirst({
                where: { profileSlug: slug, NOT: { businessId } },
            });
            if (!exists) data.profileSlug = slug;
        }
        return this.prisma.business.update({
            where: { id: businessId },
            data: {
                ...(dto.name !== undefined && { name: dto.name.trim() }),
                ...(dto.registrationNumber !== undefined && { registrationNumber: dto.registrationNumber }),
            },
            include: { profile: true },
        });
    }

    async updateProfileExtended(userId: string, businessId: string, dto: any) {
        await this.assertOwner(userId, businessId);
        const fields = [
            'tagline', 'description', 'logoUrl', 'coverUrl', 'website', 'phone', 'email',
            'legalName', 'taxId', 'yearEstablished', 'businessSize', 'ownershipType', 'numberOfEmployees',
            'whatsappNumber', 'altPhone', 'instagram', 'facebook', 'tiktok', 'linkedin',
            'visibility', 'profileSlug',
        ];
        const data: any = {};
        for (const k of fields) {
            if (dto[k] !== undefined) {
                data[k] = k === 'profileSlug' ? this.slugify(dto[k]) : dto[k];
            }
        }
        return this.prisma.businessProfile.upsert({
            where: { businessId },
            create: { businessId, ...data, description: data.description ?? null },
            update: data,
        });
    }

    // ─── Category ───
    async getCategories(userId: string, businessId: string) {
        await this.assertOwner(userId, businessId);
        const all = await this.prisma.businessCategory.findMany({ where: { parentId: null }, orderBy: { sortOrder: 'asc' } });
        const selected = await this.prisma.businessCategoryLink.findMany({ where: { businessId } });
        return {
            available: all,
            selected: selected.map((s) => s.categoryId),
        };
    }

    async setCategories(userId: string, businessId: string, categoryIds: string[]) {
        await this.assertOwner(userId, businessId);
        const valid = await this.prisma.businessCategory.findMany({ where: { id: { in: categoryIds } }, select: { id: true } });
        const validSet = new Set(valid.map((v) => v.id));
        const invalid = categoryIds.filter((id) => !validSet.has(id));
        if (invalid.length) throw new BadRequestException(`Invalid: ${invalid.join(', ')}`);
        await this.prisma.$transaction([
            this.prisma.businessCategoryLink.deleteMany({ where: { businessId } }),
            ...categoryIds.map((categoryId) => this.prisma.businessCategoryLink.create({ data: { businessId, categoryId } })),
        ]);
        return { selected: categoryIds };
    }

    // ─── Contact ───
    async updateContact(userId: string, businessId: string, dto: any) {
        await this.assertOwner(userId, businessId);
        const fields = ['phone', 'altPhone', 'whatsappNumber', 'email', 'website', 'instagram', 'facebook', 'tiktok', 'linkedin'];
        const data: any = {};
        for (const k of fields) if (dto[k] !== undefined) data[k] = dto[k];
        return this.prisma.businessProfile.upsert({
            where: { businessId },
            create: { businessId, ...data },
            update: data,
        });
    }

    // ─── Locations (branches) ───
    async listLocations(userId: string, businessId: string) {
        await this.assertOwner(userId, businessId);
        return this.prisma.businessLocation.findMany({
            where: { businessId },
            include: { location: { include: { country: true, city: true } } },
            orderBy: [{ isPrimary: 'desc' }, { id: 'asc' }],
        });
    }

    async addLocation(userId: string, businessId: string, dto: any) {
        await this.assertOwner(userId, businessId);
        const loc = await this.prisma.location.create({
            data: {
                countryId: dto.countryId,
                cityId: dto.cityId,
                name: dto.name,
                address: dto.address,
                latitude: dto.latitude,
                longitude: dto.longitude,
            },
        });
        return this.prisma.businessLocation.create({
            data: {
                businessId,
                locationId: loc.id,
                address: dto.address,
                isPrimary: dto.isPrimary ?? false,
                branchName: dto.branchName,
                branchPhone: dto.branchPhone,
                branchEmail: dto.branchEmail,
            },
            include: { location: true },
        });
    }

    async updateLocation(userId: string, businessId: string, id: string, dto: any) {
        await this.assertOwner(userId, businessId);
        const loc = await this.prisma.businessLocation.findUnique({ where: { id } });
        if (!loc || loc.businessId !== businessId) throw new NotFoundException('Location not found');
        const data: any = {};
        for (const k of ['branchName', 'branchPhone', 'branchEmail', 'address', 'isPrimary']) {
            if (dto[k] !== undefined) data[k] = dto[k];
        }
        return this.prisma.businessLocation.update({ where: { id }, data });
    }

    async deleteLocation(userId: string, businessId: string, id: string) {
        await this.assertOwner(userId, businessId);
        const loc = await this.prisma.businessLocation.findUnique({ where: { id } });
        if (!loc || loc.businessId !== businessId) throw new NotFoundException('Location not found');
        await this.prisma.businessLocation.delete({ where: { id } });
        return { deleted: true };
    }

    // ─── Hours ───
    async getHours(userId: string, businessId: string) {
        await this.assertOwner(userId, businessId);
        return this.prisma.businessHour.findMany({ where: { businessId }, orderBy: { dayOfWeek: 'asc' } });
    }

    async setHours(userId: string, businessId: string, hours: Array<{ dayOfWeek: number; openingTime?: string; closingTime?: string; isClosed?: boolean; is24Hours?: boolean }>) {
        await this.assertOwner(userId, businessId);
        await this.prisma.$transaction([
            this.prisma.businessHour.deleteMany({ where: { businessId } }),
            ...hours.map((h) => this.prisma.businessHour.create({
                data: {
                    businessId,
                    dayOfWeek: h.dayOfWeek,
                    openingTime: h.openingTime ?? '00:00',
                    closingTime: h.closingTime ?? '00:00',
                    isClosed: h.isClosed ?? false,
                    is24Hours: h.is24Hours ?? false,
                },
            })),
        ]);
        return { saved: hours.length };
    }

    // ─── Gallery ───
    async listMedia(userId: string, businessId: string) {
        await this.assertOwner(userId, businessId);
        return this.prisma.businessMedia.findMany({ where: { businessId }, orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }] });
    }

    async addMedia(userId: string, businessId: string, dto: any) {
        await this.assertOwner(userId, businessId);
        return this.prisma.businessMedia.create({
            data: {
                businessId,
                mediaUrl: dto.mediaUrl,
                mediaType: dto.mediaType ?? 'image',
                section: dto.section ?? 'general',
                isCover: dto.isCover ?? false,
                sortOrder: dto.sortOrder ?? 0,
            },
        });
    }

    async deleteMedia(userId: string, businessId: string, id: string) {
        await this.assertOwner(userId, businessId);
        const m = await this.prisma.businessMedia.findUnique({ where: { id } });
        if (!m || m.businessId !== businessId) throw new NotFoundException('Media not found');
        await this.prisma.businessMedia.delete({ where: { id } });
        return { deleted: true };
    }

    async setCoverMedia(userId: string, businessId: string, id: string) {
        await this.assertOwner(userId, businessId);
        await this.prisma.businessMedia.updateMany({ where: { businessId, isCover: true }, data: { isCover: false } });
        return this.prisma.businessMedia.update({ where: { id }, data: { isCover: true } });
    }

    // ─── Verification ───
    async getVerification(userId: string, businessId: string) {
        await this.assertOwner(userId, businessId);
        const biz = await this.prisma.business.findUnique({ where: { id: businessId }, select: { status: true } });
        const docs = await this.prisma.businessVerification.findMany({ where: { businessId }, orderBy: { submittedAt: 'desc' } });
        return { status: biz?.status, documents: docs };
    }

    async submitVerification(userId: string, businessId: string, dto: any) {
        await this.assertOwner(userId, businessId);
        return this.prisma.businessVerification.create({
            data: {
                businessId,
                documentType: dto.documentType,
                documentReference: dto.documentReference,
                authorizedRepName: dto.authorizedRepName,
                authorizedRepPhone: dto.authorizedRepPhone,
                status: 'pending',
            },
        });
    }

    // ─── Team ───
    async listTeam(userId: string, businessId: string) {
        await this.assertOwner(userId, businessId);
        const staff = await this.prisma.businessStaff.findMany({
            where: { businessId },
            include: { business: false },
        });
        // Enrich with user info
        const userIds = staff.map((s) => s.userId);
        const users = await this.prisma.user.findMany({
            where: { id: { in: userIds } },
            select: { id: true, email: true, phone: true, profile: { select: { fullName: true } } },
        });
        const userMap = new Map(users.map((u) => [u.id, u]));
        return staff.map((s) => ({
            id: s.id,
            userId: s.userId,
            staffRole: s.staffRole,
            permissions: s.permissions,
            email: userMap.get(s.userId)?.email ?? null,
            fullName: userMap.get(s.userId)?.profile?.fullName ?? null,
            phone: userMap.get(s.userId)?.phone ?? null,
        }));
    }

    async inviteTeam(userId: string, businessId: string, dto: any) {
        await this.assertOwner(userId, businessId);
        const target = await this.prisma.user.findUnique({ where: { email: dto.email } });
        if (!target) throw new NotFoundException('User not found');
        const existing = await this.prisma.businessStaff.findUnique({
            where: { businessId_userId: { businessId, userId: target.id } },
        });
        if (existing) throw new BadRequestException('Already a team member');
        return this.prisma.businessStaff.create({
            data: { businessId, userId: target.id, staffRole: dto.role ?? 'staff', permissions: dto.permissions ?? {} },
        });
    }

    async updateTeamMember(userId: string, businessId: string, targetUserId: string, dto: any) {
        await this.assertOwner(userId, businessId);
        const existing = await this.prisma.businessStaff.findUnique({
            where: { businessId_userId: { businessId, userId: targetUserId } },
        });
        if (!existing) throw new NotFoundException('Team member not found');
        return this.prisma.businessStaff.update({
            where: { id: existing.id },
            data: { staffRole: dto.role ?? existing.staffRole, permissions: dto.permissions ?? existing.permissions },
        });
    }

    async removeTeamMember(userId: string, businessId: string, targetUserId: string) {
        await this.assertOwner(userId, businessId);
        const existing = await this.prisma.businessStaff.findUnique({
            where: { businessId_userId: { businessId, userId: targetUserId } },
        });
        if (!existing) throw new NotFoundException('Team member not found');
        await this.prisma.businessStaff.delete({ where: { id: existing.id } });
        return { removed: true };
    }

    // ─── Settings ───
    async getSettings(userId: string, businessId: string) {
        await this.assertOwner(userId, businessId);
        return this.prisma.businessSettings.upsert({
            where: { businessId },
            create: { businessId },
            update: {},
        });
    }

    async updateSettings(userId: string, businessId: string, dto: any) {
        await this.assertOwner(userId, businessId);
        const fields = ['language', 'timezone', 'orderSettings', 'communicationSettings', 'privacySettings', 'allowInquiries', 'allowReviews', 'visibility'];
        const data: any = {};
        for (const k of fields) if (dto[k] !== undefined) data[k] = dto[k];
        return this.prisma.businessSettings.upsert({
            where: { businessId },
            create: { businessId, ...data },
            update: data,
        });
    }

    // ─── Preview + QR ───
    async preview(userId: string, businessId: string) {
        await this.assertOwner(userId, businessId);
        const biz = await this.prisma.business.findUnique({
            where: { id: businessId },
            include: {
                profile: true, country: true, categoryLinks: { include: { category: true } },
                locations: { include: { location: true }, where: { isPrimary: true } },
                hours: { orderBy: { dayOfWeek: 'asc' } },
                media: { where: { isPublic: undefined as any }, orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }], take: 20 },
            },
        });
        return biz;
    }

    async qr(userId: string, businessId: string) {
        await this.assertOwner(userId, businessId);
        const biz = await this.prisma.business.findUnique({ where: { id: businessId }, include: { profile: true } });
        const url = `https://mavo-africa.web.app/businesses/${biz?.profile?.profileSlug ?? businessId}`;
        return { url, qrUrl: `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(url)}` };
    }
}