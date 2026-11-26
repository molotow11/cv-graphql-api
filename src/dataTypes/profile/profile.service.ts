import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Link, Profile } from '@prisma/client';
import { groupByKey } from '../../common/group-by-key';
import { Env } from '../../config/env.validation';
import { ProfileRepository } from './profile.repository';
import { UpdateProfileNotesInput } from './profile.input';

/** `notes` is TEXT, but a mutation should not accept a novel. */
const MAX_NOTES_LENGTH = 2000;


@Injectable()
export class ProfileService {
  private readonly defaultSlug: string;

  constructor(
    private readonly profiles: ProfileRepository,
    config: ConfigService<Env, true>,
  ) {
    this.defaultSlug = config.get('DEFAULT_PROFILE_SLUG', { infer: true });
  }

  /** `query { profile { … } }` without arguments returns the business card's owner. */
  async getBySlug(slug?: string | null): Promise<Profile> {
    const wanted = slug ?? this.defaultSlug;
    const profile = await this.profiles.findBySlug(wanted);
    if (!profile) {
      throw new NotFoundException(`Profile "${wanted}" not found`);
    }
    return profile;
  }

  async findLinksGroupedByProfileIds(profileIds: readonly number[]): Promise<Link[][]> {
    const rows = await this.profiles.findLinksByProfileIds(profileIds);
    return groupByKey(profileIds, rows, (link) => link.profileId);
  }

  async updateNotes({ slug, notes }: UpdateProfileNotesInput): Promise<Profile> {
    const text = notes.trim();
    if (text.length > MAX_NOTES_LENGTH) {
      throw new BadRequestException(`"notes" must be at most ${MAX_NOTES_LENGTH} characters`);
    }
    // Reuses the same lookup + NotFoundException as the query, so both agree on the default slug.
    const profile = await this.getBySlug(slug);
    return this.profiles.updateNotesById(profile.id, text);
  }
}
