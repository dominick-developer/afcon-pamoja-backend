import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { LocationsService } from './locations.service';
import { Public } from '../common/decorators/public.decorator';

@ApiTags('Locations')
@Controller('locations')
export class LocationsController {
  constructor(private readonly locations: LocationsService) {}

  @Public()
  @Get('countries')
  countries() {
    return this.locations.listCountries();
  }

  @Public()
  @Get('countries/:isoCode/regions')
  regions(@Param('isoCode') isoCode: string) {
    return this.locations.listRegions(isoCode);
  }

  @Public()
  @Get('countries/:isoCode/cities')
  citiesByCountry(@Param('isoCode') isoCode: string) {
    return this.locations.listCitiesByCountry(isoCode);
  }

  @Public()
  @Get('regions/:regionId/cities')
  citiesByRegion(@Param('regionId') regionId: string) {
    return this.locations.listCities(regionId);
  }
}