import { Injectable } from '@nestjs/common';
import { Skill, SkillCategory } from '@prisma/client';
import { groupByKey } from '../../common/group-by-key';
import { SkillRepository } from './skill.repository';

@Injectable()
export class SkillService {
  constructor(private readonly skills: SkillRepository) {}

  async findGroupedByProfileIds(profileIds: readonly number[]): Promise<Skill[][]> {
    const rows = await this.skills.findByProfileIds(profileIds);
    return groupByKey(profileIds, rows, (skill) => skill.profileId);
  }

  /**
   * Filtering happens after the batched load, not in SQL, so that `skills(category: X)` and
   * `skills` on the same request share one query instead of one per argument combination.
   */
  filterByCategory(skills: Skill[], category?: SkillCategory | null): Skill[] {
    return category ? skills.filter((skill) => skill.category === category) : skills;
  }
}
