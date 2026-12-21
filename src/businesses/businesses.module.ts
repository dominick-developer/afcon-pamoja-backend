import { Module } from '@nestjs/common';
import { BusinessesController } from './businesses.controller';
import { BusinessesService } from './businesses.service';
import { DocumentsController } from './documents.controller';
import { DocumentsService } from './documents.service';

@Module({
    controllers: [BusinessesController, DocumentsController],
    providers: [BusinessesService, DocumentsService],
    exports: [BusinessesService],
})
export class BusinessesModule { }