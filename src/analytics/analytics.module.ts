import { Module } from '@nestjs/common';
import { BusinessesModule } from '../businesses/businesses.module';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';
import { AnalyticsTrackingController } from './analytics.tracking.controller';

@Module({
    imports: [BusinessesModule],
    controllers: [AnalyticsController, AnalyticsTrackingController],
    providers: [AnalyticsService],
    exports: [AnalyticsService],
})
export class AnalyticsModule { }