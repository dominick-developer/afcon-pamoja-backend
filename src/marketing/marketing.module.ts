import { Module } from '@nestjs/common';
import { BusinessesModule } from '../businesses/businesses.module';
import { MarketingController } from './marketing.controller';
import { MarketingService } from './marketing.service';

@Module({
    imports: [BusinessesModule],
    controllers: [MarketingController],
    providers: [MarketingService],
    exports: [MarketingService],
})
export class MarketingModule { }