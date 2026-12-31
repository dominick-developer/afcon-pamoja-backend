import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { ProductsService } from './products.service';

@ApiTags('Business Products')
@ApiBearerAuth()
@Controller('businesses/me/products')
export class ProductsController {
    constructor(private readonly svc: ProductsService) { }

    @Get()
    list(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string, @Query() q: any) {
        return this.svc.list(u.id, businessId, q);
    }

    @Get('summary')
    summary(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string) {
        return this.svc.summary(u.id, businessId);
    }

    @Get(':id')
    getOne(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string, @Param('id') id: string) {
        return this.svc.getOne(u.id, businessId, id);
    }

    @Post()
    create(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string, @Body() dto: any) {
        return this.svc.create(u.id, businessId, dto);
    }

    @Patch(':id')
    update(
        @CurrentUser() u: AuthUser,
        @Query('businessId') businessId: string,
        @Param('id') id: string,
        @Body() dto: any,
    ) {
        return this.svc.update(u.id, businessId, id, dto);
    }

    @Post(':id/publish')
    publish(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string, @Param('id') id: string) {
        return this.svc.publish(u.id, businessId, id);
    }

    @Post(':id/archive')
    archive(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string, @Param('id') id: string) {
        return this.svc.archive(u.id, businessId, id);
    }

    @Post(':id/duplicate')
    duplicate(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string, @Param('id') id: string) {
        return this.svc.duplicate(u.id, businessId, id);
    }

    @Delete(':id')
    delete(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string, @Param('id') id: string) {
        return this.svc.delete(u.id, businessId, id);
    }

    @Get(':id/analytics')
    analytics(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string, @Param('id') id: string) {
        return this.svc.analytics(u.id, businessId, id);
    }
}