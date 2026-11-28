import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ExpenseSchema } from '../../expense/expense.entity';
import { OrderItemSchema, OrderSchema } from '../order/order.entity';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';
import { OverviewController } from './overview.controller';
import { OverviewFinanceService } from './overview-finance.service';
import { OverviewLedgerService } from './overview-ledger.service';
import { OverviewProductionService } from './overview-production.service';
import { OverviewSalesService } from './overview-sales.service';
import { OverviewSummaryService } from './overview-summary.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([OrderSchema, OrderItemSchema, ExpenseSchema]),
  ],
  controllers: [DashboardController, OverviewController],
  providers: [
    DashboardService,
    OverviewLedgerService,
    OverviewSummaryService,
    OverviewSalesService,
    OverviewFinanceService,
    OverviewProductionService,
  ],
})
export class DashboardModule {}
