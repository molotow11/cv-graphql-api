import { Field, InputType } from '@nestjs/graphql';

/** Input for replacing a profile's free-form notes. */
@InputType({ description: 'Replacement notes for a profile.' })
export class UpdateProfileNotesInput {
  @Field(() => String, {
    description: 'Profile to update, like `profile(slug:)`.',
  })
  slug!: string;

  @Field({ description: 'Replacement text. An empty string clears the notes.' })
  notes!: string;
}