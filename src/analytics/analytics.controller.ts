import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { AnalyticsService } from './analytics.service';

@ApiTags('Businesses')
@Controller('businesses/me')
export class AnalyticsController {
    constructor(private readonly analytics: AnalyticsService) { }

    @ApiBearerAuth()
    @Get('analytics')
    list(@CurrentUser() user: AuthUser) {
        return this.analytics.overview(user.id);
    }
}