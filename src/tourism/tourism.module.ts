import { Module } from '@nestjs/common';
import { TourismController } from './tourism.controller';
import { TourismService } from './tourism.service';
import { TourGuidesController } from './tour-guides.controller';
import { TourGuidesService } from './tour-guides.service';
@Module({ controllers: [TourismController, TourGuidesController], providers: [TourismService, TourGuidesService], exports: [TourismService] })
export class TourismModule {}
