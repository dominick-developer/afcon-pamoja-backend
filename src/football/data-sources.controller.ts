import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { DataSourcesService } from './data-sources.service';
import { CreateDataSourceDto, UpdateDataSourceDto } from './dto/data-source.dto';

@ApiTags('Admin — Data Sources')
@ApiBearerAuth()
@Controller('admin/football/data-sources')
@Roles('data_operator', 'data_verifier', 'football_editor', 'country_admin', 'super_admin')
export class DataSourcesController {
    constructor(private readonly service: DataSourcesService) { }

    @Get()
    list() { return this.service.list(); }

    @Get(':id')
    get(@Param('id') id: string) { return this.service.get(id); }

    @Post()
    @Roles('data_verifier', 'football_editor', 'country_admin', 'super_admin')
    create(@Body() dto: CreateDataSourceDto) { return this.service.create(dto); }

    @Patch(':id')
    @Roles('data_verifier', 'football_editor', 'country_admin', 'super_admin')
    update(@Param('id') id: string, @Body() dto: UpdateDataSourceDto) {
        return this.service.update(id, dto);
    }
}