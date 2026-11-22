import { ExperienceRepository } from './experience.repository';
import { ExperienceService } from './experience.service';

type Period = Parameters<ExperienceService['isCurrent']>[0];

const job = (start: string, end: string | null): Period => ({
  startDate: new Date(start),
  endDate: end ? new Date(end) : null,
});

describe('ExperienceService', () => {
  // Pure formatting/derivation logic — no repository calls, so a bare instance is enough.
  const service = new ExperienceService({} as ExperienceRepository);

  describe('isCurrent', () => {
    it('is true only while there is no end date', () => {
      expect(service.isCurrent(job('2020-11-01', null))).toBe(true);
      expect(service.isCurrent(job('2012-10-01', '2020-11-01'))).toBe(false);
    });
  });

  describe('formatPeriod', () => {
    it('renders month and year, with "Present" for the current job', () => {
      expect(service.formatPeriod(job('2020-11-01', null))).toBe('Nov 2020 – Present');
      expect(service.formatPeriod(job('2012-10-01', '2020-11-01'))).toBe('Oct 2012 – Nov 2020');
    });
  });

  describe('durationMonths', () => {
    it('counts both the first and the last month, the way CVs do', () => {
      // Oct 2012 – Nov 2020 is 8 years 2 months = 98 months, not 97.
      expect(service.durationMonths(job('2012-10-01', '2020-11-01'))).toBe(98);
    });

    it('takes "now" as a parameter so the current-job case is deterministic', () => {
      expect(service.durationMonths(job('2020-11-01', null), new Date('2026-11-15T00:00:00Z'))).toBe(
        73,
      );
    });
  });

  describe('formatDuration', () => {
    it.each([
      [98, '8 years 2 months'],
      [24, '2 years'],
      [13, '1 year 1 month'],
      [11, '11 months'],
      [1, '1 month'],
      [0, '0 months'],
    ])('renders %i months as "%s"', (months, expected) => {
      expect(service.formatDuration(months)).toBe(expected);
    });
  });
});
