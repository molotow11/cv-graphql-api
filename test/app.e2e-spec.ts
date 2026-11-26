import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { execSync } from 'node:child_process';
import type { Server } from 'node:http';
import request from 'supertest';
import { cv } from '../prisma/seed-data/cv';
import { seed } from '../prisma/seed';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

/**
 * End-to-end against a real PostgreSQL database:
 *   docker compose up -d db && npm run test:e2e
 *
 * The suite applies committed migrations and runs the real seed first, so it exercises the same
 * path the container takes on boot, then queries the API over HTTP the way Apollo Sandbox does.
 */
jest.setTimeout(60_000);

interface GraphQLError {
  message: string;
}

interface GraphQLResponse<T> {
  data: T | null;
  errors?: GraphQLError[];
}

interface SkillResult {
  name: string;
  category?: string;
  years?: number | null;
}

interface ExperienceResult {
  company: string;
  position: string;
  isCurrent: boolean;
  period: string;
  durationMonths: number;
  duration: string;
  achievements: { text: string }[];
}

interface ProfileResult {
  name: string;
  headline: string;
  description: string;
  links: { kind: string; label: string; url: string }[];
  skills: SkillResult[];
  experience: ExperienceResult[];
  projects: { name: string; url: string | null }[];
}

interface ProfileSlice {
  links: { label: string }[];
  skills: { name: string }[];
  experience: { achievements: { text: string }[] }[];
  projects: { name: string; url: string | null }[];
}

let app: INestApplication;
let prisma: PrismaService;
let queryCount = 0;

const server = (): Server => app.getHttpServer() as Server;

/** Every operation except introspection needs the key; pass `null` to send none. */
async function graphql<T>(
  query: string,
  apiKey: string | null = process.env.ACCESS_KEY ?? '',
): Promise<GraphQLResponse<T>> {
  const http = request(server()).post('/graphql');
  if (apiKey !== null) http.set('x-api-key', apiKey);
  const res = await http.send({ query }).expect(200);
  return res.body as GraphQLResponse<T>;
}

beforeAll(async () => {
  execSync('npx prisma migrate deploy', { stdio: 'inherit', env: process.env });

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = moduleRef.createNestApplication();
  await app.init();

  prisma = app.get(PrismaService);
  prisma.$on('query', () => {
    queryCount += 1;
  });
  await seed(prisma);
});

afterAll(async () => {
  await app.close();
});

describe('HTTP', () => {
  it('reports healthy when the database is reachable', async () => {
    const res = await request(server()).get('/health').expect(200);

    expect(res.body as unknown).toEqual({ status: 'ok' });
  });
});

