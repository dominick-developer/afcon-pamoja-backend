import { Injectable, OnModuleInit, OnModuleDestroy, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  async onModuleInit() {
    // Non-blocking: usisubiri database kabla ya app.listen()
    this.$connect()
      .then(() => this.logger.log('✅ PostgreSQL connected'))
      .catch((err) => this.logger.error('❌ PostgreSQL connection failed', err));
  }

  async onModuleDestroy() {
    await this.$disconnect();
    this.logger.log('PostgreSQL disconnected');
  }
}