import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { AccommodationService } from './accommodation.service';

@ApiTags('Accommodation')
@Controller('accommodations')
export class AccommodationController {
  constructor(private readonly svc: AccommodationService) {}

  @Public() @Get()
  list(
    @Query('search') search?: string,
    @Query('city') city?: string,
    @Query('countryId') countryId?: string,
  ) { return this.svc.list({ search, city, countryId }); }

  @Public() @Get(':id')
  get(@Param('id') id: string) { return this.svc.getById(id); }

  @Public() @Get(':id/availability')
  async availability(
    @Param('id') _id: string,
    @Query('unitId') unitId: string,
    @Query('from') from: string,
    @Query('to') to: string,
  ) { return this.svc.checkAvailability(unitId, from, to); }
}
