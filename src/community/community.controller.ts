import { Body, Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { CommunityService } from './community.service';
import {
  CreatePostDto, CreateCommentDto, ReactDto, CreateReportDto,
  CreateFanGroupDto, CreatePredictionDto,
} from './dto/community.dto';

@ApiTags('Community')
@Controller('community')
export class CommunityController {
  constructor(private readonly svc: CommunityService) {}

  @ApiBearerAuth() @Post('posts')
  create(@CurrentUser() u: AuthUser, @Body() dto: CreatePostDto) {
    return this.svc.createPost(u.id, dto.content);
  }

  @Public() @Get('posts')
  list(@Query('page') page?: string, @Query('limit') limit?: string) {
    return this.svc.listPosts({
      page: page ? parseInt(page) : 1,
      limit: limit ? parseInt(limit) : 20,
    });
  }

  @Public() @Get('posts/:id')
  getPost(@Param('id') id: string) { return this.svc.getPost(id); }

  @ApiBearerAuth() @Post('posts/:id/comments')
  comment(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: CreateCommentDto) {
    return this.svc.createComment(u.id, id, dto.content);
  }

  @ApiBearerAuth() @Post('posts/:id/reactions')
  react(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: ReactDto) {
    return this.svc.react(u.id, id, dto.reactionType);
  }

  @ApiBearerAuth() @Delete('posts/:id/reactions')
  unreact(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    return this.svc.unreact(u.id, id);
  }

  @ApiBearerAuth() @Post('reports')
  report(@CurrentUser() u: AuthUser, @Body() dto: CreateReportDto) {
    return this.svc.report(u.id, dto);
  }

  @Public() @Get('fan-groups')
  fanGroups() { return this.svc.listFanGroups(); }

  @ApiBearerAuth() @Post('fan-groups')
  createGroup(@CurrentUser() u: AuthUser, @Body() dto: CreateFanGroupDto) {
    return this.svc.createFanGroup(u.id, dto.name, dto.description);
  }

  @ApiBearerAuth() @Post('fan-groups/:id/join')
  join(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    return this.svc.joinFanGroup(u.id, id);
  }

  @ApiBearerAuth() @Delete('fan-groups/:id/leave')
  leave(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    return this.svc.leaveFanGroup(u.id, id);
  }

  @ApiBearerAuth() @Get('predictions/me')
  myPreds(@CurrentUser() u: AuthUser) { return this.svc.myPredictions(u.id); }

  @ApiBearerAuth() @Post('predictions')
  predict(@CurrentUser() u: AuthUser, @Body() dto: CreatePredictionDto) {
    return this.svc.submitPrediction(
      u.id, dto.matchId, Number(dto.predictedHomeScore), Number(dto.predictedAwayScore),
    );
  }
}
