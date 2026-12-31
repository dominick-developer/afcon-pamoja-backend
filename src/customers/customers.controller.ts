import {
  Body, Controller, Delete, Get, Param, Post, Put, Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { CustomersService } from './customers.service';

@ApiTags('Customers')
@ApiBearerAuth()
@Controller('businesses/me/customers')
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  // 1. Overview
  @Get('overview')
  overview(@CurrentUser() u: AuthUser, @Query('businessId') businessId?: string) {
    return this.customers.getOverview(u.id, businessId);
  }

  // 2. List
  @Get()
  list(
    @CurrentUser() u: AuthUser,
    @Query('businessId') businessId?: string,
    @Query('status') status?: string,
    @Query('segment') segment?: string,
    @Query('groupId') groupId?: string,
    @Query('tagId') tagId?: string,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.customers.list(u.id, businessId, { status, segment, groupId, tagId, search, page, limit });
  }

  // 3. Segments
  @Get('segments')
  segments(@CurrentUser() u: AuthUser, @Query('businessId') businessId?: string) {
    return this.customers.listSegments(u.id, businessId);
  }

  // 4. Groups
  @Get('groups')
  groups(@CurrentUser() u: AuthUser, @Query('businessId') businessId?: string) {
    return this.customers.listGroups(u.id, businessId);
  }
  @Post('groups')
  createGroup(@CurrentUser() u: AuthUser, @Body() dto: any) {
    return this.customers.createGroup(u.id, dto);
  }
  @Put('groups/:id')
  updateGroup(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: any, @Query('businessId') businessId?: string) {
    return this.customers.updateGroup(u.id, id, dto, businessId);
  }
  @Delete('groups/:id')
  deleteGroup(@CurrentUser() u: AuthUser, @Param('id') id: string, @Query('businessId') businessId?: string) {
    return this.customers.deleteGroup(u.id, id, businessId);
  }

  // 5. Tags
  @Get('tags')
  tags(@CurrentUser() u: AuthUser, @Query('businessId') businessId?: string) {
    return this.customers.listTags(u.id, businessId);
  }
  @Post('tags')
  createTag(@CurrentUser() u: AuthUser, @Body() dto: any) {
    return this.customers.createTag(u.id, dto);
  }
  @Delete('tags/:id')
  deleteTag(@CurrentUser() u: AuthUser, @Param('id') id: string, @Query('businessId') businessId?: string) {
    return this.customers.deleteTag(u.id, id, businessId);
  }

  // 6. RFM
  @Post('rfm/recalculate')
  recalculate(@CurrentUser() u: AuthUser, @Query('businessId') businessId?: string) {
    return this.customers.recalculateRFM(u.id, businessId);
  }

  // 7. Import/Export
  @Post('import')
  import(@CurrentUser() u: AuthUser, @Body() body: { rows: any[]; businessId?: string }) {
    return this.customers.importCustomers(u.id, body.rows, body.businessId);
  }
  @Get('export')
  export(@CurrentUser() u: AuthUser, @Query('businessId') businessId?: string) {
    return this.customers.exportCustomers(u.id, businessId);
  }

  // 8. One customer
  @Get(':id')
  getOne(@CurrentUser() u: AuthUser, @Param('id') id: string, @Query('businessId') businessId?: string) {
    return this.customers.getOne(u.id, id, businessId);
  }

  // 9. Create
  @Post()
  create(@CurrentUser() u: AuthUser, @Body() dto: any) {
    return this.customers.create(u.id, dto);
  }

  // 10. Update
  @Put(':id')
  update(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() dto: any, @Query('businessId') businessId?: string) {
    return this.customers.update(u.id, id, dto, businessId);
  }

  // 11. Delete
  @Delete(':id')
  remove(@CurrentUser() u: AuthUser, @Param('id') id: string, @Query('businessId') businessId?: string) {
    return this.customers.remove(u.id, id, businessId);
  }

  // 12. Group membership
  @Post(':id/groups/:groupId')
  addToGroup(@CurrentUser() u: AuthUser, @Param('id') id: string, @Param('groupId') groupId: string, @Query('businessId') businessId?: string) {
    return this.customers.addCustomerToGroup(u.id, id, groupId, businessId);
  }
  @Delete(':id/groups/:groupId')
  removeFromGroup(@CurrentUser() u: AuthUser, @Param('id') id: string, @Param('groupId') groupId: string, @Query('businessId') businessId?: string) {
    return this.customers.removeCustomerFromGroup(u.id, id, groupId, businessId);
  }

  // 13. Tag membership
  @Post(':id/tags/:tagId')
  addToTag(@CurrentUser() u: AuthUser, @Param('id') id: string, @Param('tagId') tagId: string, @Query('businessId') businessId?: string) {
    return this.customers.addCustomerToTag(u.id, id, tagId, businessId);
  }
  @Delete(':id/tags/:tagId')
  removeFromTag(@CurrentUser() u: AuthUser, @Param('id') id: string, @Param('tagId') tagId: string, @Query('businessId') businessId?: string) {
    return this.customers.removeCustomerFromTag(u.id, id, tagId, businessId);
  }

  // 14. Notes
  @Get(':id/notes')
  notes(@CurrentUser() u: AuthUser, @Param('id') id: string, @Query('businessId') businessId?: string) {
    return this.customers.listNotes(u.id, id, businessId);
  }
  @Post(':id/notes')
  addNote(@CurrentUser() u: AuthUser, @Param('id') id: string, @Body() body: { content: string; isPinned?: boolean; businessId?: string }) {
    return this.customers.addNote(u.id, id, body.content, body.businessId, body.isPinned);
  }
  @Delete('notes/:noteId')
  deleteNote(@CurrentUser() u: AuthUser, @Param('noteId') noteId: string, @Query('businessId') businessId?: string) {
    return this.customers.deleteNote(u.id, noteId, businessId);
  }

  // 15. Communication history
  @Get(':id/communications')
  communications(@CurrentUser() u: AuthUser, @Param('id') id: string, @Query('businessId') businessId?: string) {
    return this.customers.listCommunications(u.id, id, businessId);
  }

  // 16. Purchase history
  @Get(':id/purchases')
  purchases(@CurrentUser() u: AuthUser, @Param('id') id: string, @Query('businessId') businessId?: string) {
    return this.customers.getPurchaseHistory(u.id, id, businessId);
  }
}