import {
    BadRequestException, ForbiddenException, Injectable, NotFoundException,
} from '@nestjs/common';
import { MatchDataStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import {
    CreateMatchDto, CreateMatchEventDto, CreateTeamDto, RejectChangeLogDto,
    UpdateMatchEventDto, UpdateMatchMetaDto, UpdateMatchStatusDto,
    UpdateScoreDto, UpdateTeamDto, VerifyTeamDto,
} from './dto/admin-football.dto';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class AdminFootballService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly notifications: NotificationsService,
    ) { }

    private toJson(v: any): Prisma.InputJsonValue {
        return JSON.parse(JSON.stringify(v ?? null));
    }

    // ══════════════ TEAMS ══════════════

    async createTeam(operatorId: string, dto: CreateTeamDto) {
        if (dto.countryId) {
            const c = await this.prisma.country.findUnique({ where: { id: dto.countryId } });
            if (!c) throw new BadRequestException('Invalid countryId');
        }
        if (dto.code) {
            const dup = await this.prisma.team.findUnique({ where: { code: dto.code.toUpperCase() } });
            if (dup) throw new BadRequestException(`Team code ${dto.code} already exists`);
        }
        return this.prisma.team.create({
            data: {
                name: dto.name.trim(),
                code: dto.code?.toUpperCase(),
                countryId: dto.countryId,
                logoUrl: dto.logoUrl,
                teamType: dto.teamType,
                verificationStatus: 'pending',
            },
        });
    }

    async updateTeam(id: string, dto: UpdateTeamDto) {
        const team = await this.prisma.team.findUnique({ where: { id } });
        if (!team) throw new NotFoundException('Team not found');
        if (dto.code && dto.code.toUpperCase() !== team.code) {
            const dup = await this.prisma.team.findUnique({ where: { code: dto.code.toUpperCase() } });
            if (dup) throw new BadRequestException(`Team code ${dto.code} already exists`);
        }
        return this.prisma.team.update({
            where: { id },
            data: {
                ...(dto.name !== undefined && { name: dto.name.trim() }),
                ...(dto.code !== undefined && { code: dto.code.toUpperCase() }),
                ...(dto.countryId !== undefined && { countryId: dto.countryId }),
                ...(dto.logoUrl !== undefined && { logoUrl: dto.logoUrl }),
                ...(dto.teamType !== undefined && { teamType: dto.teamType }),
            },
        });
    }

    async verifyTeam(verifierId: string, id: string, dto: VerifyTeamDto) {
        const team = await this.prisma.team.findUnique({ where: { id } });
        if (!team) throw new NotFoundException('Team not found');
        return this.prisma.team.update({
            where: { id },
            data: {
                verificationStatus: dto.status,
                verifiedAt: dto.status === 'verified' ? new Date() : null,
                verifiedBy: dto.status === 'verified' ? verifierId : null,
            },
        });
    }

    // ══════════════ ADMIN LIST ══════════════

    async listAdminTeams(query?: {
        search?: string; teamType?: string; verificationStatus?: string;
    }) {
        const where: any = {};
        if (query?.teamType) where.teamType = query.teamType;
        if (query?.verificationStatus) where.verificationStatus = query.verificationStatus;
        if (query?.search) {
            where.OR = [
                { name: { contains: query.search, mode: 'insensitive' } },
                { code: { contains: query.search, mode: 'insensitive' } },
            ];
        }
        return this.prisma.team.findMany({
            where,
            orderBy: { name: 'asc' },
            include: {
                country: { select: { id: true, isoCode: true, name: true } },
                _count: { select: { followers: true, players: true } },
            },
        });
    }

    async listAdminMatches(query?: {
        status?: string; dataStatus?: string; tournamentId?: string;
    }) {
        const where: any = {};
        if (query?.status) where.status = query.status;
        if (query?.dataStatus) where.dataStatus = query.dataStatus;
        if (query?.tournamentId) where.tournamentId = query.tournamentId;
        return this.prisma.match.findMany({
            where,
            orderBy: { kickoffAt: 'desc' },
            take: 200,
            include: {
                homeTeam: { select: { id: true, name: true, code: true } },
                awayTeam: { select: { id: true, name: true, code: true } },
                tournament: { select: { id: true, name: true } },
                score: true,
            },
        });
    }

    // ══════════════ MATCHES ══════════════

    async createMatch(operatorId: string, dto: CreateMatchDto) {
        if (dto.homeTeamId === dto.awayTeamId) {
            throw new BadRequestException('Home and away teams must be different');
        }
        const [t, home, away] = await Promise.all([
            this.prisma.tournament.findUnique({ where: { id: dto.tournamentId } }),
            this.prisma.team.findUnique({ where: { id: dto.homeTeamId } }),
            this.prisma.team.findUnique({ where: { id: dto.awayTeamId } }),
        ]);
        if (!t) throw new BadRequestException('Invalid tournamentId');
        if (!home) throw new BadRequestException('Invalid homeTeamId');
        if (!away) throw new BadRequestException('Invalid awayTeamId');

        if (dto.seasonId) {
            const s = await this.prisma.season.findUnique({ where: { id: dto.seasonId } });
            if (!s) throw new BadRequestException('Invalid seasonId');
            if (s.tournamentId !== dto.tournamentId) {
                throw new BadRequestException('seasonId does not belong to tournamentId');
            }
        }

        const match = await this.prisma.match.create({
            data: {
                tournamentId: dto.tournamentId,
                seasonId: dto.seasonId,
                stageId: dto.stageId,
                homeTeamId: dto.homeTeamId,
                awayTeamId: dto.awayTeamId,
                venueId: dto.venueId,
                kickoffAt: new Date(dto.kickoffAt),
                round: dto.round,
                status: 'SCHEDULED',
                dataStatus: 'PENDING_APPROVAL',
                sourceReference: dto.sourceReference,
            },
        });

        await this.prisma.dataChangeLog.create({
            data: {
                entityType: 'match',
                entityId: match.id,
                changeType: 'create',
                newValue: this.toJson(match),
                operatorId,
                sourceId: dto.sourceId,
                matchId: match.id,
                status: 'PENDING',
            },
        });

        return match;
    }

    async updateMatchMeta(id: string, dto: UpdateMatchMetaDto) {
        const match = await this.prisma.match.findUnique({ where: { id } });
        if (!match) throw new NotFoundException('Match not found');
        if (match.status !== 'SCHEDULED') {
            throw new BadRequestException(
                'Metadata update for LIVE/FINISHED matches must go through change log',
            );
        }
        return this.prisma.match.update({
            where: { id },
            data: {
                ...(dto.venueId !== undefined && { venueId: dto.venueId }),
                ...(dto.kickoffAt !== undefined && { kickoffAt: new Date(dto.kickoffAt) }),
                ...(dto.round !== undefined && { round: dto.round }),
                ...(dto.stageId !== undefined && { stageId: dto.stageId }),
                ...(dto.seasonId !== undefined && { seasonId: dto.seasonId }),
            },
        });
    }

    async submitScoreChange(operatorId: string, matchId: string, dto: UpdateScoreDto) {
        await this.ensureMatch(matchId);
        const old = await this.prisma.matchScore.findUnique({ where: { matchId } });
        return this.prisma.dataChangeLog.create({
            data: {
                entityType: 'match',
                entityId: matchId,
                changeType: 'update',
                oldValue: this.toJson({ homeScore: old?.homeScore ?? 0, awayScore: old?.awayScore ?? 0 }),
                newValue: this.toJson({ homeScore: dto.homeScore, awayScore: dto.awayScore }),
                operatorId,
                sourceId: dto.sourceId,
                matchId,
                status: 'PENDING',
            },
        });
    }

    async submitStatusChange(operatorId: string, matchId: string, dto: UpdateMatchStatusDto) {
        const match = await this.ensureMatch(matchId);
        return this.prisma.dataChangeLog.create({
            data: {
                entityType: 'match',
                entityId: matchId,
                changeType: 'update',
                oldValue: this.toJson({ status: match.status }),
                newValue: this.toJson({ status: dto.status }),
                operatorId,
                sourceId: dto.sourceId,
                matchId,
                status: 'PENDING',
            },
        });
    }

    async submitEventCreate(operatorId: string, matchId: string, dto: CreateMatchEventDto) {
        const match = await this.ensureMatch(matchId);
        if (dto.teamId !== match.homeTeamId && dto.teamId !== match.awayTeamId) {
            throw new BadRequestException('Team is not part of this match');
        }
        return this.prisma.dataChangeLog.create({
            data: {
                entityType: 'match_event',
                entityId: matchId,
                changeType: 'create',
                newValue: this.toJson({ ...dto, matchId }),
                operatorId,
                sourceId: dto.sourceId,
                matchId,
                status: 'PENDING',
            },
        });
    }

    async submitEventUpdate(operatorId: string, matchId: string, eventId: string, dto: UpdateMatchEventDto) {
        await this.ensureMatch(matchId);
        const ev = await this.prisma.matchEvent.findUnique({ where: { id: eventId } });
        if (!ev || ev.matchId !== matchId) throw new NotFoundException('Match event not found');
        return this.prisma.dataChangeLog.create({
            data: {
                entityType: 'match_event',
                entityId: eventId,
                changeType: 'update',
                oldValue: this.toJson(ev),
                newValue: this.toJson(dto),
                operatorId,
                matchId,
                status: 'PENDING',
            },
        });
    }

    async submitEventDelete(operatorId: string, matchId: string, eventId: string) {
        await this.ensureMatch(matchId);
        const ev = await this.prisma.matchEvent.findUnique({ where: { id: eventId } });
        if (!ev || ev.matchId !== matchId) throw new NotFoundException('Match event not found');
        return this.prisma.dataChangeLog.create({
            data: {
                entityType: 'match_event',
                entityId: eventId,
                changeType: 'delete',
                oldValue: this.toJson(ev),
                operatorId,
                matchId,
                status: 'PENDING',
            },
        });
    }

    // ══════════════ APPROVAL ══════════════

    listChangeLogs(status?: string) {
        return this.prisma.dataChangeLog.findMany({
            where: status ? { status: status as any } : {},
            orderBy: { createdAt: 'desc' },
            take: 200,
            include: {
                source: { select: { id: true, name: true, sourceType: true } },
                match: {
                    select: {
                        id: true, homeTeamId: true, awayTeamId: true,
                        homeTeam: { select: { name: true } },
                        awayTeam: { select: { name: true } },
                    },
                },
            },
        });
    }

    async getChangeLog(id: string) {
        const log = await this.prisma.dataChangeLog.findUnique({
            where: { id },
            include: { source: true, match: { include: { homeTeam: true, awayTeam: true } } },
        });
        if (!log) throw new NotFoundException('Change log not found');
        return log;
    }

    async approveChangeLog(verifierId: string, id: string) {
        const log = await this.prisma.dataChangeLog.findUnique({ where: { id } });
        if (!log) throw new NotFoundException('Change log not found');
        if (log.status !== 'PENDING') throw new BadRequestException(`Cannot approve — status is ${log.status}`);
        if (log.operatorId === verifierId) {
            throw new ForbiddenException('Maker-checker: you cannot approve your own change');
        }
        await this.applyChange(log);
        return this.prisma.dataChangeLog.update({
            where: { id },
            data: { status: 'APPROVED', verifierId, reviewedAt: new Date() },
        });
    }

    async rejectChangeLog(verifierId: string, id: string, dto: RejectChangeLogDto) {
        const log = await this.prisma.dataChangeLog.findUnique({ where: { id } });
        if (!log) throw new NotFoundException('Change log not found');
        if (log.status !== 'PENDING') throw new BadRequestException(`Cannot reject — status is ${log.status}`);
        if (log.operatorId === verifierId) {
            throw new ForbiddenException('Maker-checker: you cannot reject your own change');
        }
        return this.prisma.dataChangeLog.update({
            where: { id },
            data: {
                status: 'REJECTED',
                verifierId,
                rejectionReason: dto.reason,
                reviewedAt: new Date(),
            },
        });
    }

    // ══════════════ APPLY ══════════════

    private async applyChange(log: any) {
        const { entityType, changeType, entityId, newValue } = log;

        if (entityType === 'match' && changeType === 'create') {
            await this.prisma.match.update({
                where: { id: entityId },
                data: { dataStatus: MatchDataStatus.PUBLISHED, lastUpdatedAt: new Date() },
            });
            return;
        }

        if (entityType === 'match' && changeType === 'update') {
            const nv = newValue as any;
            if (typeof nv.homeScore === 'number' && typeof nv.awayScore === 'number') {
                await this.prisma.matchScore.upsert({
                    where: { matchId: entityId },
                    create: { matchId: entityId, homeScore: nv.homeScore, awayScore: nv.awayScore },
                    update: { homeScore: nv.homeScore, awayScore: nv.awayScore },
                });
                await this.prisma.match.update({
                    where: { id: entityId },
                    data: { lastUpdatedAt: new Date() },
                });
            } else if (nv.status) {
                await this.prisma.match.update({
                    where: { id: entityId },
                    data: { status: nv.status, lastUpdatedAt: new Date() },
                });
                if (nv.status === 'FINISHED') {
                    await this.notifications.notifyMatchFinished(entityId);
                }
            }
            return;
        }

        if (entityType === 'match_event' && changeType === 'create') {
            const nv = newValue as any;
            await this.prisma.matchEvent.create({
                data: {
                    matchId: nv.matchId,
                    eventType: nv.eventType,
                    minute: nv.minute,
                    teamId: nv.teamId,
                    playerId: nv.playerId ?? null,
                    playerName: nv.playerName ?? null,
                    detail: nv.detail ?? null,
                    sourceReference: nv.sourceReference ?? null,
                    dataStatus: MatchDataStatus.PUBLISHED,
                },
            });

            if (nv.eventType === 'GOAL' || nv.eventType === 'OWN_GOAL') {
                const match = await this.prisma.match.findUnique({ where: { id: nv.matchId } });
                if (match) {
                    const scoringTeamId =
                        nv.eventType === 'GOAL'
                            ? nv.teamId
                            : nv.teamId === match.homeTeamId
                                ? match.awayTeamId
                                : match.homeTeamId;
                    await this.notifications.notifyMatchGoal({
                        matchId: nv.matchId,
                        scoringTeamId,
                        minute: nv.minute,
                        eventType: nv.eventType,
                    });
                }
            }
            return;
        }

        if (entityType === 'match_event' && changeType === 'update') {
            const nv = newValue as any;
            await this.prisma.matchEvent.update({
                where: { id: entityId },
                data: {
                    ...(nv.eventType !== undefined && { eventType: nv.eventType }),
                    ...(nv.minute !== undefined && { minute: nv.minute }),
                    ...(nv.teamId !== undefined && { teamId: nv.teamId }),
                    ...(nv.playerId !== undefined && { playerId: nv.playerId }),
                    ...(nv.playerName !== undefined && { playerName: nv.playerName }),
                    ...(nv.detail !== undefined && { detail: nv.detail }),
                },
            });
            return;
        }

        if (entityType === 'match_event' && changeType === 'delete') {
            await this.prisma.matchEvent.delete({ where: { id: entityId } }).catch(() => { });
            return;
        }

        throw new BadRequestException(`Unsupported change: ${entityType}/${changeType}`);
    }

    private async ensureMatch(id: string) {
        const m = await this.prisma.match.findUnique({ where: { id } });
        if (!m) throw new NotFoundException('Match not found');
        return m;
    }
}