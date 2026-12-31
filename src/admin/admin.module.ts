import { BusinessesModule } from '../businesses/businesses.module';
import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AdminOverviewService } from './admin-overview.service';
import { SeedController } from './seed.controller';
import { AdminAnalyticsController } from './admin-analytics.controller';
import { AdminAnalyticsService } from './admin-analytics.service';

@Module({
  imports: [BusinessesModule],
  controllers: [
    AdminController,
    SeedController,
    AdminAnalyticsController,
  ],
  providers: [
    AdminService,
    AdminOverviewService,
    AdminAnalyticsService,
  ],
})
export class AdminModule { }