describe('profile query', () => {
  it('returns the whole business card, with nested relations in seed order', async () => {
    const { data, errors } = await graphql<{ profile: ProfileResult }>(`
      query {
        profile {
          name
          headline
          description
          links { kind label url }
          skills { name }
          experience {
            company
            position
            isCurrent
            period
            durationMonths
            duration
            achievements { text }
          }
          projects { name url }
        }
      }
    `);

    expect(errors).toBeUndefined();
    const profile = data!.profile;

    expect(profile.name).toBe(cv.name);
    expect(profile.headline).toBe(cv.headline);
    expect(profile.links.map((link) => link.kind)).toEqual(cv.links.map((link) => link.kind));
    expect(profile.skills.map((skill) => skill.name)).toEqual(cv.skills.map((skill) => skill.name));
    expect(profile.projects.map((project) => project.name)).toEqual(
      cv.projects.map((project) => project.name),
    );

    // Most projects are private client work, so the link stays null rather than being invented.
    expect(profile.projects[0].url).toBeNull();

    expect(profile.experience).toHaveLength(cv.experience.length);
    expect(profile.experience[0]).toMatchObject({
      company: cv.experience[0].company,
      position: cv.experience[0].position,
      isCurrent: true,
      durationMonths: expect.any(Number) as number,
      duration: expect.stringMatching(/^\d+ years?/) as string,
    });
    expect(profile.experience[0].period).toMatch(/^Nov 2020 – Present$/);
    expect(profile.experience[0].achievements.map((a) => a.text)).toEqual(
      cv.experience[0].achievements,
    );
    expect(profile.experience[1]).toMatchObject({
      isCurrent: false,
      period: 'Oct 2012 – Nov 2020',
    });
  });

  it('filters skills by category in the resolver layer', async () => {
    const { data, errors } = await graphql<{
      profile: { all: SkillResult[]; database: SkillResult[] };
    }>(`
      query {
        profile {
          all: skills { name }
          database: skills(category: DATABASE) { name category }
        }
      }
    `);

    expect(errors).toBeUndefined();
    const { all, database } = data!.profile;

    expect(all).toHaveLength(cv.skills.length);
    expect(database.map((skill) => skill.name)).toEqual(
      cv.skills.filter((skill) => skill.category === 'DATABASE').map((skill) => skill.name),
    );
    expect(database.every((skill) => skill.category === 'DATABASE')).toBe(true);
  });

  it('paginates nested lists with first, last and offset', async () => {
    const { data, errors } = await graphql<{
      profile: {
        skills: SkillResult[];
        experience: { company: string; achievements: { text: string }[] }[];
        projects: { name: string }[];
        links: { label: string }[];
      };
    }>(`
      query {
        profile {
          skills(first: 5) { name }
          experience(first: 1) {
            company
            achievements(last: 2) { text }
          }
          projects(first: 3, offset: 1) { name }
          links(last: 2) { label }
        }
      }
    `);

    expect(errors).toBeUndefined();
    const profile = data!.profile;

    expect(profile.skills.map((skill) => skill.name)).toEqual(
      cv.skills.slice(0, 5).map((skill) => skill.name),
    );
    expect(profile.experience).toHaveLength(1);
    expect(profile.experience[0].company).toBe(cv.experience[0].company);
    expect(profile.experience[0].achievements.map((a) => a.text)).toEqual(
      cv.experience[0].achievements.slice(-2),
    );
    expect(profile.projects.map((project) => project.name)).toEqual(
      cv.projects.slice(1, 4).map((project) => project.name),
    );
    expect(profile.links.map((link) => link.label)).toEqual(
      cv.links.slice(-2).map((link) => link.label),
    );
  });

  it('pagination composes with the category filter', async () => {
    const { data, errors } = await graphql<{ profile: { skills: SkillResult[] } }>(`
      query {
        profile {
          skills(category: DATABASE, first: 2) { name category }
        }
      }
    `);

    expect(errors).toBeUndefined();
    const expected = cv.skills.filter((skill) => skill.category === 'DATABASE').slice(0, 2);
    expect(data!.profile.skills.map((skill) => skill.name)).toEqual(
      expected.map((skill) => skill.name),
    );
  });

  it('exposes first, last and offset on every nested list field', async () => {
    const { data, errors } = await graphql<{
      profileType: { fields: { name: string; args: { name: string }[] }[] };
      experienceType: { fields: { name: string; args: { name: string }[] }[] };
    }>(`
      query {
        profileType: __type(name: "Profile") {
          fields { name args { name } }
        }
        experienceType: __type(name: "Experience") {
          fields { name args { name } }
        }
      }
    `);

    expect(errors).toBeUndefined();

    const assertPaginated = (fields: { name: string; args: { name: string }[] }[], names: string[]) => {
      for (const name of names) {
        const field = fields.find((candidate) => candidate.name === name);
        expect(field?.args.map((arg) => arg.name)).toEqual(
          expect.arrayContaining(['first', 'last', 'offset']),
        );
      }
    };

    assertPaginated(data!.profileType.fields, ['links', 'skills', 'experience', 'projects']);
    assertPaginated(data!.experienceType.fields, ['achievements']);
  });

  it('rejects contradictory pagination arguments instead of guessing', async () => {
    const both = await graphql<{ profile: unknown }>(
      `query { profile { skills(first: 1, last: 1) { name } } }`,
    );

    expect(both.data).toBeNull();
    expect(both.errors?.[0]?.message).toMatch(/either "first" or "last", not both/);

    const negative = await graphql<{ profile: unknown }>(
      `query { profile { projects(first: -1) { name } } }`,
    );

    expect(negative.data).toBeNull();
    expect(negative.errors?.[0]?.message).toMatch(/"first" must be a non-negative integer/);
  });

  it('batches nested relations instead of issuing one query per parent (no N+1)', async () => {
    // Two aliases in one request share the request-scoped loaders: the second alias's relations
    // come from the loader cache. Unbatched resolvers would issue roughly twice as many queries.
    // Expected plan: 2 × profile lookup + links + skills + experience + achievements + projects.
    queryCount = 0;
    const { data, errors } = await graphql<{ first: ProfileSlice; second: ProfileSlice }>(`
      query {
        first: profile { links { label } skills { name } experience { achievements { text } } projects { name } }
        second: profile { links { label } skills { name } experience { achievements { text } } projects { name } }
      }
    `);

    expect(errors).toBeUndefined();
    expect(data!.first.projects).toHaveLength(cv.projects.length);
    expect(data!.second.projects).toEqual(data!.first.projects);
    expect(queryCount).toBeLessThanOrEqual(7);
  });

  it('reports an unknown slug as a GraphQL error rather than an empty profile', async () => {
    const { data, errors } = await graphql<{ profile: { name: string } }>(
      `query { profile(slug: "nobody") { name } }`,
    );

    expect(data).toBeNull();
    expect(errors?.[0]?.message).toMatch(/Profile "nobody" not found/);
  });
});

