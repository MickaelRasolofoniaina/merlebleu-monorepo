import { UserRole } from '@merlebleu/shared';
import { ROLES_KEY } from '@shared/auth/roles';
import { OverviewController } from './overview.controller';

const rolesOf = (handler: keyof OverviewController): UserRole[] | undefined =>
  Reflect.getMetadata(ROLES_KEY, OverviewController.prototype[handler]) as
    | UserRole[]
    | undefined;

describe('OverviewController roles', () => {
  it('keeps finance and production for the admin and the pastry chef', () => {
    expect(rolesOf('getFinance')).toEqual([
      UserRole.ADMIN,
      UserRole.PASTRY_CHEF,
    ]);
    expect(rolesOf('getProduction')).toEqual([
      UserRole.ADMIN,
      UserRole.PASTRY_CHEF,
    ]);
  });

  it('opens the summary and the sales to every authenticated role', () => {
    // the summary itself hides the financial figures from the cashier
    expect(rolesOf('getSummary')).toBeUndefined();
    expect(rolesOf('getSales')).toBeUndefined();
  });
});
