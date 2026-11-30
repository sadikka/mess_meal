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
import { AccountingService } from './accounting.service';

@ApiTags('Accounting & Deposits')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('messes/:messId/accounting')
export class AccountingController {
  constructor(private accountingService: AccountingService) {}

  @Get('summary')
  getSummary(
    @Param('messId') messId: string,
    @Query('billingMonth') billingMonth?: string,
  ) {
    return this.accountingService.getMonthlySummary(messId, billingMonth);
  }

  @Get('deposits')
  listDeposits(
    @Param('messId') messId: string,
    @Query('billingMonth') billingMonth?: string,
  ) {
    return this.accountingService.listDeposits(messId, billingMonth);
  }

  @Post('deposits')
  createDeposit(
    @Param('messId') messId: string,
    @CurrentUser('id') userId: string,
    @Body() body: any,
  ) {
    return this.accountingService.createDeposit(messId, userId, body);
  }

  @Patch('deposits/:depositId/verify')
  @MessRoles('MESS_MANAGER')
  verifyDeposit(
    @Param('messId') messId: string,
    @Param('depositId') depositId: string,
    @CurrentUser('id') actorId: string,
    @Body() body: { status: 'VERIFIED' | 'REJECTED' },
  ) {
    return this.accountingService.verifyDeposit(messId, depositId, actorId, body.status);
  }

  @Post('close-month')
  @MessRoles('MESS_MANAGER')
  closeMonth(
    @Param('messId') messId: string,
    @CurrentUser('id') actorId: string,
    @Body() body: { billingMonth: string; notes?: string },
  ) {
    return this.accountingService.closeMonth(messId, body.billingMonth, actorId, body.notes);
  }

  @Post('adjustments')
  @MessRoles('MESS_MANAGER')
  postAdjustment(
    @Param('messId') messId: string,
    @CurrentUser('id') actorId: string,
    @Body() body: any,
  ) {
    return this.accountingService.postAdjustment(messId, actorId, body);
  }

  @Get('transactions')
  getTransactions(
    @Param('messId') messId: string,
    @Query('billingMonth') billingMonth?: string,
  ) {
    return this.accountingService.getTransactions(messId, billingMonth);
  }

  @Get('my-ledger')
  getMyLedger(
    @Param('messId') messId: string,
    @CurrentUser('id') userId: string,
    @Query('billingMonth') billingMonth?: string,
  ) {
    return this.accountingService.getMemberLedger(messId, userId, billingMonth);
  }
}
