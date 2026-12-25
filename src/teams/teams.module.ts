import { Module } from '@nestjs/common';
import { TeamRepService } from './team-rep.service';
import { TeamRepController } from './team-rep.controller';
import {
    AdminTeamAnnouncementsController,
    AdminTeamRepController,
} from './admin-team-rep.controller';

@Module({
    controllers: [
        TeamRepController,
        AdminTeamRepController,
        AdminTeamAnnouncementsController,
    ],
    providers: [TeamRepService],
})
export class TeamsModule { }