import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Link, Profile } from '@prisma/client';
import { groupByKey } from '../../common/group-by-key';
import { Env } from '../../config/env.validation';
import { ProfileRepository } from './profile.repository';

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
}
