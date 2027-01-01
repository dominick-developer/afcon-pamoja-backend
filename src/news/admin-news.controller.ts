import {
    Body, Controller, Delete, Get, Param, Patch, Post, Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { NewsService } from './news.service';
import {
    AdminCreateArticleDto, CreatePartnerDto, RejectArticleDto,
    SubmitArticleDto, UpdateArticleDto, UpdatePartnerDto,
} from './dto/news.dto';

// ══════════════ PARTNER SUBMISSION ══════════════

@ApiTags('Partner — News')
@ApiBearerAuth()
@Controller('partner/news')
export class PartnerNewsController {
    constructor(private readonly news: NewsService) { }

    @Post()
    @Roles('admin', 'media_partner_editor', 'country_admin', 'super_admin')
    submit(@CurrentUser() u: AuthUser, @Body() dto: SubmitArticleDto) {
        return this.news.partnerSubmit(u.id, dto);
    }

    @Get()
    @Roles('admin', 'media_partner_editor', 'country_admin', 'super_admin')
    listOwn(@CurrentUser() u: AuthUser) {
        return this.news.partnerListOwn(u.id);
    }

    @Get(':id')
    @Roles('admin', 'media_partner_editor', 'country_admin', 'super_admin')
    getOwn(@CurrentUser() u: AuthUser, @Param('id') id: string) {
        return this.news.partnerGetOwn(u.id, id);
    }
}

// ══════════════ ADMIN — ARTICLES ══════════════

@ApiTags('Admin — News')
@ApiBearerAuth()
@Controller('admin/news')
@Roles('admin', 'football_editor', 'country_admin', 'super_admin')
export class AdminNewsController {
    constructor(private readonly news: NewsService) { }

    @Get()
    list(@Query('status') status?: string) {
        return this.news.adminList({ status });
    }

    @Get(':id')
    get(@Param('id') id: string) {
        return this.news.adminGet(id);
    }

    @Post()
    create(@CurrentUser() u: AuthUser, @Body() dto: AdminCreateArticleDto) {
        return this.news.adminCreate(u.id, dto);
    }

    @Patch(':id')
    update(@Param('id') id: string, @Body() dto: UpdateArticleDto) {
        return this.news.adminUpdate(id, dto);
    }

    @Post(':id/approve')
    approve(@CurrentUser() u: AuthUser, @Param('id') id: string) {
        return this.news.adminApprove(u.id, id);
    }

    @Post(':id/reject')
    reject(
        @CurrentUser() u: AuthUser,
        @Param('id') id: string,
        @Body() dto: RejectArticleDto,
    ) {
        return this.news.adminReject(u.id, id, dto);
    }

    @Delete(':id')
    delete(@Param('id') id: string) {
        return this.news.adminDelete(id);
    }
}

// ══════════════ ADMIN — PARTNERS ══════════════

@ApiTags('Admin — Media Partners')
@ApiBearerAuth()
@Controller('admin/partners')
@Roles('admin', 'country_admin', 'super_admin')
export class AdminPartnersController {
    constructor(private readonly news: NewsService) { }

    @Get()
    list() { return this.news.listPartners(); }

    @Get(':id')
    get(@Param('id') id: string) { return this.news.getPartner(id); }

    @Post()
    create(@Body() dto: CreatePartnerDto) { return this.news.createPartner(dto); }

    @Patch(':id')
    update(@Param('id') id: string, @Body() dto: UpdatePartnerDto) {
        return this.news.updatePartner(id, dto);
    }

    @Post(':id/users/:userId')
    attachUser(@Param('id') id: string, @Param('userId') userId: string) {
        return this.news.attachUserToPartner(id, userId);
    }

    @Delete('users/:userId')
    detachUser(@Param('userId') userId: string) {
        return this.news.detachUserFromPartner(userId);
    }
}