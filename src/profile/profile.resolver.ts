import { Args, Parent, Query, ResolveField, Resolver } from '@nestjs/graphql';
import {
  Experience as ExperienceRow,
  Link as LinkRow,
  Profile as ProfileRow,
  Project as ProjectRow,
  Skill as SkillRow,
  SkillCategory,
} from '@prisma/client';
import { Experience } from '../experience/experience.model';
import { Loaders } from '../graphql/loaders.decorator';
import type { RequestLoaders } from '../graphql/loaders.factory';
import { Project } from '../project/project.model';
import { Skill } from '../skill/skill.model';
import { SkillService } from '../skill/skill.service';
import { Link, Profile } from './profile.model';
import { ProfileService } from './profile.service';

/**
 * Transport layer only: maps GraphQL fields to services and loaders.
 * Relations are resolved per field, so a query that does not ask for `projects` never touches
 * that table, and each relation that is asked for costs exactly one SQL query per request.
 */
@Resolver(() => Profile)
export class ProfileResolver {
  constructor(
    private readonly profileService: ProfileService,
    private readonly skillService: SkillService,
  ) {}

  @Query(() => Profile, { description: 'A profile by slug; defaults to the card owner.' })
  profile(
    @Args('slug', { type: () => String, nullable: true }) slug?: string | null,
  ): Promise<ProfileRow> {
    return this.profileService.getBySlug(slug);
  }

  @ResolveField(() => [Link])
  links(@Parent() profile: ProfileRow, @Loaders() loaders: RequestLoaders): Promise<LinkRow[]> {
    return loaders.linksByProfileId.load(profile.id);
  }

  @ResolveField(() => [Skill])
  async skills(
    @Parent() profile: ProfileRow,
    @Loaders() loaders: RequestLoaders,
    @Args('category', { type: () => SkillCategory, nullable: true }) category?: SkillCategory | null,
  ): Promise<SkillRow[]> {
    const skills = await loaders.skillsByProfileId.load(profile.id);
    return this.skillService.filterByCategory(skills, category);
  }

  @ResolveField(() => [Experience])
  experience(
    @Parent() profile: ProfileRow,
    @Loaders() loaders: RequestLoaders,
  ): Promise<ExperienceRow[]> {
    return loaders.experiencesByProfileId.load(profile.id);
  }

  @ResolveField(() => [Project])
  projects(@Parent() profile: ProfileRow, @Loaders() loaders: RequestLoaders): Promise<ProjectRow[]> {
    return loaders.projectsByProfileId.load(profile.id);
  }
}
