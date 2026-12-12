import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AdminOverviewService } from './admin-overview.service';
import { SeedController } from './seed.controller';

@Module({
  controllers: [AdminController, SeedController],
  providers: [AdminService, AdminOverviewService],
  exports: [AdminService],
})
export class AdminModule { }