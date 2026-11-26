import { Field, InputType } from '@nestjs/graphql';

/** Input for replacing a profile's free-form notes. */
@InputType({ description: 'Replacement notes for a profile.' })
export class UpdateProfileNotesInput {
  @Field(() => String, {
    nullable: true,
    description: 'Profile to update; defaults to the card owner, like `profile(slug:)`.',
  })
  slug?: string | null;

  @Field({ description: 'Replacement text. An empty string clears the notes.' })
  notes!: string;
}