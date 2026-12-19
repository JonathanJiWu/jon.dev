import { defineCollection, reference } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

/**
 * Projects. One Markdown file per project in src/content/projects/; the frontmatter
 * is validated against this schema at build time, so a typo fails the build instead
 * of shipping.
 *
 * featured: true  → a card with a product shot under "Selected work", and its own page
 *                   built from the Markdown body. The card's title goes to the project itself
 *                   (see src/lib/projectLinks.ts).
 * featured: false → a compact card under "More projects" that links straight to the code.
 */
const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: ({ image }) =>
    z
      .object({
        title: z.string(),
        /** One or two sentences: the problem and what was built. Shown on the card. */
        summary: z.string(),
        kind: z.enum(['Professional', 'Personal', 'Study', 'Teaching']),
        org: z.string().optional(),
        role: z.string().optional(),
        period: z.string(),
        stack: z.array(z.string()).min(1),
        /** Card order, ascending. */
        order: z.number(),
        featured: z.boolean().default(true),
        /** A short tag such as "In progress". */
        status: z.string().optional(),
        /** Product shot, relative to the Markdown file (1600 × 1000, the project's real screens, framed). */
        image: image().optional(),
        imageAlt: z.string().optional(),
        /** A line under the shot, when it needs one (an illustration, say, rather than a screenshot). */
        imageNote: z.string().optional(),
        /** An interactive figure shown after the case study: `cabin-loop` is the cabin-pressure loop. */
        figure: z.enum(['cabin-loop']).optional(),
        links: z
          .array(
            z.object({
              label: z.string(),
              href: z.url(),
              /** live: the site or app online; play: a game in the browser. The title goes to the first of these, else to source. */
              kind: z.enum(['live', 'play', 'download', 'source', 'other']).default('other'),
            }),
          )
          .default([]),
      })
      .refine((p) => !p.image || (p.imageAlt && p.imageAlt.length > 10), {
        message: 'A project with an image needs a descriptive imageAlt.',
        path: ['imageAlt'],
      }),
});

/**
 * Dev blog posts. One Markdown file per post in src/content/writing/, each with its own page at
 * /writing/<file name>/. A post about a project names it, and that project's case study links to it.
 */
const writing = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/writing' }),
  schema: z.object({
    title: z.string(),
    /** One or two sentences: what the post is about. Shown under the title and in link previews. */
    summary: z.string(),
    /** The day it was published. */
    date: z.coerce.date(),
    /** The project it's about (its file name in src/content/projects/), if any. */
    project: reference('projects').optional(),
  }),
});

export const collections = { projects, writing };
