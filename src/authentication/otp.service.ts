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
      this.log.warn('RESEND_API_KEY not set â€” emails will be logged only');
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

    // â”€â”€ Send via Resend (email) au log (SMS) â”€â”€
    if (params.channel === 'EMAIL' && this.resend) {
      try {
        const from =
          this.config.get<string>('resend.from') ||
          this.config.get<string>('RESEND_FROM') ||
          process.env.RESEND_FROM ||
          'noreply@smartbizsenseapp.com';
        const purposeText = this.purposeLabel(params.purpose);
        const { error } = await this.resend.emails.send({
          from: `MAVO AFRICA <${from}>`,
          to: params.destination,
          subject: `${purposeText} â€” MAVO AFRICA`,
          html: `
            <!DOCTYPE html>
            <html>
            <body style="margin:0;padding:0;background-color:#F4F6FA;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
              <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#F4F6FA;padding:32px 16px;">
                <tr>
                  <td align="center">
                    <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#FFFFFF;border-radius:16px;overflow:hidden;box-shadow:0 4px 20px rgba(6,36,92,0.08);">
                      <tr>
                        <td style="background:linear-gradient(135deg,#06245C 0%,#0E3B8C 100%);padding:28px 24px;text-align:center;">
                          <div style="display:inline-block;background:#FFC400;color:#06245C;font-weight:900;font-size:11px;letter-spacing:1.5px;padding:4px 12px;border-radius:20px;margin-bottom:10px;">
                            KENYA â€¢ TANZANIA â€¢ UGANDA
                          </div>
                          <h1 style="color:#FFFFFF;font-size:24px;font-weight:900;margin:0;letter-spacing:0.5px;">MAVO AFRICA</h1>
                          <p style="color:#B8C7E8;font-size:13px;margin:6px 0 0;">One Africa. Three Nations. One Experience.</p>
                        </td>
                      </tr>
                      <tr>
                        <td style="padding:32px 28px;text-align:center;">
                          <h2 style="color:#172344;font-size:20px;font-weight:800;margin:0 0 10px;">${purposeText}</h2>
                          <p style="color:#5A6582;font-size:14px;line-height:1.6;margin:0 0 24px;">
                            Use the 6-digit verification code below to continue. Do not share this code with anyone.
                          </p>
                          <div style="background:#F0F4FF;border:2px dashed #06245C;border-radius:12px;padding:18px 24px;display:inline-block;margin-bottom:24px;">
                            <span style="font-family:'Courier New',monospace;font-size:34px;font-weight:900;letter-spacing:10px;color:#06245C;padding-left:10px;">${code}</span>
                          </div>
                          <p style="color:#77819E;font-size:12px;margin:0;">
                            This code expires in <strong style="color:#172344;">${expiresInMinutes} minutes</strong>.
                          </p>
                        </td>
                      </tr>
                      <tr>
                        <td style="background:#FAFBFF;border-top:1px solid #EAEEF7;padding:18px 24px;text-align:center;">
                          <p style="color:#8C96B0;font-size:11px;line-height:1.5;margin:0;">
                            If you didn't request this code, you can safely ignore this email.<br/>
                            &copy; 2026 MAVO AFRICA. All rights reserved.
                          </p>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
              </table>
            </body>
            </html>
          `,
        });

        if (error) {
          this.log.error(`Resend error: ${error.message}`);
          this.log.warn(`[DEV-OTP] ${params.purpose} â†’ ${params.destination}: ${code}`);
        } else {
          this.log.log(`OTP email sent to ${params.destination} (${params.purpose})`);
        }
      } catch (e) {
        this.log.error(`Resend exception: ${e}`);
        this.log.warn(`[DEV-OTP] ${params.purpose} â†’ ${params.destination}: ${code}`);
      }
    } else {
      // SMS au fallback â€” log only
      this.log.warn(
        `[DEV-OTP] ${params.channel}/${params.purpose} â†’ ${params.destination}: ${code}`,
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
