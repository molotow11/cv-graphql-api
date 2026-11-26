import { Args, Parent, Query, Mutation, ResolveField, Resolver } from '@nestjs/graphql';
import {
  Experience as ExperienceRow,
  Link as LinkRow,
  Profile as ProfileRow,
  Project as ProjectRow,
  Skill as SkillRow,
  SkillCategory,
} from '@prisma/client';
import { PaginationArgs, paginate } from '../../common/pagination';
import { Experience } from '../experience/experience.model';
import { Loaders } from '../../graphql/loaders.decorator';
import type { RequestLoaders } from '../../graphql/loaders.factory';
import { Project } from '../project/project.model';
import { Skill } from '../skill/skill.model';
import { SkillService } from '../skill/skill.service';
import { Link, Profile } from './profile.model';
import { ProfileService } from './profile.service';
import { UpdateProfileNotesInput } from './profile.input';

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
  async links(
    @Parent() profile: ProfileRow,
    @Loaders() loaders: RequestLoaders,
    @Args() pagination: PaginationArgs,
  ): Promise<LinkRow[]> {
    return paginate(await loaders.linksByProfileId.load(profile.id), pagination);
  }

  @ResolveField(() => [Skill])
  async skills(
    @Parent() profile: ProfileRow,
    @Loaders() loaders: RequestLoaders,
    @Args('category', { type: () => SkillCategory, nullable: true }) category?: SkillCategory | null,
    @Args() pagination?: PaginationArgs,
  ): Promise<SkillRow[]> {
    const skills = await loaders.skillsByProfileId.load(profile.id);
    return paginate(this.skillService.filterByCategory(skills, category), pagination);
  }

  @ResolveField(() => [Experience])
  async experience(
    @Parent() profile: ProfileRow,
    @Loaders() loaders: RequestLoaders,
    @Args() pagination: PaginationArgs,
  ): Promise<ExperienceRow[]> {
    return paginate(await loaders.experiencesByProfileId.load(profile.id), pagination);
  }

  @ResolveField(() => [Project])
  async projects(
    @Parent() profile: ProfileRow,
    @Loaders() loaders: RequestLoaders,
    @Args() pagination: PaginationArgs,
  ): Promise<ProjectRow[]> {
    return paginate(await loaders.projectsByProfileId.load(profile.id), pagination);
  }

  @Mutation(() => Profile, { description: 'Replaces the free-form notes of a profile.' })
  updateProfileNotes(@Args('input') input: UpdateProfileNotesInput): Promise<ProfileRow> {
    return this.profileService.updateNotes(input);
  }
}
