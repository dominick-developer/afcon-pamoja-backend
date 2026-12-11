import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ProfilesService } from './profiles.service';
import { UpdateFanPreferencesDto } from './dto/update-fan-preferences.dto';
import {
  AuthUser,
  CurrentUser,
} from '../common/decorators/current-user.decorator';

@ApiTags('Profiles')
@ApiBearerAuth()
@Controller('profiles')
export class ProfilesController {
  constructor(private readonly profiles: ProfilesService) {}

  @Get('fan/me')
  getFan(@CurrentUser() user: AuthUser) {
    return this.profiles.getFanPreferences(user.id);
  }

  @Put('fan/me')
  updateFan(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateFanPreferencesDto,
  ) {
    return this.profiles.updateFanPreferences(user.id, dto);
  }
}