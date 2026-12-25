import { Body, Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { FootballService } from './football.service';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';

@ApiTags('Football')
@Controller('football')
export class FootballController {
  constructor(private readonly football: FootballService) {}

  @Public() @Get('tournaments')
  listTournaments() { return this.football.listTournaments(); }

  @Public() @Get('tournaments/:id')
  getTournament(@Param('id') id: string) { return this.football.getTournament(id); }

  @Public() @Get('matches')
  listMatches(
    @Query('status') status?: string,
    @Query('tournamentId') tournamentId?: string,
    @Query('seasonId') seasonId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('teamId') teamId?: string,
  ) {
    return this.football.listMatches({
      status, tournamentId, seasonId, from, to, teamId,
    });
  }

  @Public() @Get('matches/:id')
  getMatch(@Param('id') id: string) { return this.football.getMatch(id); }

  @Public() @Get('standings')
  listStandings(
    @Query('tournamentId') tournamentId?: string,
    @Query('groupName') groupName?: string,
  ) { return this.football.listStandings(tournamentId, groupName); }

  @Public() @Get('groups')
  listGroups(@Query('tournamentId') tournamentId: string) {
    return this.football.listGroups(tournamentId);
  }

  @Public() @Get('teams')
  listTeams(
    @Query('search') search?: string,
    @Query('countryId') countryId?: string,
    @Query('teamType') teamType?: string,
  ) {
    return this.football.listTeams({ search, countryId, teamType });
  }

  @Public() @Get('teams/:id')
  getTeam(@Param('id') id: string) { return this.football.getTeam(id); }
  @Public() @Get('teams/:id/announcements')
  getTeamAnnouncements(@Param('id') id: string) {
    return this.football.getTeamAnnouncements(id);
  }
  @Public() @Get('players')
  listPlayers(@Query('teamId') teamId?: string) { return this.football.listPlayers(teamId); }

  @Public() @Get('players/:id')
  getPlayer(@Param('id') id: string) { return this.football.getPlayer(id); }

  @ApiBearerAuth() @Post('follows/teams/:id')
  followTeam(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.football.followTeam(user.id, id);
  }

  @ApiBearerAuth() @Delete('follows/teams/:id')
  unfollowTeam(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.football.unfollowTeam(user.id, id);
  }

  @ApiBearerAuth() @Post('matches/:id/reminders')
  createReminder(
    @CurrentUser() user: AuthUser,
    @Param('id') matchId: string,
    @Body() body: { reminderAt: string },
  ) {
    return this.football.createReminder(user.id, matchId, new Date(body.reminderAt));
  }
}
