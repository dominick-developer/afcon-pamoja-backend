import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Public } from '../common/decorators/public.decorator';
import { NewsService } from './news.service';

@ApiTags('News')
@Controller('news')
export class NewsController {
    constructor(private readonly news: NewsService) { }

    @Public() @Get()
    list(
        @Query('category') category?: string,
        @Query('tag') tag?: string,
        @Query('limit') limit?: string,
    ) {
        return this.news.listPublished({
            category,
            tag,
            limit: limit ? parseInt(limit) : 50,
        });
    }

    @Public() @Get(':slug')
    get(@Param('slug') slug: string) {
        return this.news.getPublishedBySlug(slug);
    }
}