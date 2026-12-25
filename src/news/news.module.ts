import { Module } from '@nestjs/common';
import { NewsService } from './news.service';
import { NewsController } from './news.controller';
import {
    AdminNewsController, AdminPartnersController, PartnerNewsController,
} from './admin-news.controller';

@Module({
    controllers: [
        NewsController,
        PartnerNewsController,
        AdminNewsController,
        AdminPartnersController,
    ],
    providers: [NewsService],
})
export class NewsModule { }