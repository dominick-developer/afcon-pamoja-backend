import { Module } from '@nestjs/common';
import { BookingsController, ProviderBookingsController } from './bookings.controller';
import { BookingsService } from './bookings.service';
@Module({
  controllers: [BookingsController, ProviderBookingsController],
  providers: [BookingsService],
})
export class BookingsModule {}
