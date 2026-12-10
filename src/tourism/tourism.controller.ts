import { Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { TourismService } from './tourism.service';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';

@ApiTags('Tourism')
@Controller('destinations')
export class TourismController {
  constructor(private readonly tourism: TourismService) {}

  @Public() @Get('categories')
  categories() { return this.tourism.listCategories(); }

  @Public() @Get()
  list(@Query('countryId') countryId?: string, @Query('categoryId') categoryId?: string, @Query('search') search?: string) {
    return this.tourism.listDestinations({ countryId, categoryId, search });
  }

  @Public() @Get('nearby')
  nearby(@Query('lat') lat: string, @Query('lng') lng: string, @Query('radius') radius?: string) {
    return this.tourism.nearby(parseFloat(lat), parseFloat(lng), radius ? parseInt(radius) : 100);
  }

  @ApiBearerAuth() @Get('favorites/me')
  myFavorites(@CurrentUser() user: AuthUser) { return this.tourism.listFavorites(user.id); }

  @Public() @Get(':id')
  get(@Param('id') id: string) { return this.tourism.getDestination(id); }

  @ApiBearerAuth() @Post(':id/favorite')
  favorite(@CurrentUser() user: AuthUser, @Param('id') id: string) { return this.tourism.favorite(user.id, id); }

  @ApiBearerAuth() @Delete(':id/favorite')
  unfavorite(@CurrentUser() user: AuthUser, @Param('id') id: string) { return this.tourism.unfavorite(user.id, id); }
}
