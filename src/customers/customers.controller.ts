import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { CustomersService } from './customers.service';

@ApiTags('Businesses')
@Controller('businesses/me')
export class CustomersController {
    constructor(private readonly customers: CustomersService) { }

    @ApiBearerAuth()
    @Get('customers')
    list(@CurrentUser() user: AuthUser) {
        return this.customers.listForOwner(user.id);
    }
}