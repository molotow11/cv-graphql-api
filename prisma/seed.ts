import { PrismaClient } from '@prisma/client';
import { cv, CvSeed } from './seed-data/cv';

/** `YYYY-MM` → first day of that month, UTC (the column is a DATE). */
export function monthToDate(month: string): Date {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    throw new Error(`Invalid month "${month}", expected YYYY-MM`);
  }
  return new Date(`${month}-01T00:00:00.000Z`);
}

/**
 * Converges the database to `data`, idempotently, in one transaction:
 *  - the profile is upserted by its natural key (`slug`), so its id stays stable across runs;
 *  - child collections are replaced wholesale (delete + insert), so removing or reordering an
 *    item in the seed file is reflected too — something an "insert only if empty" seed cannot do.
 * Runs on every container start; if anything fails, nothing is half-written.
 */
export async function seed(prisma: PrismaClient, data: CvSeed = cv): Promise<void> {
  await prisma.$transaction(
    async (tx) => {
      const { links, skills, experience, projects, ...profileFields } = data;

      const profile = await tx.profile.upsert({
        where: { slug: profileFields.slug },
        create: profileFields,
        update: profileFields,
      });
      const profileId = profile.id;

      // Achievements go with their experience via ON DELETE CASCADE.
      await tx.link.deleteMany({ where: { profileId } });
      await tx.skill.deleteMany({ where: { profileId } });
      await tx.experience.deleteMany({ where: { profileId } });
      await tx.project.deleteMany({ where: { profileId } });

      await tx.link.createMany({
        data: links.map((link, sortOrder) => ({ ...link, profileId, sortOrder })),
      });
      await tx.skill.createMany({
        data: skills.map((skill, sortOrder) => ({ ...skill, profileId, sortOrder })),
      });
      await tx.project.createMany({
        data: projects.map((project, sortOrder) => ({ ...project, profileId, sortOrder })),
      });

      // Nested create needs each experience's generated id; there are only a handful of rows.
      for (const [sortOrder, job] of experience.entries()) {
        await tx.experience.create({
          data: {
            profileId,
            sortOrder,
            company: job.company,
            position: job.position,
            startDate: monthToDate(job.start),
            endDate: job.end ? monthToDate(job.end) : null,
            achievements: {
              createMany: {
                data: job.achievements.map((text, i) => ({ text, sortOrder: i })),
              },
            },
          },
        });
      }
    },
    { timeout: 30_000 },
  );
}

async function main(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    await seed(prisma);
    console.log(`Seeded profile "${cv.slug}"`);
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((error: unknown) => {
    console.error('Seeding failed:', error);
    process.exit(1);
  });
}
