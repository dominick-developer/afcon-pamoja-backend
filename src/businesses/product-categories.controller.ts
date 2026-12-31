import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { ProductCategoriesService } from './product-categories.service';

@ApiTags('Business Product Categories')
@ApiBearerAuth()
@Controller('businesses/me/product-categories')
export class ProductCategoriesController {
    constructor(private readonly svc: ProductCategoriesService) { }

    @Get()
    list(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string) {
        return this.svc.list(u.id, businessId);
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

    @Delete(':id')
    delete(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string, @Param('id') id: string) {
        return this.svc.delete(u.id, businessId, id);
    }
}