import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { NotificationsService } from './notifications.service';
import { UpdateNotificationPreferencesDto } from './dto/notification.dto';

@ApiTags('Notifications')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsController {
    constructor(private readonly service: NotificationsService) { }

    @Get()
    list(
        @CurrentUser() u: AuthUser,
        @Query('page') page?: string,
        @Query('limit') limit?: string,
    ) {
        return this.service.list(
            u.id,
            page ? parseInt(page) : 1,
            limit ? parseInt(limit) : 30,
        );
    }

    @Get('unread-count')
    countUnread(@CurrentUser() u: AuthUser) {
        return this.service.countUnread(u.id);
    }

    @Post('read-all')
    markAllRead(@CurrentUser() u: AuthUser) {
        return this.service.markAllRead(u.id);
    }

    @Post(':id/read')
    markRead(@CurrentUser() u: AuthUser, @Param('id') id: string) {
        return this.service.markRead(u.id, id);
    }

    @Get('preferences')
    getPrefs(@CurrentUser() u: AuthUser) {
        return this.service.getPreferences(u.id);
    }

    @Put('preferences')
    updatePrefs(
        @CurrentUser() u: AuthUser,
        @Body() dto: UpdateNotificationPreferencesDto,
    ) {
        return this.service.updatePreferences(u.id, dto);
    }
}