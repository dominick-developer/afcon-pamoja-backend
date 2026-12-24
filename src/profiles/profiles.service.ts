import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { UpdateFanPreferencesDto } from './dto/update-fan-preferences.dto';

@Injectable()
export class ProfilesService {
  constructor(private readonly prisma: PrismaService) {}

  async getFanPreferences(userId: string) {
    const [profile, pref, follows] = await Promise.all([
      this.prisma.userProfile.findUnique({ where: { userId } }),
      this.prisma.userPreference.findUnique({ where: { userId } }),
      this.prisma.teamFollow.findMany({
        where: { userId },
        include: { team: true },
      }),
    ]);

    return {
      language: profile?.language ?? 'sw',
      favouriteTeams: follows.map((f) => ({
        id: f.team.id,
        name: f.team.name,
        code: f.team.code,
      })),
      interests: pref?.interests ?? [],
      notificationSettings: pref?.notificationSettings ?? {},
    };
  }
  async fanRegistration(userId: string, dto: {
    countryCode: string;
    teamIds: string[];
    displayName?: string;
    interests?: string[];
  }) {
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
      throw new BadRequestException(`Invalid or unverified team ids: ${invalid.join(', ')}`);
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
        ...(dto.displayName !== undefined && { displayName: dto.displayName }),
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
    if (dto.teamIds && dto.teamIds.length > 20) {
      throw new BadRequestException('Maximum 20 teams allowed');
    }
    if (dto.interests && dto.interests.length > 20) {
      throw new BadRequestException('Maximum 20 interests allowed');
    }

    // Validate teams exist (if provided)
    if (dto.teamIds) {
      const teams = await this.prisma.team.findMany({
        where: { id: { in: dto.teamIds } },
        select: { id: true },
      });
      const validIds = new Set(teams.map((t) => t.id));
      const invalid = dto.teamIds.filter((id) => !validIds.has(id));
      if (invalid.length) {
        throw new BadRequestException(
          `Invalid team ids: ${invalid.join(', ')}`,
        );
      }
    }

    // Validate language
    const allowedLanguages = ['sw', 'en', 'fr', 'ar'];
    if (dto.language && !allowedLanguages.includes(dto.language)) {
      throw new BadRequestException('Unsupported language');
    }

    await this.prisma.$transaction(async (tx) => {
      if (dto.language) {
        await tx.userProfile.update({
          where: { userId },
          data: { language: dto.language },
        });
      }

      if (dto.interests) {
        await tx.userPreference.upsert({
          where: { userId },
          update: { interests: dto.interests },
          create: { userId, interests: dto.interests },
        });
      }

      if (dto.notificationSettings) {
        await tx.userPreference.upsert({
          where: { userId },
          update: { notificationSettings: dto.notificationSettings as any, },
          create: {
            userId,
            notificationSettings: dto.notificationSettings as any,
          },
        });
      }

      if (dto.teamIds) {
        await tx.teamFollow.deleteMany({ where: { userId } });
        if (dto.teamIds.length) {
          await tx.teamFollow.createMany({
            data: dto.teamIds.map((teamId) => ({ userId, teamId })),
            skipDuplicates: true,
          });
        }
      }
    });

    return this.getFanPreferences(userId);
  }
}