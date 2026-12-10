import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { BookingsService } from './bookings.service';
import { CreateBookingDto } from './dto/create-booking.dto';

@ApiBearerAuth()
@ApiTags('Bookings')
@Controller('bookings')
export class BookingsController {
  constructor(private readonly svc: BookingsService) {}

  @Post()
  create(@CurrentUser() u: AuthUser, @Body() dto: CreateBookingDto) {
    return this.svc.create(u.id, dto);
  }

  @Get('me')
  mine(@CurrentUser() u: AuthUser) { return this.svc.listMine(u.id); }

  @Get(':id')
  get(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    return this.svc.getById(u.id, id);
  }

  @Patch(':id/cancel')
  cancel(@CurrentUser() u: AuthUser, @Param('id') id: string) {
    return this.svc.cancelMine(u.id, id);
  }
}

@ApiBearerAuth()
@ApiTags('Provider - Bookings')
@Controller('provider/bookings')
export class ProviderBookingsController {
  constructor(private readonly svc: BookingsService) {}

  @Get(':businessId')
  list(@CurrentUser() u: AuthUser, @Param('businessId') b: string) {
    return this.svc.providerList(u.id, b);
  }

  @Patch(':bookingId/status')
  updateStatus(
    @CurrentUser() u: AuthUser,
    @Param('bookingId') id: string,
    @Body() body: { status: string },
  ) { return this.svc.providerUpdateStatus(u.id, id, body.status); }
}
