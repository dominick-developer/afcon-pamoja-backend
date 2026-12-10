import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CountriesService } from './countries.service';
import { Public } from '../common/decorators/public.decorator';

@ApiTags('Countries')
@Controller('countries')
export class CountriesController {
  constructor(private readonly countries: CountriesService) {}

  @Public() @Get()
  findAll() { return this.countries.findAll(); }

  @Public() @Get(':code')
  findByCode(@Param('code') code: string) {
    return this.countries.findByCode(code);
  }
}
