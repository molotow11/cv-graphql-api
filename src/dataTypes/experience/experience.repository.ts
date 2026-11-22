import { Injectable } from '@nestjs/common';
import { Achievement, Experience } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ExperienceRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByProfileIds(profileIds: readonly number[]): Promise<Experience[]> {
    return this.prisma.experience.findMany({
      where: { profileId: { in: [...profileIds] } },
      orderBy: [{ profileId: 'asc' }, { sortOrder: 'asc' }],
    });
  }

  findAchievementsByExperienceIds(experienceIds: readonly number[]): Promise<Achievement[]> {
    return this.prisma.achievement.findMany({
      where: { experienceId: { in: [...experienceIds] } },
      orderBy: [{ experienceId: 'asc' }, { sortOrder: 'asc' }],
    });
  }
}
