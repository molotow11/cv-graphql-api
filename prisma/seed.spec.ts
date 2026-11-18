import { monthToDate } from './seed';

describe('monthToDate', () => {
  it('maps YYYY-MM to the first day of that month in UTC', () => {
    expect(monthToDate('2020-11')).toEqual(new Date('2020-11-01T00:00:00.000Z'));
    expect(monthToDate('2012-10').toISOString()).toBe('2012-10-01T00:00:00.000Z');
  });

  it.each(['2020-13', '2020-00', '2020-1', '11-2020', '2020-11-01', ''])(
    'rejects malformed month "%s"',
    (month) => {
      expect(() => monthToDate(month)).toThrow(/expected YYYY-MM/);
    },
  );
});
