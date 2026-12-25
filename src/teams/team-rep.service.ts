import {
    BadRequestException, ForbiddenException, Injectable, NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import {
    ApplyTeamRepDto, InviteStaffDto, RejectApplicationDto,
    SubmitAnnouncementDto, UpdateStaffRoleDto,
} from './dto/team-rep.dto';

@Injectable()
export class TeamRepService {
    constructor(private readonly prisma: PrismaService) { }

    // ══════════════ APPLICATIONS ══════════════

    async applyAsOwner(userId: string, teamId: string, dto: ApplyTeamRepDto) {
        const team = await this.prisma.team.findUnique({ where: { id: teamId } });
        if (!team) throw new NotFoundException('Team not found');

        const existing = await this.prisma.teamRepresentative.findUnique({
            where: { userId_teamId: { userId, teamId } },
        });
        if (existing) {
            throw new BadRequestException(
                `Already have a representative record (${existing.status})`,
            );
        }

        const activeOwner = await this.prisma.teamRepresentative.findFirst({
            where: { teamId, role: 'owner', status: 'active' },
        });
        if (activeOwner) {
            throw new BadRequestException('Team already has an active owner');
        }

        return this.prisma.teamRepresentative.create({
            data: {
                userId,
                teamId,
                role: 'owner',
                status: 'pending',
            },
        });
    }

    async myApplications(userId: string) {
        return this.prisma.teamRepresentative.findMany({
            where: { userId },
            orderBy: { createdAt: 'desc' },
            include: {
                team: { select: { id: true, name: true, code: true, logoUrl: true } },
            },
        });
    }

    // ══════════════ TEAM PORTAL ══════════════

    async getMyTeam(userId: string, teamId: string) {
        const rep = await this.requireActiveRep(userId, teamId);
        const [team, staff, announcements] = await Promise.all([
            this.prisma.team.findUnique({
                where: { id: teamId },
                include: {
                    country: { select: { id: true, isoCode: true, name: true } },
                    _count: { select: { followers: true, players: true } },
                },
            }),
            this.prisma.teamRepresentative.findMany({
                where: { teamId, status: 'active' },
                include: {
                    user: { select: { id: true, email: true, phone: true, profile: { select: { fullName: true } } } },
                },
                orderBy: { createdAt: 'asc' },
            }),
            this.prisma.teamAnnouncement.findMany({
                where: { teamId },
                orderBy: { createdAt: 'desc' },
                take: 20,
            }),
        ]);

        return {
            team,
            myRole: rep.role,
            staff: staff.map((s) => ({
                userId: s.userId,
                email: s.user.email,
                fullName: s.user.profile?.fullName ?? '',
                role: s.role,
                joinedAt: s.createdAt,
            })),
            announcements,
        };
    }

    // ══════════════ ANNOUNCEMENTS ══════════════

    async submitAnnouncement(userId: string, teamId: string, dto: SubmitAnnouncementDto) {
        const rep = await this.requireActiveRep(userId, teamId);
        if (rep.role === 'analyst') {
            throw new ForbiddenException('Analysts cannot submit announcements');
        }
        return this.prisma.teamAnnouncement.create({
            data: {
                teamId,
                title: dto.title.trim(),
                body: dto.body,
                coverUrl: dto.coverUrl,
                submittedBy: userId,
                status: 'pending',
            },
        });
    }

    async listAnnouncements(userId: string, teamId: string) {
        await this.requireActiveRep(userId, teamId);
        return this.prisma.teamAnnouncement.findMany({
            where: { teamId },
            orderBy: { createdAt: 'desc' },
            take: 100,
        });
    }

    // ══════════════ STAFF MANAGEMENT ══════════════

    async listStaff(userId: string, teamId: string) {
        await this.requireOwner(userId, teamId);
        const staff = await this.prisma.teamRepresentative.findMany({
            where: { teamId, status: 'active' },
            include: {
                user: { select: { id: true, email: true, phone: true, profile: { select: { fullName: true } } } },
            },
            orderBy: { createdAt: 'asc' },
        });
        return staff.map((s) => ({
            userId: s.userId,
            email: s.user.email,
            fullName: s.user.profile?.fullName ?? '',
            role: s.role,
            joinedAt: s.createdAt,
        }));
    }

    async inviteStaff(userId: string, teamId: string, dto: InviteStaffDto) {
        await this.requireOwner(userId, teamId);
        if (dto.role === 'owner') {
            throw new BadRequestException('Use transfer ownership flow for owner role');
        }

        const target = await this.prisma.user.findUnique({ where: { email: dto.email } });
        if (!target) throw new NotFoundException('User not found');

        const existing = await this.prisma.teamRepresentative.findUnique({
            where: { userId_teamId: { userId: target.id, teamId } },
        });
        if (existing) {
            throw new BadRequestException(
                `User already has a record for this team (${existing.status})`,
            );
        }

        return this.prisma.teamRepresentative.create({
            data: {
                userId: target.id,
                teamId,
                role: dto.role,
                status: 'pending',
                invitedBy: userId,
            },
        });
    }

    async updateStaffRole(userId: string, teamId: string, targetUserId: string, dto: UpdateStaffRoleDto) {
        await this.requireOwner(userId, teamId);
        if (targetUserId === userId) {
            throw new BadRequestException('Cannot change your own role');
        }
        if (dto.role === 'owner') {
            throw new BadRequestException('Use transfer ownership flow');
        }
        const existing = await this.prisma.teamRepresentative.findUnique({
            where: { userId_teamId: { userId: targetUserId, teamId } },
        });
        if (!existing || existing.status !== 'active') {
            throw new NotFoundException('Active staff member not found');
        }
        return this.prisma.teamRepresentative.update({
            where: { id: existing.id },
            data: { role: dto.role },
        });
    }

    async removeStaff(userId: string, teamId: string, targetUserId: string) {
        await this.requireOwner(userId, teamId);
        if (targetUserId === userId) {
            throw new BadRequestException('Cannot remove yourself');
        }
        const existing = await this.prisma.teamRepresentative.findUnique({
            where: { userId_teamId: { userId: targetUserId, teamId } },
        });
        if (!existing) throw new NotFoundException('Staff member not found');
        await this.prisma.teamRepresentative.update({
            where: { id: existing.id },
            data: { status: 'revoked' },
        });
        return { revoked: true };
    }

    // ══════════════ ADMIN ══════════════

    async adminListApplications(status?: string) {
        return this.prisma.teamRepresentative.findMany({
            where: status ? { status } : {},
            orderBy: { createdAt: 'desc' },
            take: 200,
            include: {
                team: { select: { id: true, name: true, code: true } },
                user: { select: { id: true, email: true, phone: true, profile: { select: { fullName: true } } } },
            },
        });
    }

    async adminApproveApplication(adminId: string, id: string) {
        const rep = await this.prisma.teamRepresentative.findUnique({ where: { id } });
        if (!rep) throw new NotFoundException('Application not found');
        if (rep.status !== 'pending') {
            throw new BadRequestException(`Cannot approve — status is ${rep.status}`);
        }
        return this.prisma.teamRepresentative.update({
            where: { id },
            data: {
                status: 'active',
                approvedBy: adminId,
                approvedAt: new Date(),
            },
        });
    }

    async adminRejectApplication(adminId: string, id: string, dto: RejectApplicationDto) {
        const rep = await this.prisma.teamRepresentative.findUnique({ where: { id } });
        if (!rep) throw new NotFoundException('Application not found');
        if (rep.status !== 'pending') {
            throw new BadRequestException(`Cannot reject — status is ${rep.status}`);
        }
        return this.prisma.teamRepresentative.update({
            where: { id },
            data: {
                status: 'rejected',
                approvedBy: adminId,
                approvedAt: new Date(),
                rejectionReason: dto.reason,
            },
        });
    }

    async adminSuspendRep(id: string) {
        const rep = await this.prisma.teamRepresentative.findUnique({ where: { id } });
        if (!rep) throw new NotFoundException('Rep not found');
        return this.prisma.teamRepresentative.update({
            where: { id },
            data: { status: 'suspended' },
        });
    }

    async adminListAnnouncements(status?: string) {
        return this.prisma.teamAnnouncement.findMany({
            where: status ? { status } : {},
            orderBy: { createdAt: 'desc' },
            take: 200,
            include: {
                team: { select: { id: true, name: true, code: true } },
                submittedByUser: { select: { id: true, email: true } },
            },
        });
    }

    async adminApproveAnnouncement(adminId: string, id: string) {
        const a = await this.prisma.teamAnnouncement.findUnique({ where: { id } });
        if (!a) throw new NotFoundException('Announcement not found');
        if (a.status !== 'pending') {
            throw new BadRequestException(`Cannot approve — status is ${a.status}`);
        }
        return this.prisma.teamAnnouncement.update({
            where: { id },
            data: {
                status: 'published',
                reviewedBy: adminId,
                reviewedAt: new Date(),
                publishedAt: new Date(),
            },
        });
    }

    async adminRejectAnnouncement(adminId: string, id: string, dto: RejectApplicationDto) {
        const a = await this.prisma.teamAnnouncement.findUnique({ where: { id } });
        if (!a) throw new NotFoundException('Announcement not found');
        if (a.status !== 'pending') {
            throw new BadRequestException(`Cannot reject — status is ${a.status}`);
        }
        return this.prisma.teamAnnouncement.update({
            where: { id },
            data: {
                status: 'rejected',
                reviewedBy: adminId,
                reviewedAt: new Date(),
                rejectionReason: dto.reason,
            },
        });
    }

    // ══════════════ HELPERS ══════════════

    private async requireActiveRep(userId: string, teamId: string) {
        const rep = await this.prisma.teamRepresentative.findUnique({
            where: { userId_teamId: { userId, teamId } },
        });
        if (!rep || rep.status !== 'active') {
            throw new ForbiddenException('Not an active representative for this team');
        }
        return rep;
    }

    private async requireOwner(userId: string, teamId: string) {
        const rep = await this.requireActiveRep(userId, teamId);
        if (rep.role !== 'owner') {
            throw new ForbiddenException('Only team owner can perform this action');
        }
        return rep;
    }
}