import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { TourGuidesService } from './tour-guides.service';

@ApiTags('Tour Guides')
@Controller('tour-guides')
export class TourGuidesController {
  constructor(private readonly svc: TourGuidesService) {}

  @Public() @Get()
  list(@Query('search') search?: string, @Query('language') language?: string) {
    return this.svc.list({ search, language });
  }

  @Public() @Get(':id')
  get(@Param('id') id: string) {
    return this.svc.getById(id);
  }
}
