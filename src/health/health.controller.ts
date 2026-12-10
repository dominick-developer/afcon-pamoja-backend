import { Controller, Get } from '@nestjs/common';
import { Public } from '../common/decorators/public.decorator';
import { PrismaService } from '../database/prisma.service';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  async check() {
    let db = 'disconnected';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      db = 'connected';
    } catch { /* noop */ }

    return {
      status: 'ok',
      app: 'afcon-pamoja-backend',
      version: '0.1.0',
      db,
      timestamp: new Date().toISOString(),
    };
  }
}
