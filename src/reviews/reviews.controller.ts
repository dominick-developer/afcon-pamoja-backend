import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { ReviewsService } from './reviews.service';

@ApiTags('Businesses')
@Controller('businesses/me')
export class ReviewsController {
    constructor(private readonly reviews: ReviewsService) { }

    @ApiBearerAuth()
    @Get('reviews')
    list(@CurrentUser() user: AuthUser) {
        return this.reviews.listForOwner(user.id);
    }
}