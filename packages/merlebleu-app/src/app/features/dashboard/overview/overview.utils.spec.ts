import { OverviewPeriod } from '@merlebleu/shared';
import {
  getBasket,
  getCoverageStatus,
  getDelta,
  getPeriodLabel,
  getPreviousPeriodLabel,
  getSelectionFor,
  isFutureSelection,
  percentOf,
  shiftSelection,
  toOverviewQuery,
} from './overview.utils';

describe('overview utils', () => {
  describe('getSelectionFor', () => {
    const date = new Date(2026, 10, 28);

    it('anchors a month on itself', () => {
      expect(getSelectionFor(OverviewPeriod.MONTH, date)).toEqual({
        period: OverviewPeriod.MONTH,
        year: 2026,
        month: 11,
      });
    });

    it('anchors a quarter on its first month', () => {
      expect(getSelectionFor(OverviewPeriod.QUARTER, date).month).toBe(10);
    });

    it('anchors a year on January', () => {
      expect(getSelectionFor(OverviewPeriod.YEAR, date).month).toBe(1);
    });
  });

  describe('shiftSelection', () => {
    it('goes back one month across a year', () => {
      const selection = { period: OverviewPeriod.MONTH, year: 2026, month: 1 };
      expect(shiftSelection(selection, -1)).toEqual({ ...selection, year: 2025, month: 12 });
    });

    it('moves a quarter by three months', () => {
      const selection = { period: OverviewPeriod.QUARTER, year: 2026, month: 10 };
      expect(shiftSelection(selection, 1)).toEqual({ ...selection, year: 2027, month: 1 });
      expect(shiftSelection(selection, -1)).toEqual({ ...selection, month: 7 });
    });

    it('moves a year by twelve months', () => {
      const selection = { period: OverviewPeriod.YEAR, year: 2026, month: 1 };
      expect(shiftSelection(selection, -1).year).toBe(2025);
    });
  });

  describe('isFutureSelection', () => {
    const today = new Date(2026, 10, 28);

    it('accepts the current month and refuses the next one', () => {
      const current = { period: OverviewPeriod.MONTH, year: 2026, month: 11 };
      expect(isFutureSelection(current, today)).toBe(false);
      expect(isFutureSelection(shiftSelection(current, 1), today)).toBe(true);
    });

    it('accepts the quarter in progress', () => {
      expect(
        isFutureSelection({ period: OverviewPeriod.QUARTER, year: 2026, month: 10 }, today),
      ).toBe(false);
    });
  });

  describe('toOverviewQuery', () => {
    it('sends the month, the quarter or only the year', () => {
      expect(toOverviewQuery({ period: OverviewPeriod.MONTH, year: 2026, month: 11 })).toEqual({
        period: OverviewPeriod.MONTH,
        year: 2026,
        month: 11,
      });
      expect(toOverviewQuery({ period: OverviewPeriod.QUARTER, year: 2026, month: 10 })).toEqual({
        period: OverviewPeriod.QUARTER,
        year: 2026,
        quarter: 4,
      });
      expect(toOverviewQuery({ period: OverviewPeriod.YEAR, year: 2026, month: 1 })).toEqual({
        period: OverviewPeriod.YEAR,
        year: 2026,
      });
    });
  });

  describe('labels', () => {
    it('labels each kind of period', () => {
      expect(getPeriodLabel({ period: OverviewPeriod.MONTH, year: 2026, month: 11 })).toBe(
        'Novembre 2026',
      );
      expect(getPeriodLabel({ period: OverviewPeriod.QUARTER, year: 2026, month: 10 })).toBe(
        'T4 2026',
      );
      expect(getPeriodLabel({ period: OverviewPeriod.YEAR, year: 2026, month: 1 })).toBe('2026');
    });

    it('labels the previous period in lower case for a month', () => {
      expect(
        getPreviousPeriodLabel({ period: OverviewPeriod.MONTH, year: 2026, month: 11 }),
      ).toBe('octobre 2026');
      expect(
        getPreviousPeriodLabel({ period: OverviewPeriod.QUARTER, year: 2026, month: 10 }),
      ).toBe('T3 2026');
    });
  });

  describe('getDelta', () => {
    it('computes a signed percentage', () => {
      expect(getDelta({ current: 112, previous: 100 })).toEqual({
        percent: 12,
        text: '+12,0 %',
        up: true,
      });
      expect(getDelta({ current: 90, previous: 100 })?.text).toBe('−10,0 %');
    });

    it('is null when the previous period is 0 (a dash, never NaN or infinity)', () => {
      expect(getDelta({ current: 50, previous: 0 })).toBeNull();
      expect(getDelta({ current: 0, previous: 0 })).toBeNull();
    });

    it('is null without comparison', () => {
      expect(getDelta(null)).toBeNull();
      expect(getDelta(undefined)).toBeNull();
    });
  });

  it('computes the basket without dividing by zero', () => {
    expect(getBasket(1000, 4)).toBe(250);
    expect(getBasket(0, 0)).toBeNull();
  });

  it('computes a share without dividing by zero', () => {
    expect(percentOf(25, 100)).toBe(25);
    expect(percentOf(5, 0)).toBe(0);
  });

  describe('getCoverageStatus', () => {
    it('tells apart rupture, risk, ok and unknown', () => {
      expect(getCoverageStatus({ stock: -5, coverageDays: 0 })).toBe('OUT');
      expect(getCoverageStatus({ stock: 10, coverageDays: 3 })).toBe('RISK');
      expect(getCoverageStatus({ stock: 10, coverageDays: 7 })).toBe('OK');
      expect(getCoverageStatus({ stock: 10, coverageDays: null })).toBe('UNKNOWN');
    });
  });
});
