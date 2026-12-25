import { Module } from '@nestjs/common';
import { FootballController } from './football.controller';
import { FootballService } from './football.service';
import { AdminFootballController } from './admin-football.controller';
import { AdminFootballService } from './admin-football.service';
import { DataSourcesController } from './data-sources.controller';
import { DataSourcesService } from './data-sources.service';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [NotificationsModule],
  controllers: [
    FootballController,
    AdminFootballController,
    DataSourcesController,
  ],
  providers: [
    FootballService,
    AdminFootballService,
    DataSourcesService,
  ],
})
export class FootballModule { }