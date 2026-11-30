import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { MessRoles } from '../common/decorators/roles.decorator';
import { BazarService } from './bazar.service';

@ApiTags('Bazar & Inventory')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('messes/:messId/bazar')
export class BazarController {
  constructor(private bazarService: BazarService) {}

  @Get('categories')
  listCategories(@Param('messId') messId: string) {
    return this.bazarService.listCategories(messId);
  }

  @Get()
  listExpenses(
    @Param('messId') messId: string,
    @Query('billingMonth') billingMonth?: string,
    @Query('categoryId') categoryId?: string,
  ) {
    return this.bazarService.listExpenses(messId, billingMonth, categoryId);
  }

  @Post()
  @MessRoles('MESS_MANAGER', 'MEAL_MANAGER')
  createExpense(
    @Param('messId') messId: string,
    @CurrentUser('id') actorId: string,
    @Body() body: any,
  ) {
    return this.bazarService.createExpense(messId, actorId, body);
  }

  @Post(':expenseId/reverse')
  @MessRoles('MESS_MANAGER')
  reverseExpense(
    @Param('messId') messId: string,
    @Param('expenseId') expenseId: string,
    @CurrentUser('id') actorId: string,
    @Body() body: { reason: string },
  ) {
    return this.bazarService.reverseExpense(messId, expenseId, actorId, body.reason || 'Correction');
  }

  @Get('inventory')
  listInventory(@Param('messId') messId: string) {
    return this.bazarService.listInventory(messId);
  }

  @Post('inventory')
  @MessRoles('MESS_MANAGER', 'MEAL_MANAGER')
  upsertInventory(
    @Param('messId') messId: string,
    @CurrentUser('id') actorId: string,
    @Body() body: any,
  ) {
    return this.bazarService.upsertInventoryItem(messId, actorId, body);
  }

  @Get('schedule')
  listSchedules(@Param('messId') messId: string) {
    return this.bazarService.listSchedules(messId);
  }

  @Post('schedule')
  @MessRoles('MESS_MANAGER', 'MEAL_MANAGER')
  createSchedule(
    @Param('messId') messId: string,
    @Body()
    body: {
      memberId: string;
      scheduledDate: string;
      notes?: string;
      plannedItems?: { itemName: string; quantity: string; unit: string; estimatedPrice: string }[];
    },
  ) {
    return this.bazarService.createSchedule(messId, body);
  }

  @Patch('schedule/:scheduleId')
  @MessRoles('MESS_MANAGER')
  updateSchedule(
    @Param('messId') messId: string,
    @Param('scheduleId') scheduleId: string,
    @Body() body: { status: 'SCHEDULED' | 'COMPLETED' | 'CANCELLED' },
  ) {
    return this.bazarService.updateScheduleStatus(messId, scheduleId, body.status);
  }
}
