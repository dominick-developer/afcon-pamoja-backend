import { Module } from '@nestjs/common';
import { MarketplaceController } from './marketplace.controller';
import { SellerController } from './seller.controller';
import { MarketplaceService } from './marketplace.service';

@Module({
  controllers: [MarketplaceController, SellerController],
  providers: [MarketplaceService],
  exports: [MarketplaceService],
})
export class MarketplaceModule {}
