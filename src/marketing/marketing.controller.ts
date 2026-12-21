import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { MarketingService } from './marketing.service';

@ApiTags('Businesses')
@Controller('businesses/me')
export class MarketingController {
    constructor(private readonly marketing: MarketingService) { }

    @ApiBearerAuth()
    @Get('marketing')
    list(@CurrentUser() user: AuthUser) {
        return this.marketing.listForOwner(user.id);
    }
}