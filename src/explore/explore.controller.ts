import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ExploreService } from './explore.service';
import { ExploreDestinationsQueryDto } from './dto/explore-destinations-query.dto';
import { Public } from '../common/decorators/public.decorator';

@ApiTags('Explore')
@Controller('explore')
export class ExploreController {
    constructor(private readonly explore: ExploreService) { }

    @Public()
    @Get(':country/categories')
    getCategories(@Param('country') country: string) {
        return this.explore.getCategories(country);
    }

    @Public()
    @Get(':country/destinations')
    getDestinations(
        @Param('country') country: string,
        @Query() query: ExploreDestinationsQueryDto,
    ) {
        return this.explore.getDestinations(country, query);
    }

    @Public()
    @Get(':country/destinations/filters')
    getDestinationFilters(@Param('country') country: string) {
        return this.explore.getDestinationFilters(country);
    }
}