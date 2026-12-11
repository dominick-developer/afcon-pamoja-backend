import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { BusinessesService } from './businesses.service';
import { RegisterBusinessDto } from './dto/register-business.dto';
import { Public } from '../common/decorators/public.decorator';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { UpdateBusinessDto } from './dto/update-business.dto';
import { Put } from '@nestjs/common';

@ApiTags('Businesses')
@Controller('businesses')
export class BusinessesController {
  constructor(private readonly businesses: BusinessesService) {}

  @Public() @Get('categories')
  categories() { return this.businesses.listCategories(); }

  @Public() @Get()
  list(@Query('countryId') countryId?: string, @Query('categoryId') categoryId?: string, @Query('search') search?: string) {
    return this.businesses.listPublic({ countryId, categoryId, search });
  }

  @ApiBearerAuth() @Get('me')
  mine(@CurrentUser() user: AuthUser) { return this.businesses.getMine(user.id); }

  @ApiBearerAuth() @Post()
  register(@CurrentUser() user: AuthUser, @Body() dto: RegisterBusinessDto) {
    return this.businesses.register(user.id, dto);
  }

  @ApiBearerAuth() @Post(':id/verification')
  verify(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { documentType: string; documentReference: string },
  ) { return this.businesses.submitVerification(user.id, id, body.documentType, body.documentReference); }
@ApiBearerAuth()
@Put(':id')
updateBusiness(
  @CurrentUser() user: AuthUser,
  @Param('id') id: string,
  @Body() dto: UpdateBusinessDto,
) {
  return this.businesses.updateBusiness(user.id, id, dto);
}

@ApiBearerAuth()
@Post(':id/submit')
submitForReview(
  @CurrentUser() user: AuthUser,
  @Param('id') id: string,
) {
  return this.businesses.submitForReview(user.id, id);
}
  @ApiBearerAuth() @Post(':id/reviews')
  review(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { rating: number; comment?: string },
  ) { return this.businesses.addReview(user.id, id, body.rating, body.comment); }

  @Public() @Get(':id')
  get(@Param('id') id: string) { return this.businesses.getPublic(id); }
}
