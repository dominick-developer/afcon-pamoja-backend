import { Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { EventsService } from './events.service';

@ApiTags('Events')
@Controller('events')
export class EventsController {
  constructor(private readonly svc: EventsService) {}

  @Public() @Get('categories')
  categories() { return this.svc.listCategories(); }

  @Public() @Get()
  list(
    @Query('categoryId') categoryId?: string,
    @Query('search') search?: string,
    @Query('upcoming') upcoming?: string,
  ) {
    return this.svc.list({
      categoryId, search,
      upcoming: upcoming !== 'false',
    });
  }

  @ApiBearerAuth() @Get('me')
  myEvents(@CurrentUser() u: AuthUser) { return this.svc.myEvents(u.id); }

  @Public() @Get(':id')
  get(@Param('id') id: string) { return this.svc.getById(id); }

  @ApiBearerAuth() @Post(':id/register')
  register(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    return this.svc.register(u.id, id);
  }

  @ApiBearerAuth() @Delete(':id/register')
  unregister(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    return this.svc.unregister(u.id, id);
  }
}
