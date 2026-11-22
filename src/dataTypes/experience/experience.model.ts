import { Field, ID, Int, ObjectType } from '@nestjs/graphql';

@ObjectType({ description: 'A concrete result achieved in a job.' })
export class Achievement {
  @Field(() => ID)
  id!: number;

  @Field()
  text!: string;
}

@ObjectType({ description: 'A job in the work history.' })
export class Experience {
  @Field(() => ID)
  id!: number;

  @Field()
  company!: string;

  @Field({ description: 'Job title.' })
  position!: string;

  @Field({ description: 'First day of the starting month (UTC).' })
  startDate!: Date;

  @Field(() => Date, { nullable: true, description: 'First day of the final month; null while current.' })
  endDate!: Date | null;

  // Computed fields — resolved in ExperienceResolver from ExperienceService.
  @Field({ description: 'True for the current job.' })
  isCurrent!: boolean;

  @Field({ description: 'Human-readable period, e.g. "Nov 2020 – Present".' })
  period!: string;

  @Field(() => Int, { description: 'Length in whole months, counting both the first and last month.' })
  durationMonths!: number;

  @Field({ description: 'Length as text, e.g. "8 years 2 months".' })
  duration!: string;

  @Field(() => [Achievement])
  achievements!: Achievement[];
}
