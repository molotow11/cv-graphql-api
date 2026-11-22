import { Args, Int, Parent, ResolveField, Resolver } from '@nestjs/graphql';
import { Achievement as AchievementRow, Experience as ExperienceRow } from '@prisma/client';
import { PaginationArgs, paginate } from '../../common/pagination';
import { Loaders } from '../../graphql/loaders.decorator';
import type { RequestLoaders } from '../../graphql/loaders.factory';
import { Achievement, Experience } from './experience.model';
import { ExperienceService } from './experience.service';

@Resolver(() => Experience)
export class ExperienceResolver {
  constructor(private readonly experienceService: ExperienceService) {}

  @ResolveField(() => [Achievement])
  async achievements(
    @Parent() job: ExperienceRow,
    @Loaders() loaders: RequestLoaders,
    @Args() pagination: PaginationArgs,
  ): Promise<AchievementRow[]> {
    return paginate(await loaders.achievementsByExperienceId.load(job.id), pagination);
  }

  @ResolveField(() => Boolean)
  isCurrent(@Parent() job: ExperienceRow): boolean {
    return this.experienceService.isCurrent(job);
  }

  @ResolveField(() => String)
  period(@Parent() job: ExperienceRow): string {
    return this.experienceService.formatPeriod(job);
  }

  @ResolveField(() => Int)
  durationMonths(@Parent() job: ExperienceRow): number {
    return this.experienceService.durationMonths(job);
  }

  @ResolveField(() => String)
  duration(@Parent() job: ExperienceRow): string {
    return this.experienceService.formatDuration(this.experienceService.durationMonths(job));
  }
}
