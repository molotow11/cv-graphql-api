import { Field, ID, ObjectType } from '@nestjs/graphql';

@ObjectType({ description: 'A project the developer has worked on.' })
export class Project {
  @Field(() => ID)
  id!: number;

  @Field()
  name!: string;

  @Field(() => String, {
    nullable: true,
    description: 'Public link or repository. Null for private client work.',
  })
  url!: string | null;
}
