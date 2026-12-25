import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class FootballService {
  constructor(private readonly prisma: PrismaService) {}

  async listTournaments() {
    return this.prisma.tournament.findMany({
      orderBy: { startDate: 'desc' },
      include: {
        countries: { include: { country: { select: { isoCode: true, name: true } } } },
      },
    });
  }

  async getTournament(id: string) {
    const t = await this.prisma.tournament.findUnique({
      where: { id },
      include: {
        countries: { include: { country: true } },
        stages: { orderBy: { stageOrder: 'asc' } },
      },
    });
    if (!t) throw new NotFoundException('Tournament not found');
    return t;
  }
async listMatches(query: {
  status?: string; tournamentId?: string; seasonId?: string;
  from?: string; to?: string; teamId?: string;
}) {
  const where: any = { dataStatus: 'PUBLISHED' };
  if (query.status) where.status = query.status;
  if (query.tournamentId) where.tournamentId = query.tournamentId;
  if (query.seasonId) where.seasonId = query.seasonId;
  if (query.from || query.to) {
    where.kickoffAt = {};
    if (query.from) where.kickoffAt.gte = new Date(query.from);
    if (query.to) where.kickoffAt.lte = new Date(query.to);
  }
  // ── NEW: teamId filter ──
  if (query.teamId) {
    where.OR = [
      { homeTeamId: query.teamId },
      { awayTeamId: query.teamId },
    ];
  }
  return this.prisma.match.findMany({
    where,
    include: {
      homeTeam: { select: { id: true, name: true, code: true, logoUrl: true } },
      awayTeam: { select: { id: true, name: true, code: true, logoUrl: true } },
      tournament: { select: { id: true, name: true } },
      season: { select: { id: true, name: true } },
      score: true,
      venue: { select: { id: true, name: true, city: true } },
    },
    orderBy: { kickoffAt: 'asc' },
  });
}
  async getMatch(id: string) {
    const m = await this.prisma.match.findUnique({
      where: { id },
      include: {
        tournament: true,
        season: true,
        stage: true,
        homeTeam: true,
        awayTeam: true,
        venue: true,
        score: true,
        events: { orderBy: { minute: 'asc' }, where: { dataStatus: 'PUBLISHED' } },
        statistics: true,
      },
    });
    if (!m) throw new NotFoundException('Match not found');
    return m;
  }
  async listStandings(tournamentId?: string, groupName?: string) {
    const where: any = {};
    if (tournamentId) where.tournamentId = tournamentId;
    if (groupName) where.groupName = groupName;
    return this.prisma.standing.findMany({
      where,
      orderBy: [{ groupName: 'asc' }, { points: 'desc' }, { goalsFor: 'desc' }],
      include: {
        team: { select: { id: true, name: true, code: true, logoUrl: true } },
      },
    });
  }

  async listGroups(tournamentId: string) {
    const tournamentTeams = await this.prisma.tournamentTeam.findMany({
      where: { tournamentId },
      include: { team: true },
      orderBy: { groupName: 'asc' },
    });
    const groups: Record<string, any[]> = {};
    for (const tt of tournamentTeams) {
      const key = tt.groupName ?? 'Ungrouped';
      if (!groups[key]) groups[key] = [];
      groups[key].push({ team: tt.team });
    }
    return groups;
  }

async listTeams(query?: { search?: string; countryId?: string; teamType?: string }) {
  const where: any = { verificationStatus: 'verified' };
  if (query?.countryId) where.countryId = query.countryId;
  if (query?.teamType) where.teamType = query.teamType;
  if (query?.search) {
    where.OR = [
      { name: { contains: query.search, mode: 'insensitive' } },
      { code: { contains: query.search, mode: 'insensitive' } },
    ];
  }
  return this.prisma.team.findMany({
    where,
    orderBy: { name: 'asc' },
    include: { country: { select: { id: true, isoCode: true, name: true } } },
  });
}

  async getTeam(id: string) {
    const t = await this.prisma.team.findUnique({
      where: { id },
      include: {
        country: { select: { id: true, isoCode: true, name: true } },
        _count: { select: { followers: true, players: true } },
        announcements: {
          where: { status: 'published' },
          orderBy: { publishedAt: 'desc' },
          take: 5,
          select: {
            id: true, title: true, body: true, coverUrl: true, publishedAt: true,
          },
        },
      },
    });
    if (!t) throw new NotFoundException('Team not found');
    return t;
  }
  async getTeamAnnouncements(teamId: string) {
    const team = await this.prisma.team.findUnique({ where: { id: teamId } });
    if (!team) throw new NotFoundException('Team not found');
    return this.prisma.teamAnnouncement.findMany({
      where: { teamId, status: 'published' },
      orderBy: { publishedAt: 'desc' },
      take: 50,
    });
  }
  async listPlayers(teamId?: string) {
    return this.prisma.player.findMany({
      where: teamId ? { teamId } : {},
      orderBy: [{ teamId: 'asc' }, { jerseyNumber: 'asc' }],
      include: { team: { select: { id: true, name: true, code: true } } },
    });
  }

  async getPlayer(id: string) {
    const p = await this.prisma.player.findUnique({
      where: { id },
      include: { team: true },
    });
    if (!p) throw new NotFoundException('Player not found');
    return p;
  }

  async followTeam(userId: string, teamId: string) {
    await this.prisma.teamFollow.upsert({
      where: { userId_teamId: { userId, teamId } },
      update: {},
      create: { userId, teamId },
    });
    return { followed: true };
  }

  async unfollowTeam(userId: string, teamId: string) {
    await this.prisma.teamFollow.deleteMany({ where: { userId, teamId } });
    return { followed: false };
  }

  async createReminder(userId: string, matchId: string, reminderAt: Date) {
    return this.prisma.matchReminder.upsert({
      where: { userId_matchId: { userId, matchId } },
      update: { reminderAt },
      create: { userId, matchId, reminderAt },
    });
  }
}
