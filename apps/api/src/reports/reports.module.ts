import { Module } from '@nestjs/common';
import { AccountingModule } from '../accounting/accounting.module';
import { BazarModule } from '../bazar/bazar.module';
import { ReportsService } from './reports.service';
import { ReportsController } from './reports.controller';

@Module({
  imports: [AccountingModule, BazarModule],
  controllers: [ReportsController],
  providers: [ReportsService],
})
export class ReportsModule {}
