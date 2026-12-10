import { Module } from '@nestjs/common';
import { TransportController, ProviderTransportController } from './transport.controller';
import { TransportService } from './transport.service';
@Module({
  controllers: [TransportController, ProviderTransportController],
  providers: [TransportService],
})
export class TransportModule {}
