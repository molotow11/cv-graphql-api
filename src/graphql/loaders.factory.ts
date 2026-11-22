import { Injectable } from '@nestjs/common';
import { Achievement, Experience, Link, Project, Skill } from '@prisma/client';
import DataLoader from 'dataloader';
import { ExperienceService } from '../dataTypes/experience/experience.service';
import { ProfileService } from '../dataTypes/profile/profile.service';
import { ProjectService } from '../dataTypes/project/project.service';
import { SkillService } from '../dataTypes/skill/skill.service';

/**
 * Every relation the schema exposes, keyed by parent id. Each loader collects all `.load(id)`
 * calls made in one tick and turns them into a single `WHERE parentId IN (...)` query, so the
 * number of SQL queries depends on the shape of the GraphQL query, never on the amount of data.
 */
export interface RequestLoaders {
  linksByProfileId: DataLoader<number, Link[]>;
  skillsByProfileId: DataLoader<number, Skill[]>;
  experiencesByProfileId: DataLoader<number, Experience[]>;
  achievementsByExperienceId: DataLoader<number, Achievement[]>;
  projectsByProfileId: DataLoader<number, Project[]>;
}

@Injectable()
export class LoadersFactory {
  constructor(
    private readonly profileService: ProfileService,
    private readonly skillService: SkillService,
    private readonly experienceService: ExperienceService,
    private readonly projectService: ProjectService,
  ) {}

  /**
   * Called once per HTTP request from the GraphQL context factory. Fresh loaders per request
   * mean the DataLoader cache never leaks data between requests or serves stale rows.
   */
  create(): RequestLoaders {
    return {
      linksByProfileId: new DataLoader((ids) =>
        this.profileService.findLinksGroupedByProfileIds(ids),
      ),
      skillsByProfileId: new DataLoader((ids) => this.skillService.findGroupedByProfileIds(ids)),
      experiencesByProfileId: new DataLoader((ids) =>
        this.experienceService.findGroupedByProfileIds(ids),
      ),
      achievementsByExperienceId: new DataLoader((ids) =>
        this.experienceService.findAchievementsGroupedByExperienceIds(ids),
      ),
      projectsByProfileId: new DataLoader((ids) =>
        this.projectService.findGroupedByProfileIds(ids),
      ),
    };
  }
}
