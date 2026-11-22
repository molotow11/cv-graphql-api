import { Injectable } from '@nestjs/common';
import { Project } from '@prisma/client';
import { groupByKey } from '../../common/group-by-key';
import { ProjectRepository } from './project.repository';

@Injectable()
export class ProjectService {
  constructor(private readonly projects: ProjectRepository) {}

  async findGroupedByProfileIds(profileIds: readonly number[]): Promise<Project[][]> {
    const rows = await this.projects.findByProfileIds(profileIds);
    return groupByKey(profileIds, rows, (project) => project.profileId);
  }
}
