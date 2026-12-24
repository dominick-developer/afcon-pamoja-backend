import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { UpdateFanPreferencesDto } from './dto/update-fan-preferences.dto';

@Injectable()
export class ProfilesService {
  constructor(private readonly prisma: PrismaService) { }

  async getFanPreferences(userId: string) {
    const [profile, pref, follows] = await Promise.all([
      this.prisma.userProfile.findUnique({
        where: { userId },
        include: { country: { select: { isoCode: true, name: true } } },
      }),
      this.prisma.userPreference.findUnique({ where: { userId } }),
      this.prisma.teamFollow.findMany({
        where: { userId },
        include: { team: true },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    return {
      displayName: profile?.displayName ?? null,
      fullName: profile?.fullName ?? '',
      countryCode: profile?.country?.isoCode ?? null,
      countryName: profile?.country?.name ?? null,
      language: profile?.language ?? 'sw',
      favouriteTeams: follows.map((f) => ({
        id: f.team.id,
        name: f.team.name,
        code: f.team.code,
        logoUrl: f.team.logoUrl,
      })),
      interests: pref?.interests ?? [],
      notificationSettings: pref?.notificationSettings ?? {},
    };
  }

  async fanRegistration(
    userId: string,
    dto: {
      countryCode: string;
      teamIds: string[];
      displayName?: string;
      interests?: string[];
    },
  ) {
    const country = await this.prisma.country.findUnique({
      where: { isoCode: dto.countryCode },
    });
    if (!country) throw new BadRequestException('Invalid country');

    if (!dto.teamIds?.length) {
      throw new BadRequestException('At least one team is required');
    }
    const teams = await this.prisma.team.findMany({
      where: { id: { in: dto.teamIds }, verificationStatus: 'verified' },
      select: { id: true },
    });
    const validIds = new Set(teams.map((t) => t.id));
    const invalid = dto.teamIds.filter((id) => !validIds.has(id));
    if (invalid.length) {
      throw new BadRequestException(
        `Invalid or unverified team ids: ${invalid.join(', ')}`,
      );
    }

    await this.prisma.userProfile.upsert({
      where: { userId },
      create: {
        userId,
        fullName: dto.displayName ?? '',
        displayName: dto.displayName,
        countryId: country.id,
      },
      update: {
        countryId: country.id,
        ...(dto.displayName !== undefined && {
          displayName: dto.displayName,
          fullName: dto.displayName,
        }),
      },
    });

    if (dto.interests) {
      await this.prisma.userPreference.upsert({
        where: { userId },
        create: { userId, interests: dto.interests },
        update: { interests: dto.interests },
      });
    }

    await this.prisma.$transaction(
      dto.teamIds.map((teamId) =>
        this.prisma.teamFollow.upsert({
          where: { userId_teamId: { userId, teamId } },
          create: { userId, teamId },
          update: {},
        }),
      ),
    );

    return {
      countryCode: dto.countryCode,
      teamIds: dto.teamIds,
      displayName: dto.displayName ?? null,
      interests: dto.interests ?? [],
    };
  }

  async updateFanPreferences(userId: string, dto: UpdateFanPreferencesDto) {
    // ── Validations ──
    if (dto.teamIds && dto.teamIds.length > 20) {
      throw new BadRequestException('Maximum 20 teams allowed');
    }
    if (dto.interests && dto.interests.length > 20) {
      throw new BadRequestException('Maximum 20 interests allowed');
    }

    const allowedLanguages = ['sw', 'en', 'fr', 'ar'];
    if (dto.language !== undefined && !allowedLanguages.includes(dto.language)) {
      throw new BadRequestException(`Language must be one of: ${allowedLanguages.join(', ')}`);
    }

    // Validate teams exist (if provided)
    if (dto.teamIds) {
      const teams = await this.prisma.team.findMany({
        where: { id: { in: dto.teamIds }, verificationStatus: 'verified' },
        select: { id: true },
      });
      const validIds = new Set(teams.map((t) => t.id));
      const invalid = dto.teamIds.filter((id) => !validIds.has(id));
      if (invalid.length) {
        throw new BadRequestException(
          `Invalid or unverified team ids: ${invalid.join(', ')}`,
        );
      }
    }

    // ── Update UserProfile (displayName, language) ──
    if (dto.displayName !== undefined || dto.language !== undefined) {
      await this.prisma.userProfile.upsert({
        where: { userId },
        create: {
          userId,
          fullName: dto.displayName ?? '',
          ...(dto.displayName !== undefined && { displayName: dto.displayName }),
          ...(dto.language !== undefined && { language: dto.language }),
        },
        update: {
          ...(dto.displayName !== undefined && {
            displayName: dto.displayName,
            fullName: dto.displayName,
          }),
          ...(dto.language !== undefined && { language: dto.language }),
        },
      });
    }

    // ── Update UserPreference (interests, notificationSettings) ──
    if (dto.interests !== undefined || dto.notificationSettings !== undefined) {
      const notifJson =
        dto.notificationSettings !== undefined
          ? (JSON.parse(JSON.stringify(dto.notificationSettings)) as object)
          : undefined;

      await this.prisma.userPreference.upsert({
        where: { userId },
        create: {
          userId,
          interests: dto.interests ?? [],
          ...(notifJson !== undefined && { notificationSettings: notifJson }),
        },
        update: {
          ...(dto.interests !== undefined && { interests: dto.interests }),
          ...(notifJson !== undefined && { notificationSettings: notifJson }),
        },
      });
    }

    // ── Update TeamFollow (replace all) ──
    if (dto.teamIds !== undefined) {
      await this.prisma.teamFollow.deleteMany({ where: { userId } });
      if (dto.teamIds.length > 0) {
        await this.prisma.teamFollow.createMany({
          data: dto.teamIds.map((teamId) => ({ userId, teamId })),
          skipDuplicates: true,
        });
      }
    }

    return this.getFanPreferences(userId);
  }
}