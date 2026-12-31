import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { BusinessManageService } from './manage.service';

@ApiTags('My Business')
@ApiBearerAuth()
@Controller('businesses/me/manage')
export class BusinessManageController {
    constructor(private readonly svc: BusinessManageService) { }

    @Get('profile')
    profile(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string) {
        return this.svc.getProfile(u.id, businessId);
    }

    @Patch('profile')
    updateProfile(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string, @Body() dto: any) {
        return this.svc.updateProfileExtended(u.id, businessId, dto);
    }

    @Get('categories')
    getCategories(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string) {
        return this.svc.getCategories(u.id, businessId);
    }

    @Put('categories')
    setCategories(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string, @Body() body: { categoryIds: string[] }) {
        return this.svc.setCategories(u.id, businessId, body.categoryIds ?? []);
    }

    @Patch('contact')
    contact(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string, @Body() dto: any) {
        return this.svc.updateContact(u.id, businessId, dto);
    }

    @Get('locations')
    listLocations(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string) {
        return this.svc.listLocations(u.id, businessId);
    }

    @Post('locations')
    addLocation(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string, @Body() dto: any) {
        return this.svc.addLocation(u.id, businessId, dto);
    }

    @Patch('locations/:id')
    updateLocation(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string, @Param('id') id: string, @Body() dto: any) {
        return this.svc.updateLocation(u.id, businessId, id, dto);
    }

    @Delete('locations/:id')
    deleteLocation(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string, @Param('id') id: string) {
        return this.svc.deleteLocation(u.id, businessId, id);
    }

    @Get('hours')
    getHours(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string) {
        return this.svc.getHours(u.id, businessId);
    }

    @Put('hours')
    setHours(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string, @Body() body: { hours: any[] }) {
        return this.svc.setHours(u.id, businessId, body.hours ?? []);
    }

    @Get('media')
    listMedia(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string) {
        return this.svc.listMedia(u.id, businessId);
    }

    @Post('media')
    addMedia(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string, @Body() dto: any) {
        return this.svc.addMedia(u.id, businessId, dto);
    }

    @Delete('media/:id')
    deleteMedia(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string, @Param('id') id: string) {
        return this.svc.deleteMedia(u.id, businessId, id);
    }

    @Post('media/:id/cover')
    setCover(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string, @Param('id') id: string) {
        return this.svc.setCoverMedia(u.id, businessId, id);
    }

    @Get('verification')
    getVerification(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string) {
        return this.svc.getVerification(u.id, businessId);
    }

    @Post('verification')
    submitVerification(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string, @Body() dto: any) {
        return this.svc.submitVerification(u.id, businessId, dto);
    }

    @Get('team')
    listTeam(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string) {
        return this.svc.listTeam(u.id, businessId);
    }

    @Post('team/invite')
    inviteTeam(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string, @Body() dto: any) {
        return this.svc.inviteTeam(u.id, businessId, dto);
    }

    @Patch('team/:userId')
    updateTeamMember(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string, @Param('userId') userId: string, @Body() dto: any) {
        return this.svc.updateTeamMember(u.id, businessId, userId, dto);
    }

    @Delete('team/:userId')
    removeTeamMember(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string, @Param('userId') userId: string) {
        return this.svc.removeTeamMember(u.id, businessId, userId);
    }

    @Get('settings')
    getSettings(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string) {
        return this.svc.getSettings(u.id, businessId);
    }

    @Patch('settings')
    updateSettings(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string, @Body() dto: any) {
        return this.svc.updateSettings(u.id, businessId, dto);
    }

    @Get('preview')
    preview(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string) {
        return this.svc.preview(u.id, businessId);
    }

    @Get('qr')
    qr(@CurrentUser() u: AuthUser, @Query('businessId') businessId: string) {
        return this.svc.qr(u.id, businessId);
    }
}