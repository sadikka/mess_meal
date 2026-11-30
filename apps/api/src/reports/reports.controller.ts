import { Controller, Get, Header, Param, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { getDhakaBillingMonth } from '@smart-mess/shared';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ReportsService } from './reports.service';

@ApiTags('Reports')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('messes/:messId/reports')
export class ReportsController {
  constructor(private reportsService: ReportsService) {}

  @Get('monthly-csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="monthly-statement.csv"')
  getMonthlyCsv(
    @Param('messId') messId: string,
    @Query('billingMonth') billingMonth?: string,
  ) {
    return this.reportsService.generateMonthlyCsv(
      messId,
      billingMonth || getDhakaBillingMonth(),
    );
  }

  @Get('bazar-csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="bazar-expenses.csv"')
  getBazarCsv(
    @Param('messId') messId: string,
    @Query('billingMonth') billingMonth?: string,
  ) {
    return this.reportsService.generateBazarCsv(
      messId,
      billingMonth || getDhakaBillingMonth(),
    );
  }
}
