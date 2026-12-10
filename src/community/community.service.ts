import {
  BadRequestException, ForbiddenException, Injectable, NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class CommunityService {
  constructor(private readonly prisma: PrismaService) {}

  async createPost(userId: string, content: string) {
    return this.prisma.post.create({
      data: { userId, content, status: 'ACTIVE' },
      include: {
        user: { include: { profile: { select: { fullName: true, avatarUrl: true } } } },
      },
    });
  }

  async listPosts(params: { page?: number; limit?: number }) {
    const page = params.page ?? 1;
    const limit = Math.min(params.limit ?? 20, 50);
    const skip = (page - 1) * limit;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.post.findMany({
        where: { status: 'ACTIVE' },
        orderBy: { createdAt: 'desc' },
        skip, take: limit,
        include: {
          user: { include: { profile: { select: { fullName: true, avatarUrl: true } } } },
          media: true,
          _count: { select: { comments: true, reactions: true } },
        },
      }),
      this.prisma.post.count({ where: { status: 'ACTIVE' } }),
    ]);

    const postIds = items.map((p) => p.id);
    const myReactions = await this.prisma.reaction.findMany({
      where: { postId: { in: postIds } },
    });
    const reactionsByPost: Record<string, Record<string, number>> = {};
    for (const r of myReactions) {
      if (!reactionsByPost[r.postId]) reactionsByPost[r.postId] = {};
      reactionsByPost[r.postId][r.reactionType] = (reactionsByPost[r.postId][r.reactionType] ?? 0) + 1;
    }

    return {
      items: items.map((p) => ({
        id: p.id,
        content: p.content,
        status: p.status,
        createdAt: p.createdAt,
        author: {
          id: p.userId,
          fullName: p.user.profile?.fullName ?? 'Anonymous',
          avatarUrl: p.user.profile?.avatarUrl ?? null,
        },
        media: p.media.map((m) => m.mediaUrl),
        commentCount: p._count.comments,
        reactionCount: p._count.reactions,
        reactions: reactionsByPost[p.id] ?? {},
      })),
      meta: { page, limit, total },
    };
  }

  async getPost(id: string) {
    const p = await this.prisma.post.findUnique({
      where: { id },
      include: {
        user: { include: { profile: { select: { fullName: true, avatarUrl: true } } } },
        media: true,
        comments: {
          where: { status: 'active' },
          orderBy: { createdAt: 'asc' },
          take: 100,
        },
        reactions: true,
      },
    });
    if (!p) throw new NotFoundException('Post not found');
    if (p.status !== 'ACTIVE') throw new BadRequestException('Post is not available');

    const reactionCounts: Record<string, number> = {};
    for (const r of p.reactions) {
      reactionCounts[r.reactionType] = (reactionCounts[r.reactionType] ?? 0) + 1;
    }

    return {
      id: p.id,
      content: p.content,
      createdAt: p.createdAt,
      author: {
        id: p.userId,
        fullName: p.user.profile?.fullName ?? 'Anonymous',
        avatarUrl: p.user.profile?.avatarUrl ?? null,
      },
      media: p.media.map((m) => m.mediaUrl),
      comments: p.comments,
      reactions: reactionCounts,
    };
  }

  async createComment(userId: string, postId: string, content: string) {
    const post = await this.prisma.post.findUnique({ where: { id: postId } });
    if (!post || post.status !== 'ACTIVE') throw new NotFoundException('Post not found');
    return this.prisma.comment.create({
      data: { postId, userId, content, status: 'active' },
    });
  }

  async react(userId: string, postId: string, reactionType: any) {
    const post = await this.prisma.post.findUnique({ where: { id: postId } });
    if (!post || post.status !== 'ACTIVE') throw new NotFoundException('Post not found');
    return this.prisma.reaction.upsert({
      where: { postId_userId: { postId, userId } },
      update: { reactionType },
      create: { postId, userId, reactionType },
    });
  }

  async unreact(userId: string, postId: string) {
    await this.prisma.reaction.deleteMany({ where: { postId, userId } });
    return { removed: true };
  }

  async report(userId: string, dto: { targetType: any; targetId: string; reason: string; details?: string }) {
    if (dto.targetType === 'POST') {
      const p = await this.prisma.post.findUnique({ where: { id: dto.targetId } });
      if (!p) throw new NotFoundException('Post not found');
    } else if (dto.targetType === 'COMMENT') {
      const c = await this.prisma.comment.findUnique({ where: { id: dto.targetId } });
      if (!c) throw new NotFoundException('Comment not found');
    } else if (dto.targetType === 'EVENT') {
      const e = await this.prisma.event.findUnique({ where: { id: dto.targetId } });
      if (!e) throw new NotFoundException('Event not found');
    }

    return this.prisma.report.create({
      data: {
        reporterId: userId,
        targetType: dto.targetType,
        targetId: dto.targetId,
        reason: dto.reason,
        details: dto.details,
        status: 'PENDING',
      },
    });
  }

  async listFanGroups() {
    const groups = await this.prisma.fanGroup.findMany({
      include: { _count: { select: { members: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return groups.map((g) => ({
      id: g.id, name: g.name, description: g.description,
      memberCount: g._count.members,
    }));
  }

  async createFanGroup(userId: string, name: string, description?: string) {
    return this.prisma.fanGroup.create({
      data: { name, description, createdBy: userId },
    });
  }

  async joinFanGroup(userId: string, groupId: string) {
    const g = await this.prisma.fanGroup.findUnique({ where: { id: groupId } });
    if (!g) throw new NotFoundException('Group not found');
    return this.prisma.fanGroupMember.upsert({
      where: { groupId_userId: { groupId, userId } },
      update: { membershipStatus: 'active' },
      create: { groupId, userId, membershipStatus: 'active' },
    });
  }

  async leaveFanGroup(userId: string, groupId: string) {
    await this.prisma.fanGroupMember.deleteMany({ where: { groupId, userId } });
    return { left: true };
  }

  async myPredictions(userId: string) {
    return this.prisma.matchPrediction.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async submitPrediction(userId: string, matchId: string, home: number, away: number) {
    if (home < 0 || away < 0 || home > 20 || away > 20) {
      throw new BadRequestException('Score must be between 0 and 20');
    }
    const match = await this.prisma.match.findUnique({ where: { id: matchId } });
    if (!match) throw new NotFoundException('Match not found');
    if (match.status !== 'SCHEDULED') {
      throw new BadRequestException('Cannot predict on a match that has started');
    }
    if (match.kickoffAt < new Date()) {
      throw new BadRequestException('Match already started');
    }
    return this.prisma.matchPrediction.upsert({
      where: { userId_matchId: { userId, matchId } },
      update: { predictedHomeScore: home, predictedAwayScore: away },
      create: { userId, matchId, predictedHomeScore: home, predictedAwayScore: away },
    });
  }
}
