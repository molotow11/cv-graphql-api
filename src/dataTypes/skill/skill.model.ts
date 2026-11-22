import { Field, ID, Int, ObjectType, registerEnumType } from '@nestjs/graphql';
import { SkillCategory } from '@prisma/client';

registerEnumType(SkillCategory, { name: 'SkillCategory' });

@ObjectType({ description: 'A technology or practice the developer works with.' })
export class Skill {
  @Field(() => ID)
  id!: number;

  @Field()
  name!: string;

  @Field(() => SkillCategory)
  category!: SkillCategory;

  @Field(() => Int, { nullable: true, description: 'Years of hands-on use, where worth stating.' })
  years!: number | null;
}
