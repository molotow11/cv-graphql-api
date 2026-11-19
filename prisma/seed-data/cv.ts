import { LinkKind, SkillCategory } from '@prisma/client';

/**
 * Single source of truth for the CV content. Edit this file and restart the container
 * (or run `npm run db:seed`) — the seed converges the database to exactly this data.
 *
 * Array order is CV order: the seed writes it into each row's `sortOrder`.
 */

export interface LinkSeed {
  kind: LinkKind;
  label: string;
  url: string;
}

export interface SkillSeed {
  name: string;
  category: SkillCategory;
  years?: number;
}

export interface ExperienceSeed {
  company: string;
  position: string;
  /** `YYYY-MM` — month precision. */
  start: string;
  /** `YYYY-MM`, or omitted for the current job. */
  end?: string;
  achievements: string[];
}

export interface ProjectSeed {
  name: string;
  url?: string;
}

export interface CvSeed {
  slug: string;
  name: string;
  headline: string;
  description: string;
  location: string;
  email: string;
  links: LinkSeed[];
  skills: SkillSeed[];
  experience: ExperienceSeed[];
  projects: ProjectSeed[];
  notes: string;
}

export const cv: CvSeed = {
  slug: 'andrey-miasoedov',
  name: 'Andrey Miasoedov',
  headline: 'Full-stack Web Developer · Node.js / TypeScript · Shopify Specialist',
  description:
    'About 10 years in web development as a full-stack developer. ' +
    '5+ years building Shopify storefronts with Liquid, 3+ years building Shopify apps and ' +
    'Node.js backends — integrations, data sync services and APIs, shipped in Docker.',
  location: 'Krasnoyarsk, Russia',
  email: 'molotow11@gmail.com',

  links: [
    { kind: LinkKind.GITHUB, label: 'GitHub', url: 'https://github.com/molotow11' },
    { kind: LinkKind.LINKEDIN, label: 'LinkedIn', url: 'https://www.linkedin.com/in/molotow11' },
    { kind: LinkKind.EMAIL, label: 'Email', url: 'mailto:molotow11@gmail.com' },
    { kind: LinkKind.GITHUB, label: 'ShopLab team on GitHub', url: 'https://github.com/ShopLab-Team' },
  ],

  skills: [
    { name: 'TypeScript', category: SkillCategory.LANGUAGE },
    { name: 'JavaScript', category: SkillCategory.LANGUAGE, years: 10 },
    { name: 'PHP', category: SkillCategory.LANGUAGE },
    { name: 'Node.js', category: SkillCategory.BACKEND, years: 3 },
    { name: 'NestJS', category: SkillCategory.BACKEND },
    { name: 'GraphQL', category: SkillCategory.BACKEND },
    { name: 'REST APIs & webhooks', category: SkillCategory.BACKEND },
    { name: 'Remix / React Router', category: SkillCategory.FRONTEND },
    { name: 'React', category: SkillCategory.FRONTEND },
    { name: 'Liquid', category: SkillCategory.FRONTEND, years: 5 },
    { name: 'PostgreSQL', category: SkillCategory.DATABASE },
    { name: 'Prisma', category: SkillCategory.DATABASE },
    { name: 'Supabase', category: SkillCategory.DATABASE },
    { name: 'MySQL', category: SkillCategory.DATABASE },
    { name: 'MongoDB', category: SkillCategory.DATABASE },
    { name: 'Shopify apps (Admin API, extensions)', category: SkillCategory.PLATFORM, years: 3 },
    { name: 'Shopify themes', category: SkillCategory.PLATFORM, years: 5 },
    { name: 'Shopify Hydrogen', category: SkillCategory.PLATFORM },
    { name: 'Docker / Docker Compose', category: SkillCategory.DEVOPS },
    { name: 'GitHub Actions CI', category: SkillCategory.DEVOPS },
    { name: 'Git', category: SkillCategory.TOOLING },
    { name: 'Jest', category: SkillCategory.TOOLING },
    { name: 'Claude Code', category: SkillCategory.TOOLING },
  ],

  experience: [
    {
      company: 'shoplab',
      position: 'Lead Developer',
      start: '2020-11',
      achievements: [
        'Lead developer of the agency: own architecture, code review and delivery of custom Shopify apps, integrations and storefronts for European D2C and B2B brands.',
        'Built the in-house Shopify app template (Remix, Prisma, PostgreSQL, Docker) that the team now starts every new app from.',
        'Shipped two public Shopify apps — Boostly and Packstation — from first commit to merchants in production.',
        'Built Procuros B2B Sync: turns EDI purchase orders from retail partners (dm, Rossmann, REWE, BUDNI) into Shopify B2B draft orders and reports order confirmations and shipping notices back.',
        'Designed a bi-directional, real-time HubSpot ↔ Klaviyo data connector for Pergolux, plus custom draft-order and admin-audit apps for the same client.',
        'Built a PIM-to-Shopify product sync backend (TypeScript, Supabase) and a headless Hydrogen storefront for PARSA.',
        'Built Boostly SpeedTest — an API that measures real-browser page-load performance with statistical analysis, containerised with CI and automated tests.',
        'Delivered data migrations into Shopify: orders from legacy systems and one-time discount codes from ERP exports, with resumable progress and go-live sync.',
      ],
    },
    {
      company: 'Joomcar extensions',
      position: 'Web Developer',
      start: '2012-10',
      end: '2020-11',
      achievements: [
        'Developed and maintained commercial extensions for content-managed websites (PHP, MySQL, JavaScript) over 8 years.',
        'Handled customer support and custom development requests, turning recurring requests into product features.',
        'Kept the extensions compatible across major CMS and PHP version upgrades.',
      ],
    },
  ],

  // Names only: most of this is private client work, so there is no public link to give.
  // Newest first.
  projects: [
    { name: 'Pergolux Admin Audit' },
    { name: 'Pergolux Custom Draft Order App' },
    { name: 'Pergolux HubSpot–Klaviyo Connector' },
    { name: 'Boostly (public Shopify app)' },
    { name: 'Parsa PIM' },
    { name: 'Shoplab Files' },
    { name: 'Packstation (public Shopify app)' },
    { name: 'Procuros B2B Sync' },
    { name: 'Boostly SpeedTest' },
    { name: 'Accessibility Mate' },
    { name: 'PARSA Hydrogen Storefront' },
    { name: 'EVE Home Discount Code Migration' },
    { name: 'SassyClassy Data Import' },
    { name: 'Location Hero' },
    { name: 'QMS B2B Location Finder' },
    { name: 'Maniko Influencer Tool' },
    { name: 'Maniko Customer Grouping' },
    { name: 'Maniko Nails' },
    { name: 'Shoplab Base App' },
    { name: 'Kolonne Null Free Gift' },
    { name: 'Kolonne Null Theme' },
    { name: 'Pergolux HubSpot Proxy' },
    { name: 'WMIX Club API' },
    { name: 'Shoplab Product by Coupon' },
    { name: 'Pergolux' },
    { name: 'Biomes World' },
    { name: 'Captain Coupon' },
    { name: 'Capulet' },
    { name: 'Cleanbrace' },
    { name: 'COP26' },
    { name: 'Devmates' },
    { name: 'Distorted People' },
    { name: 'Dunatura' },
    { name: 'EMKE' },
    { name: 'Flash' },
    { name: 'Greenforce' },
    { name: 'Joybands' },
    { name: 'Klaeny' },
    { name: 'Kragu' },
    { name: 'Levy & Frey' },
    { name: 'Lina' },
    { name: "Lion's Run" },
    { name: 'Männe' },
    { name: 'men.care' },
    { name: 'Molten' },
    { name: 'Monaco Ducks' },
    { name: 'My Mascara' },
    { name: 'Naturkosmetik Shop' },
    { name: 'Pureshirt' },
    { name: 'QMS Info Pages' },
    { name: 'QMS Medicosmetics' },
    { name: 'SANVT' },
    { name: 'Seven Sundays' },
    { name: 'Shoplab Website' },
    { name: 'Simple Pledge' },
    { name: 'Soil Skincare' },
    { name: 'ST Biome' },
    { name: 'Vendonex WMS' },
  ],

  notes: "",
};
