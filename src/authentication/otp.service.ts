import {
  BadRequestException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Resend } from 'resend';
import * as argon2 from 'argon2';
import { PrismaService } from '../database/prisma.service';
import { OtpChannel, OtpPurpose } from '@prisma/client';

@Injectable()
export class OtpService {
  private readonly log = new Logger(OtpService.name);
  private resend: Resend | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    const apiKey =
      this.config.get<string>('resend.apiKey') ||
      this.config.get<string>('RESEND_API_KEY') ||
      process.env.RESEND_API_KEY;

    if (apiKey) {
      this.resend = new Resend(apiKey);
    } else {
      this.log.warn('RESEND_API_KEY not set — emails will be logged only');
    }
  }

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

    // Supersede previous active OTPs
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

    // ── Send via Resend (email) au log (SMS) ──
    if (params.channel === 'EMAIL' && this.resend) {
      try {
        const from =
          this.config.get<string>('resend.from') ||
          this.config.get<string>('RESEND_FROM') ||
          process.env.RESEND_FROM ||
          'noreply@smartbizsenseapp.com';
        const purposeText = this.purposeLabel(params.purpose);
        const { error } = await this.resend.emails.send({
          from: `AFCON PAMOJA <${from}>`,
          to: params.destination,
          subject: `${purposeText} — AFCON PAMOJA 2027`,
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
              <div style="text-align: center; margin-bottom: 30px;">
                <h1 style="color: #06245C; margin: 0;">AFCON PAMOJA 2027</h1>
                <p style="color: #77819E; margin: 4px 0;">One Africa. Three Nations. One Experience.</p>
              </div>
              <div style="background: #FAFBFF; border-radius: 12px; padding: 24px; text-align: center;">
                <p style="color: #172344; font-size: 16px; margin: 0 0 16px;">${purposeText}</p>
                <p style="color: #77819E; font-size: 14px; margin: 0 0 20px;">Tumia code hii kuthibitisha akaunti yako:</p>
                <div style="background: #06245C; color: #FFC400; font-size: 32px; font-weight: 900; letter-spacing: 8px; padding: 16px; border-radius: 8px; display: inline-block;">${code}</div>
                <p style="color: #77819E; font-size: 12px; margin: 20px 0 0;">Code itaisha baada ya dakika ${expiresInMinutes}.</p>
              </div>
              <p style="color: #77819E; font-size: 11px; text-align: center; margin-top: 24px;">
                Kama hukutuma ombi hili, puuza email hii.
              </p>
            </div>
          `,
        });

        if (error) {
          this.log.error(`Resend error: ${error.message}`);
          this.log.warn(`[DEV-OTP] ${params.purpose} → ${params.destination}: ${code}`);
        } else {
          this.log.log(`OTP email sent to ${params.destination} (${params.purpose})`);
        }
      } catch (e) {
        this.log.error(`Resend exception: ${e}`);
        this.log.warn(`[DEV-OTP] ${params.purpose} → ${params.destination}: ${code}`);
      }
    } else {
      // SMS au fallback — log only
      this.log.warn(
        `[DEV-OTP] ${params.channel}/${params.purpose} → ${params.destination}: ${code}`,
      );
    }

    return {
      sent: true,
      destination: params.destination,
      channel: params.channel,
    };
  }

  private purposeLabel(purpose: OtpPurpose): string {
    switch (purpose) {
      case 'REGISTRATION':
        return 'Verify your account';
      case 'PASSWORD_RESET':
        return 'Reset your password';
      case 'LOGIN':
        return 'Login verification';
      case 'PHONE_CHANGE':
        return 'Phone change verification';
      case 'EMAIL_CHANGE':
        return 'Email change verification';
      default:
        return 'Verify your account';
    }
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
