import {
  BadRequestException, ConflictException, Injectable, UnauthorizedException, Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';
import { PrismaService } from '../database/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthenticationService {
  private readonly logger = new Logger(AuthenticationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(dto: RegisterDto) {
    if (!dto.email && !dto.phone) {
      throw new BadRequestException('Email or phone is required');
    }

    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ email: dto.email ?? undefined }, { phone: dto.phone ?? undefined }] },
    });
    if (existing) throw new ConflictException('Account already exists');

    const country = await this.prisma.country.findUnique({ where: { isoCode: dto.countryCode } });
    if (!country) throw new BadRequestException('Invalid country code');

    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
      memoryCost: this.config.get<number>('argon2.memoryCost')!,
      timeCost: this.config.get<number>('argon2.timeCost')!,
      parallelism: this.config.get<number>('argon2.parallelism')!,
    });

    const user = await this.prisma.user.create({
      data: {
        email: dto.email ?? null,
        phone: dto.phone ?? null,
        passwordHash,
        status: 'ACTIVE',
        profile: {
          create: { fullName: dto.fullName, countryId: country.id, language: country.defaultLocale },
        },
        preferences: { create: {} },
        userRoles: {
          connectOrCreate: {
            where: {
              userId_roleId_businessId: {
                userId: '', roleId: '', businessId: null as any,
              },
            },
            create: {
              role: {
                connectOrCreate: {
                  where: { name: 'fan' },
                  create: { name: 'fan', isSystem: true },
                },
              },
            },
          },
        },
      },
      include: { profile: true, userRoles: { include: { role: true } } },
    });

    return this.buildAuthResponse(user);
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findFirst({
      where: {
        OR: [
          dto.email ? { email: dto.email } : undefined,
          dto.phone ? { phone: dto.phone } : undefined,
        ].filter(Boolean) as any,
      },
      include: { profile: true, userRoles: { include: { role: true } } },
    });
    if (!user || !user.passwordHash) throw new UnauthorizedException('Invalid credentials');
    if (user.status !== 'ACTIVE') throw new UnauthorizedException('Account not active');

    const ok = await argon2.verify(user.passwordHash, dto.password);
    if (!ok) throw new UnauthorizedException('Invalid credentials');

    await this.prisma.user.update({
      where: { id: user.id }, data: { lastLoginAt: new Date() },
    });

    return this.buildAuthResponse(user);
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true, userRoles: { include: { role: true } } },
    });
    if (!user) throw new UnauthorizedException('User not found');
    return {
      id: user.id,
      email: user.email,
      phone: user.phone,
      status: user.status,
      profile: user.profile,
      roles: user.userRoles.map((ur) => ur.role.name),
    };
  }

  private async buildAuthResponse(user: any) {
    const roles = user.userRoles.map((ur: any) => ur.role.name);
    const payload = { sub: user.id, roles };

    const accessToken = await this.jwt.signAsync(payload, {
      secret: this.config.get<string>('jwt.accessSecret'),
      expiresIn: this.config.get<string>('jwt.accessExpiresIn'),
    });
    const refreshToken = await this.jwt.signAsync(payload, {
      secret: this.config.get<string>('jwt.refreshSecret'),
      expiresIn: this.config.get<string>('jwt.refreshExpiresIn'),
    });

    return {
      accessToken,
      refreshToken,
      user: { id: user.id, email: user.email, phone: user.phone, roles },
    };
  }
}
