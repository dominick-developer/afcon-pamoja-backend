import { BusinessesModule } from '../businesses/businesses.module';
import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AdminOverviewService } from './admin-overview.service';
import { SeedController } from './seed.controller';
import { AdminAnalyticsController } from './admin-analytics.controller';
import { AdminAnalyticsService } from './admin-analytics.service';
import { CountryScopeGuard } from '../common/guards/country-scope.guard';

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
    CountryScopeGuard,
  ],
})
export class AdminModule { }