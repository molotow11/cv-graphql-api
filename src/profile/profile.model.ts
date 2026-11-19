import { Field, ID, ObjectType, registerEnumType } from '@nestjs/graphql';
import { LinkKind } from '@prisma/client';
import { Experience } from '../experience/experience.model';
import { Project } from '../project/project.model';
import { Skill } from '../skill/skill.model';

registerEnumType(LinkKind, { name: 'LinkKind' });

@ObjectType({ description: 'A link to a professional resource (GitHub, LinkedIn, …).' })
export class Link {
  @Field(() => ID)
  id!: number;

  @Field(() => LinkKind)
  kind!: LinkKind;

  @Field()
  label!: string;

  @Field()
  url!: string;
}

@ObjectType({ description: 'The developer this business card presents.' })
export class Profile {
  @Field(() => ID)
  id!: number;

  @Field()
  slug!: string;

  @Field()
  name!: string;

  @Field({ description: 'One-line professional title.' })
  headline!: string;

  @Field({ description: 'Short summary of the developer.' })
  description!: string;

  @Field(() => String, { nullable: true })
  location!: string | null;

  @Field(() => String, { nullable: true })
  email!: string | null;

  // Relations — resolved lazily in ProfileResolver through request-scoped DataLoaders.
  @Field(() => [Link])
  links!: Link[];

  @Field(() => [Skill])
  skills!: Skill[];

  @Field(() => [Experience], { description: 'Work history, most recent first.' })
  experience!: Experience[];

  @Field(() => [Project])
  projects!: Project[];

  @Field()
  notes!: string;
}
