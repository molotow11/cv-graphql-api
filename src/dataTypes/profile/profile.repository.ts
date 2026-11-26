import { Injectable } from '@nestjs/common';
import { Link, Profile } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ProfileRepository {
  constructor(private readonly prisma: PrismaService) {}

  findBySlug(slug: string): Promise<Profile | null> {
    return this.prisma.profile.findUnique({ where: { slug } });
  }

  findLinksByProfileIds(profileIds: readonly number[]): Promise<Link[]> {
    return this.prisma.link.findMany({
      where: { profileId: { in: [...profileIds] } },
      orderBy: [{ profileId: 'asc' }, { sortOrder: 'asc' }],
    });
  }

  updateNotesById(id: number, notes: string): Promise<Profile> {
    return this.prisma.profile.update({ where: { id }, data: { notes } });
  }
}
