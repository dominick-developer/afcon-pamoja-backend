import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';
import { createHash } from 'crypto';
import { PrismaService } from '../database/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { OtpService } from './otp.service';

const ROLE_MAP: Record<string, string> = {
  FAN: 'fan',
  BUSINESS: 'business',
  PROVIDER: 'provider',
  TOURIST: 'tourist',
  ADMIN: 'admin',
};

const DASHBOARD_MAP: Record<string, string> = {
  fan: '/home',
  business: '/business/dashboard',
  provider: '/provider/dashboard',
  tourist: '/tourist/dashboard',
  admin: '/dashboard',
};

@Injectable()
export class AuthenticationService {
  private readonly logger = new Logger(AuthenticationService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly otpService: OtpService,
  ) { }

  async register(dto: RegisterDto) {
    if (!dto.email && !dto.phone) {
      throw new BadRequestException('Email or phone is required');
    }

    const existing = await this.prisma.user.findFirst({
      where: {
        OR: [
          dto.email ? { email: dto.email } : undefined,
          dto.phone ? { phone: dto.phone } : undefined,
        ].filter(Boolean) as any,
      },
    });
    if (existing) throw new ConflictException('Account already exists');

    const country = await this.prisma.country.findUnique({
      where: { isoCode: dto.countryCode },
    });
    if (!country) throw new BadRequestException('Invalid country code');

    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
    });

    const accountType = dto.accountType ?? 'FAN';
    const roleName = ROLE_MAP[accountType];

    const user = await this.prisma.user.create({
      data: {
        email: dto.email ?? null,
        phone: dto.phone ?? null,
        passwordHash,
        status: 'ACTIVE',
        profile: {
          create: {
            fullName: dto.fullName,
            countryId: country.id,
            language: country.defaultLocale,
          },
        },
        preferences: { create: {} },
        userRoles: {
          create: {
            role: {
              connectOrCreate: {
                where: { name: roleName },
                create: { name: roleName, isSystem: true },
              },
            },
          },
        },
      },
      include: { profile: true, userRoles: { include: { role: true } } },
    });

    // Send OTPs
    if (user.email) {
      this.otpService
        .sendOtp({
          userId: user.id,
          destination: user.email,
          channel: 'EMAIL',
          purpose: 'REGISTRATION',
        })
        .catch((e) => this.logger.error(`email OTP failed: ${e}`));
    }
    if (user.phone) {
      this.otpService
        .sendOtp({
          userId: user.id,
          destination: user.phone,
          channel: 'SMS',
          purpose: 'REGISTRATION',
        })
        .catch((e) => this.logger.error(`sms OTP failed: ${e}`));
    }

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
    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Invalid credentials');
    }
    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Account not active');
    }

    const ok = await argon2.verify(user.passwordHash, dto.password);
    if (!ok) throw new UnauthorizedException('Invalid credentials');

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    return this.buildAuthResponse(user);
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true, userRoles: { include: { role: true } } },
    });
    if (!user) throw new UnauthorizedException('User not found');

    const roles = user.userRoles.map((ur) => ur.role.name);
    const accountType = this.deriveAccountType(roles);

    return {
      id: user.id,
      email: user.email,
      phone: user.phone,
      status: user.status,
      profile: user.profile,
      emailVerifiedAt: user.emailVerifiedAt,
      phoneVerifiedAt: user.phoneVerifiedAt,
      roles,
      accountType,
      dashboardDestination: DASHBOARD_MAP[accountType] ?? '/home',
    };
  }

  async logout(userId: string) {
    await this.prisma.userSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { success: true };
  }

  async refresh(refreshToken: string) {
    let payload: { sub: string; roles: string[] };
    try {
      payload = await this.jwt.verifyAsync(refreshToken, {
        secret: this.config.get<string>('jwt.refreshSecret'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const hash = createHash('sha256').update(refreshToken).digest('hex');
    const session = await this.prisma.userSession.findFirst({
      where: {
        userId: payload.sub,
        refreshTokenHash: hash,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
    });
    if (!session) {
      throw new UnauthorizedException('Session expired or revoked');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: { profile: true, userRoles: { include: { role: true } } },
    });
    if (!user || user.deletedAt || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('User not active');
    }

    const rotation = await this.prisma.userSession.updateMany({
      where: { id: session.id, revokedAt: null, expiresAt: { gt: new Date() } },
      data: { revokedAt: new Date() },
    });
    if (rotation.count !== 1) {
      throw new UnauthorizedException('Refresh token already used');
    }

    return this.buildAuthResponse(user);
  }

  async verifyEmail(userId: string, code: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true, userRoles: { include: { role: true } } },
    });
    if (!user) throw new UnauthorizedException('User not found');
    if (!user.email) throw new BadRequestException('No email on account');

    if (!user.emailVerifiedAt) {
      await this.otpService.verifyOtp({
        userId,
        destination: user.email,
        purpose: 'REGISTRATION',
        code,
      });
      await this.prisma.user.update({
        where: { id: userId },
        data: { emailVerifiedAt: new Date() },
      });
    }

    const fresh = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true, userRoles: { include: { role: true } } },
    });
    return this.buildAuthResponse(fresh!);
  }

  async verifyPhone(userId: string, code: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true, userRoles: { include: { role: true } } },
    });
    if (!user) throw new UnauthorizedException('User not found');
    if (!user.phone) throw new BadRequestException('No phone on account');

    if (!user.phoneVerifiedAt) {
      await this.otpService.verifyOtp({
        userId,
        destination: user.phone,
        purpose: 'REGISTRATION',
        code,
      });
      await this.prisma.user.update({
        where: { id: userId },
        data: { phoneVerifiedAt: new Date() },
      });
    }

    const fresh = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { profile: true, userRoles: { include: { role: true } } },
    });
    return this.buildAuthResponse(fresh!);
  }

  async resendOtp(userId: string, channel: 'email' | 'phone') {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('User not found');

    if (channel === 'email') {
      if (!user.email) throw new BadRequestException('No email on account');
      if (user.emailVerifiedAt)
        throw new BadRequestException('Email already verified');
      return this.otpService.sendOtp({
        userId,
        destination: user.email,
        channel: 'EMAIL',
        purpose: 'REGISTRATION',
      });
    }
    if (!user.phone) throw new BadRequestException('No phone on account');
    if (user.phoneVerifiedAt)
      throw new BadRequestException('Phone already verified');
    return this.otpService.sendOtp({
      userId,
      destination: user.phone,
      channel: 'SMS',
      purpose: 'REGISTRATION',
    });
  }
  async forgotPassword(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    // Usionyeshe kama email haipo — security best practice
    if (!user) {
      return { success: true, message: 'If the email exists, a reset code has been sent.' };
    }

    await this.otpService.sendOtp({
      userId: user.id,
      destination: email,
      channel: 'EMAIL',
      purpose: 'PASSWORD_RESET',
    });

    return { success: true, message: 'If the email exists, a reset code has been sent.' };
  }

  async resetPassword(email: string, code: string, newPassword: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) throw new BadRequestException('Invalid reset request');

    await this.otpService.verifyOtp({
      userId: user.id,
      destination: email,
      purpose: 'PASSWORD_RESET',
      code,
    });

    const passwordHash = await argon2.hash(newPassword, {
      type: argon2.argon2id,
    });

    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    // Revoke all sessions (force re-login)
    await this.prisma.userSession.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    return { success: true, message: 'Password reset successful. Please login.' };
  }
  private deriveAccountType(roles: string[]): string {
    if (roles.includes('admin') || roles.includes('super_admin')) return 'admin';
    if (roles.includes('business')) return 'business';
    if (roles.includes('provider')) return 'provider';
    if (roles.includes('tourist')) return 'tourist';
    return 'fan';
  }

  private async buildAuthResponse(user: any) {
    const roles = user.userRoles.map((ur: any) => ur.role.name);
    const accountType = this.deriveAccountType(roles);
    const payload = { sub: user.id, roles, accountType };

    const accessToken = await this.jwt.signAsync(payload, {
      secret: this.config.get<string>('jwt.accessSecret'),
      expiresIn: this.config.get<string>('jwt.accessExpiresIn'),
    });
    const refreshToken = await this.jwt.signAsync(payload, {
      secret: this.config.get<string>('jwt.refreshSecret'),
      expiresIn: this.config.get<string>('jwt.refreshExpiresIn'),
    });

    const refreshHash = createHash('sha256')
      .update(refreshToken)
      .digest('hex');
    await this.prisma.userSession.create({
      data: {
        userId: user.id,
        refreshTokenHash: refreshHash,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        phone: user.phone,
        roles,
        accountType,
        dashboardDestination: DASHBOARD_MAP[accountType] ?? '/home',
      },
    };
  }
}