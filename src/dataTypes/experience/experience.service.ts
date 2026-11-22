import { Injectable } from '@nestjs/common';
import { Achievement, Experience } from '@prisma/client';
import { groupByKey } from '../../common/group-by-key';
import { ExperienceRepository } from './experience.repository';

type Period = Pick<Experience, 'startDate' | 'endDate'>;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatMonth(date: Date): string {
  return `${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

function plural(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? '' : 's'}`;
}

@Injectable()
export class ExperienceService {
  constructor(private readonly experiences: ExperienceRepository) {}

  async findGroupedByProfileIds(profileIds: readonly number[]): Promise<Experience[][]> {
    const rows = await this.experiences.findByProfileIds(profileIds);
    return groupByKey(profileIds, rows, (job) => job.profileId);
  }

  async findAchievementsGroupedByExperienceIds(
    experienceIds: readonly number[],
  ): Promise<Achievement[][]> {
    const rows = await this.experiences.findAchievementsByExperienceIds(experienceIds);
    return groupByKey(experienceIds, rows, (achievement) => achievement.experienceId);
  }

  isCurrent(job: Period): boolean {
    return job.endDate === null;
  }

  formatPeriod(job: Period): string {
    const end = job.endDate ? formatMonth(job.endDate) : 'Present';
    return `${formatMonth(job.startDate)} – ${end}`;
  }

  /**
   * Inclusive month count, the way LinkedIn and CVs count it:
   * Oct 2012 – Nov 2020 is 98 months (8 years 2 months), not 97.
   * `now` is a parameter so the "Present" case is deterministic in tests.
   */
  durationMonths(job: Period, now: Date = new Date()): number {
    const end = job.endDate ?? now;
    return (
      (end.getUTCFullYear() - job.startDate.getUTCFullYear()) * 12 +
      (end.getUTCMonth() - job.startDate.getUTCMonth()) +
      1
    );
  }

  formatDuration(months: number): string {
    const years = Math.floor(months / 12);
    const rest = months % 12;
    const parts = [years > 0 ? plural(years, 'year') : '', rest > 0 ? plural(rest, 'month') : ''];
    return parts.filter(Boolean).join(' ') || plural(0, 'month');
  }
}
