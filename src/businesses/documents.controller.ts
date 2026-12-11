import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Response } from 'express';
import { DocumentsService } from './documents.service';
import {
  AuthUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';

@ApiTags('Business Documents')
@ApiBearerAuth()
@Controller('businesses/:businessId/documents')
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Post()
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  upload(
    @CurrentUser() user: AuthUser,
    @Param('businessId') businessId: string,
    @UploadedFile() file: Express.Multer.File,
    @Body() body: { documentType: string },
  ) {
    return this.documents.save({
      userId: user.id,
      businessId,
      documentType: body.documentType,
      file,
    });
  }

  @Get(':docId')
  async download(
    @CurrentUser() user: AuthUser,
    @Param('businessId') businessId: string,
    @Param('docId') docId: string,
    @Res() res: Response,
  ) {
    const meta = await this.documents.resolveForDownload({
      userId: user.id,
      businessId,
      docId,
    });
    res.setHeader('Content-Type', meta.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${meta.originalName}"`,
    );
    res.sendFile(meta.path);
  }
}