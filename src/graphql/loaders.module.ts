import { Module } from '@nestjs/common';
import { ExperienceModule } from '../dataTypes/experience/experience.module';
import { ProfileModule } from '../dataTypes/profile/profile.module';
import { ProjectModule } from '../dataTypes/project/project.module';
import { SkillModule } from '../dataTypes/skill/skill.module';
import { LoadersFactory } from './loaders.factory';

@Module({
  imports: [ProfileModule, SkillModule, ExperienceModule, ProjectModule],
  providers: [LoadersFactory],
  exports: [LoadersFactory],
})
export class LoadersModule {}