describe('ApiKeyGuard', () => {
  it('serves the Sandbox page without a key, so the API stays browsable', async () => {
    const res = await request(server()).get('/graphql').set('accept', 'text/html').expect(200);

    expect(String(res.headers['content-type'])).toContain('text/html');
    expect(res.text.length).toBeGreaterThan(0);
  });

  it('answers introspection without a key so the explorer can render the schema', async () => {
    const { data, errors } = await graphql<{
      __schema: { queryType: { name: string }; mutationType: { name: string } };
    }>(
      `query IntrospectionQuery {
        __schema { queryType { name } mutationType { name } }
      }`,
      null,
    );

    expect(errors).toBeUndefined();
    expect(data!.__schema.queryType.name).toBe('Query');
    expect(data!.__schema.mutationType.name).toBe('Mutation');
  });

  it('rejects a data query without a key', async () => {
    const { data, errors } = await graphql<{ profile: { name: string } }>(
      `query { profile { name } }`,
      null,
    );

    expect(data).toBeNull();
    expect(errors?.[0]?.message).toMatch(/Invalid or missing API key/);
  });

  it('rejects a mutation without a key', async () => {
    const { data, errors } = await graphql<{ updateProfileNotes: { notes: string } }>(
      `mutation { updateProfileNotes(input: { notes: "anonymous" }) { notes } }`,
      null,
    );

    expect(data).toBeNull();
    expect(errors?.[0]?.message).toMatch(/Invalid or missing API key/);
  });

  it('rejects a wrong key', async () => {
    const { data, errors } = await graphql<{ profile: { name: string } }>(
      `query { profile { name } }`,
      'not-the-key',
    );

    expect(data).toBeNull();
    expect(errors?.[0]?.message).toMatch(/Invalid or missing API key/);
  });

  it('does not let introspection smuggle a real field past the guard', async () => {
    const { data, errors } = await graphql<{ __schema: unknown; profile: { name: string } }>(
      `query { __schema { queryType { name } } profile { name } }`,
      null,
    );

    expect(data).toBeNull();
    expect(errors?.[0]?.message).toMatch(/Invalid or missing API key/);
  });

  it('accepts a query with the key', async () => {
    const { data, errors } = await graphql<{ profile: { name: string } }>(
      `query { profile { name } }`,
    );

    expect(errors).toBeUndefined();
    expect(data!.profile.name).toBe(cv.name);
  });
});
