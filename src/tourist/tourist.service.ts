import {
    BadRequestException,
    ForbiddenException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { PrismaService } from '../database/prisma.service';
import { RegisterTouristDto } from '../tourist/dto/register-tourist.dto';
import { UpdateTouristProfileDto } from '../tourist/dto/update-tourist-profile.dto';
import { UpdateTouristPreferencesDto } from '../tourist/dto/update-tourist-preferences.dto';
import { CreateTravelPlanDto, UpdateTravelPlanDto } from '../tourist/dto/create-travel-plan.dto';
import { SaveItemDto } from '../tourist/dto/save-item.dto';

@Injectable()
export class TouristService {
    constructor(private readonly prisma: PrismaService) { }

    // ─────────────────────────────────────────────────
    // 1. Register Tourist (creates User + TouristProfile)
    // ─────────────────────────────────────────────────
    async register(dto: RegisterTouristDto) {
        const existing = await this.prisma.user.findFirst({
            where: {
                OR: [
                    { email: dto.email },
                    dto.phone ? { phone: dto.phone } : undefined,
                ].filter(Boolean) as any,
            },
        });
        if (existing) throw new BadRequestException('Account already exists');

        const passwordHash = await argon2.hash(dto.password, {
            type: argon2.argon2id,
        });

        const user = await this.prisma.user.create({
            data: {
                email: dto.email,
                phone: dto.phone ?? null,
                passwordHash,
                status: 'ACTIVE',
                profile: {
                    create: {
                        fullName: `${dto.firstName} ${dto.lastName}`,
                        language: dto.preferredLanguage ?? 'en',
                    },
                },
                preferences: { create: {} },
                userRoles: {
                    create: {
                        role: {
                            connectOrCreate: {
                                where: { name: 'tourist' },
                                create: { name: 'tourist', isSystem: true },
                            },
                        },
                    },
                },
                touristProfile: {
                    create: {
                        firstName: dto.firstName,
                        middleName: dto.middleName ?? null,
                        lastName: dto.lastName,
                        dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : null,
                        gender: dto.gender ?? null,
                        nationality: dto.nationality ?? null,
                        countryOfResidence: dto.countryOfResidence ?? null,
                        preferredLanguage: dto.preferredLanguage ?? 'en',
                        travelInterests: {
                            create: [
                                ...(dto.countriesOfInterest ?? []).map((v) => ({
                                    interestType: 'country',
                                    interestValue: v,
                                })),
                                ...(dto.travelPurposes ?? []).map((v) => ({
                                    interestType: 'purpose',
                                    interestValue: v,
                                })),
                                ...(dto.travelExperiences ?? []).map((v) => ({
                                    interestType: 'experience',
                                    interestValue: v,
                                })),
                            ],
                        },
                        preferences: {
                            create: {},
                        },
                    },
                },
            },
            include: {
                touristProfile: true,
                userRoles: { include: { role: true } },
            },
        });

        return {
            id: user.id,
            email: user.email,
            phone: user.phone,
            roles: user.userRoles.map((ur) => ur.role.name),
            accountType: 'tourist',
            touristProfile: user.touristProfile,
        };
    }

    // ─────────────────────────────────────────────────
    // 2. Profile
    // ─────────────────────────────────────────────────
    async getProfile(userId: string) {
        const profile = await this.prisma.touristProfile.findUnique({
            where: { userId },
            include: { travelInterests: true, preferences: true },
        });
        if (!profile) throw new NotFoundException('Tourist profile not found');
        return profile;
    }

    async updateProfile(userId: string, dto: UpdateTouristProfileDto) {
        const profile = await this.prisma.touristProfile.findUnique({
            where: { userId },
        });
        if (!profile) throw new NotFoundException('Tourist profile not found');

        return this.prisma.touristProfile.update({
            where: { userId },
            data: {
                ...(dto.firstName !== undefined ? { firstName: dto.firstName } : {}),
                ...(dto.middleName !== undefined
                    ? { middleName: dto.middleName }
                    : {}),
                ...(dto.lastName !== undefined ? { lastName: dto.lastName } : {}),
                ...(dto.dateOfBirth !== undefined
                    ? { dateOfBirth: new Date(dto.dateOfBirth) }
                    : {}),
                ...(dto.gender !== undefined ? { gender: dto.gender } : {}),
                ...(dto.nationality !== undefined
                    ? { nationality: dto.nationality }
                    : {}),
                ...(dto.countryOfResidence !== undefined
                    ? { countryOfResidence: dto.countryOfResidence }
                    : {}),
                ...(dto.profilePhoto !== undefined
                    ? { profilePhoto: dto.profilePhoto }
                    : {}),
                ...(dto.preferredLanguage !== undefined
                    ? { preferredLanguage: dto.preferredLanguage }
                    : {}),
            },
            include: { travelInterests: true, preferences: true },
        });
    }

    // ─────────────────────────────────────────────────
    // 3. Preferences
    // ─────────────────────────────────────────────────
    async getPreferences(userId: string) {
        const profile = await this.prisma.touristProfile.findUnique({
            where: { userId },
            include: { preferences: true },
        });
        if (!profile) throw new NotFoundException('Tourist profile not found');
        return profile.preferences ?? {};
    }

    async updatePreferences(userId: string, dto: UpdateTouristPreferencesDto) {
        const profile = await this.prisma.touristProfile.findUnique({
            where: { userId },
        });
        if (!profile) throw new NotFoundException('Tourist profile not found');

        return this.prisma.touristPreferences.upsert({
            where: { touristId: profile.id },
            update: {
                ...(dto.accommodationPreferences !== undefined
                    ? { accommodationPreferences: dto.accommodationPreferences }
                    : {}),
                ...(dto.transportPreferences !== undefined
                    ? { transportPreferences: dto.transportPreferences }
                    : {}),
                ...(dto.budgetMin !== undefined ? { budgetMin: dto.budgetMin } : {}),
                ...(dto.budgetMax !== undefined ? { budgetMax: dto.budgetMax } : {}),
                ...(dto.currency !== undefined ? { currency: dto.currency } : {}),
                ...(dto.accessibilityRequirements !== undefined
                    ? { accessibilityRequirements: dto.accessibilityRequirements }
                    : {}),
                ...(dto.familyOrGroupTravel !== undefined
                    ? { familyOrGroupTravel: dto.familyOrGroupTravel }
                    : {}),
            },
            create: {
                touristId: profile.id,
                accommodationPreferences: dto.accommodationPreferences ?? [],
                transportPreferences: dto.transportPreferences ?? [],
                budgetMin: dto.budgetMin ?? null,
                budgetMax: dto.budgetMax ?? null,
                currency: dto.currency ?? null,
                accessibilityRequirements: dto.accessibilityRequirements ?? null,
                familyOrGroupTravel: dto.familyOrGroupTravel ?? false,
            },
        });
    }

    // ─────────────────────────────────────────────────
    // 4. Travel Plans
    // ─────────────────────────────────────────────────
    async listTravelPlans(userId: string) {
        const profile = await this.prisma.touristProfile.findUnique({
            where: { userId },
        });
        if (!profile) throw new NotFoundException('Tourist profile not found');

        return this.prisma.touristTravelPlan.findMany({
            where: { touristId: profile.id },
            orderBy: { createdAt: 'desc' },
            include: {
                destinations: {
                    include: { destination: { select: { id: true, name: true, coverUrl: true } } },
                },
            },
        });
    }

    async createTravelPlan(userId: string, dto: CreateTravelPlanDto) {
        const profile = await this.prisma.touristProfile.findUnique({
            where: { userId },
        });
        if (!profile) throw new NotFoundException('Tourist profile not found');

        // Validate destinations exist
        if (dto.destinationIds && dto.destinationIds.length > 0) {
            const dests = await this.prisma.destination.findMany({
                where: { id: { in: dto.destinationIds } },
                select: { id: true },
            });
            if (dests.length !== dto.destinationIds.length) {
                throw new BadRequestException('Some destinations not found');
            }
        }

        return this.prisma.touristTravelPlan.create({
            data: {
                touristId: profile.id,
                planName: dto.planName,
                startDate: dto.startDate ? new Date(dto.startDate) : null,
                endDate: dto.endDate ? new Date(dto.endDate) : null,
                notes: dto.notes ?? null,
                destinations: {
                    create: (dto.destinationIds ?? []).map((id, i) => ({
                        destinationId: id,
                        visitOrder: i,
                    })),
                },
            },
            include: {
                destinations: {
                    include: { destination: { select: { id: true, name: true, coverUrl: true } } },
                },
            },
        });
    }

    async updateTravelPlan(userId: string, planId: string, dto: UpdateTravelPlanDto) {
        const profile = await this.prisma.touristProfile.findUnique({
            where: { userId },
        });
        if (!profile) throw new NotFoundException('Tourist profile not found');

        const plan = await this.prisma.touristTravelPlan.findUnique({
            where: { id: planId },
        });
        if (!plan) throw new NotFoundException('Travel plan not found');
        if (plan.touristId !== profile.id) throw new ForbiddenException('Not your plan');

        return this.prisma.touristTravelPlan.update({
            where: { id: planId },
            data: {
                ...(dto.planName !== undefined ? { planName: dto.planName } : {}),
                ...(dto.startDate !== undefined
                    ? { startDate: new Date(dto.startDate) }
                    : {}),
                ...(dto.endDate !== undefined
                    ? { endDate: new Date(dto.endDate) }
                    : {}),
                ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
                ...(dto.travelStatus !== undefined
                    ? { travelStatus: dto.travelStatus }
                    : {}),
            },
        });
    }

    async deleteTravelPlan(userId: string, planId: string) {
        const profile = await this.prisma.touristProfile.findUnique({
            where: { userId },
        });
        if (!profile) throw new NotFoundException('Tourist profile not found');

        const plan = await this.prisma.touristTravelPlan.findUnique({
            where: { id: planId },
        });
        if (!plan) throw new NotFoundException('Travel plan not found');
        if (plan.touristId !== profile.id) throw new ForbiddenException('Not your plan');

        await this.prisma.touristTravelPlan.delete({ where: { id: planId } });
        return { success: true };
    }

    // ─────────────────────────────────────────────────
    // 5. Saved Items
    // ─────────────────────────────────────────────────
    async listSavedItems(userId: string) {
        const profile = await this.prisma.touristProfile.findUnique({
            where: { userId },
        });
        if (!profile) throw new NotFoundException('Tourist profile not found');

        return this.prisma.touristSavedItem.findMany({
            where: { touristId: profile.id },
            orderBy: { createdAt: 'desc' },
        });
    }

    async saveItem(userId: string, dto: SaveItemDto) {
        const profile = await this.prisma.touristProfile.findUnique({
            where: { userId },
        });
        if (!profile) throw new NotFoundException('Tourist profile not found');

        return this.prisma.touristSavedItem.upsert({
            where: {
                touristId_itemType_itemId: {
                    touristId: profile.id,
                    itemType: dto.itemType,
                    itemId: dto.itemId,
                },
            },
            update: {},
            create: {
                touristId: profile.id,
                itemType: dto.itemType,
                itemId: dto.itemId,
            },
        });
    }

    async removeSavedItem(userId: string, itemId: string) {
        const profile = await this.prisma.touristProfile.findUnique({
            where: { userId },
        });
        if (!profile) throw new NotFoundException('Tourist profile not found');

        await this.prisma.touristSavedItem.deleteMany({
            where: { touristId: profile.id, id: itemId },
        });
        return { success: true };
    }

    // ─────────────────────────────────────────────────
    // 6. Dashboard
    // ─────────────────────────────────────────────────
    async getDashboard(userId: string) {
        const profile = await this.prisma.touristProfile.findUnique({
            where: { userId },
            include: { preferences: true, travelInterests: true },
        });
        if (!profile) throw new NotFoundException('Tourist profile not found');

        const [plansCount, savedCount] = await Promise.all([
            this.prisma.touristTravelPlan.count({ where: { touristId: profile.id } }),
            this.prisma.touristSavedItem.count({ where: { touristId: profile.id } }),
        ]);

        return {
            profile: {
                firstName: profile.firstName,
                lastName: profile.lastName,
                preferredLanguage: profile.preferredLanguage,
            },
            stats: {
                travelPlans: plansCount,
                savedItems: savedCount,
            },
        };
    }
}