import { Controller, Get, Query } from '@nestjs/common';
import { UserRole } from '@merlebleu/shared';
import { CurrentUser } from '@shared/auth/current-user.decorator';
import type { CurrentUserPayload } from '@shared/auth/current-user.decorator';
import { Roles } from '@shared/auth/roles';
import { OverviewQueryDto } from './overview.dto';
import { OverviewFinanceService } from './overview-finance.service';
import { OverviewProductionService } from './overview-production.service';
import { OverviewSalesService } from './overview-sales.service';
import { OverviewSummaryService } from './overview-summary.service';

// Summary and sales are open to every authenticated role (the summary hides the financial
// figures from the roles that must not see them), finance and production are not.
@Controller('dashboard/overview')
export class OverviewController {
  constructor(
    private readonly summaryService: OverviewSummaryService,
    private readonly salesService: OverviewSalesService,
    private readonly financeService: OverviewFinanceService,
    private readonly productionService: OverviewProductionService,
  ) {}

  @Get('summary')
  getSummary(
    @Query() query: OverviewQueryDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.summaryService.getSummary(query, user.role);
  }

  @Get('sales')
  getSales(@Query() query: OverviewQueryDto) {
    return this.salesService.getSales(query);
  }

  @Roles(UserRole.ADMIN, UserRole.PASTRY_CHEF)
  @Get('finance')
  getFinance(@Query() query: OverviewQueryDto) {
    return this.financeService.getFinance(query);
  }

  @Roles(UserRole.ADMIN, UserRole.PASTRY_CHEF)
  @Get('production')
  getProduction(@Query() query: OverviewQueryDto) {
    return this.productionService.getProduction(query);
  }
}
