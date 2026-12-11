import {
  BadRequestException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as argon2 from 'argon2';
import { PrismaService } from '../database/prisma.service';
import { OtpChannel, OtpPurpose } from '@prisma/client';

@Injectable()
export class OtpService {
  private readonly log = new Logger(OtpService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private generateCode(): string {
    const len = this.config.get<number>('otp.length') ?? 6;
    const max = Math.pow(10, len);
    return Math.floor(Math.random() * max)
      .toString()
      .padStart(len, '0');
  }

  async sendOtp(params: {
    userId: string;
    destination: string;
    channel: OtpChannel;
    purpose: OtpPurpose;
  }) {
    const code = this.generateCode();
    const hash = await argon2.hash(code, { type: argon2.argon2id });
    const expiresInMinutes =
      this.config.get<number>('otp.expiresInMinutes') ?? 10;

    // Supersede previous active OTPs for this destination+purpose
    await this.prisma.otpVerification.updateMany({
      where: {
        destination: params.destination,
        purpose: params.purpose,
        verifiedAt: null,
      },
      data: { verifiedAt: new Date() },
    });

    await this.prisma.otpVerification.create({
      data: {
        userId: params.userId,
        destination: params.destination,
        channel: params.channel,
        otpHash: hash,
        purpose: params.purpose,
        expiresAt: new Date(Date.now() + expiresInMinutes * 60 * 1000),
      },
    });

    // TODO(PRODUCTION): replace with real provider
    //   Email: SendGrid, Resend, Postmark, AWS SES
    //   SMS:   Twilio, Africa's Talking, Vonage
    // In dev we log the code so we can test locally.
    this.log.warn(
      `[DEV-OTP] ${params.channel}/${params.purpose} → ${params.destination}: ${code}`,
    );

    return {
      sent: true,
      destination: params.destination,
      channel: params.channel,
    };
  }

  async verifyOtp(params: {
    userId: string;
    destination: string;
    purpose: OtpPurpose;
    code: string;
  }): Promise<void> {
    const record = await this.prisma.otpVerification.findFirst({
      where: {
        userId: params.userId,
        destination: params.destination,
        purpose: params.purpose,
        verifiedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) {
      throw new BadRequestException('OTP expired or not found');
    }

    const maxAttempts = this.config.get<number>('otp.maxAttempts') ?? 5;
    if (record.attempts >= maxAttempts) {
      throw new BadRequestException(
        'Too many attempts. Please request a new code.',
      );
    }

    const ok = await argon2.verify(record.otpHash, params.code);
    if (!ok) {
      await this.prisma.otpVerification.update({
        where: { id: record.id },
        data: { attempts: record.attempts + 1 },
      });
      throw new BadRequestException('Invalid code');
    }

    await this.prisma.otpVerification.update({
      where: { id: record.id },
      data: { verifiedAt: new Date() },
    });
  }
}