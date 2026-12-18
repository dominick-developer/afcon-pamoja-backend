import {
    Body,
    Controller,
    Delete,
    Get,
    Param,
    Patch,
    Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { TouristService } from './tourist.service';
import { Public } from '../common/decorators/public.decorator';
import {
    AuthUser,
    CurrentUser,
} from '../common/decorators/current-user.decorator';
import { RegisterTouristDto } from '../tourist/dto/register-tourist.dto';
import { UpdateTouristProfileDto } from '../tourist/dto/update-tourist-profile.dto';
import { UpdateTouristPreferencesDto } from '../tourist/dto/update-tourist-preferences.dto';
import { CreateTravelPlanDto, UpdateTravelPlanDto } from '../tourist/dto/create-travel-plan.dto';
import { SaveItemDto } from '../tourist/dto/save-item.dto';

@ApiTags('Tourist')
@Controller('tourist')
export class TouristController {
    constructor(private readonly tourist: TouristService) { }

    @Public()
    @Post('register')
    register(@Body() dto: RegisterTouristDto) {
        return this.tourist.register(dto);
    }

    @ApiBearerAuth()
    @Get('profile')
    getProfile(@CurrentUser() user: AuthUser) {
        return this.tourist.getProfile(user.id);
    }

    @ApiBearerAuth()
    @Patch('profile')
    updateProfile(
        @CurrentUser() user: AuthUser,
        @Body() dto: UpdateTouristProfileDto,
    ) {
        return this.tourist.updateProfile(user.id, dto);
    }

    @ApiBearerAuth()
    @Get('preferences')
    getPreferences(@CurrentUser() user: AuthUser) {
        return this.tourist.getPreferences(user.id);
    }

    @ApiBearerAuth()
    @Patch('preferences')
    updatePreferences(
        @CurrentUser() user: AuthUser,
        @Body() dto: UpdateTouristPreferencesDto,
    ) {
        return this.tourist.updatePreferences(user.id, dto);
    }

    @ApiBearerAuth()
    @Get('travel-plans')
    listTravelPlans(@CurrentUser() user: AuthUser) {
        return this.tourist.listTravelPlans(user.id);
    }

    @ApiBearerAuth()
    @Post('travel-plans')
    createTravelPlan(
        @CurrentUser() user: AuthUser,
        @Body() dto: CreateTravelPlanDto,
    ) {
        return this.tourist.createTravelPlan(user.id, dto);
    }

    @ApiBearerAuth()
    @Patch('travel-plans/:id')
    updateTravelPlan(
        @CurrentUser() user: AuthUser,
        @Param('id') id: string,
        @Body() dto: UpdateTravelPlanDto,
    ) {
        return this.tourist.updateTravelPlan(user.id, id, dto);
    }

    @ApiBearerAuth()
    @Delete('travel-plans/:id')
    deleteTravelPlan(
        @CurrentUser() user: AuthUser,
        @Param('id') id: string,
    ) {
        return this.tourist.deleteTravelPlan(user.id, id);
    }

    @ApiBearerAuth()
    @Get('saved')
    listSaved(@CurrentUser() user: AuthUser) {
        return this.tourist.listSavedItems(user.id);
    }

    @ApiBearerAuth()
    @Post('saved')
    saveItem(@CurrentUser() user: AuthUser, @Body() dto: SaveItemDto) {
        return this.tourist.saveItem(user.id, dto);
    }

    @ApiBearerAuth()
    @Delete('saved/:id')
    removeSaved(@CurrentUser() user: AuthUser, @Param('id') id: string) {
        return this.tourist.removeSavedItem(user.id, id);
    }

    @ApiBearerAuth()
    @Get('dashboard')
    getDashboard(@CurrentUser() user: AuthUser) {
        return this.tourist.getDashboard(user.id);
    }
}