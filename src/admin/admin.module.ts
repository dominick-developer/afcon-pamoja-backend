import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AdminOverviewService } from './admin-overview.service';

@Module({
  controllers: [AdminController],
  providers: [AdminService, AdminOverviewService],
  exports: [AdminService],
})
export class AdminModule {}
