/**
 * The site's house style, checked: American spelling everywhere, and curly apostrophes and
 * quotes in the text that isn't Markdown (the profile, and each project's and dev blog post's
 * frontmatter).
 * Markdown bodies get their quotes curled at build time, so only their spelling is checked.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as profile from '../data/profile';

const BRITISH =
  /\b(centre|colour(s|ed)?|labelled|labelling|neighbour\w*|millimetres?|kilometres?|metres?|behaviour|favourite|organis\w*|recognis\w*|analys(e|ed|ing)|licence|defence|travell\w*|modell\w*|cancell(ed|ing)|programmes?|catalogue|grey)\b/i;
/** A straight apostrophe inside a word ("I'm"), or a straight double quote. */
const STRAIGHT = /[A-Za-z]'[A-Za-z]|"/;

function strings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (value && typeof value === 'object') return Object.values(value).flatMap(strings);
  return [];
}

/** The Markdown files in one content folder: each one's frontmatter, and its body without code blocks. */
function entries(folder: string) {
  const dir = join(process.cwd(), folder);
  return readdirSync(dir)
    .filter((f) => f.endsWith('.md'))
    .map((f) => {
      const text = readFileSync(join(dir, f), 'utf8');
      const [, front = '', body = ''] = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text) ?? [];
      return { file: f, front, body: body.replace(/```[\s\S]*?```/g, '') };
    });
}

const projects = entries('src/content/projects');
const posts = entries('src/content/writing');

/** The frontmatter values a visitor reads: titles, summaries, captions, alt text, link labels. */
function visibleFrontmatter(front: string): string[] {
  return [...front.matchAll(/^\s*-?\s*(title|summary|imageAlt|imageNote|label|status):\s*(.+)$/gm)].map((m) => m[2]!);
}

describe('house style', () => {
  it('the profile uses curly apostrophes and quotes, and American spelling', () => {
    for (const s of strings(Object.values(profile))) {
      expect(s, s).not.toMatch(STRAIGHT);
      expect(s, s).not.toMatch(BRITISH);
    }
  });

  it('each project uses curly apostrophes and quotes in its frontmatter', () => {
    for (const p of projects) {
      for (const s of visibleFrontmatter(p.front)) expect(s, `${p.file}: ${s}`).not.toMatch(STRAIGHT);
    }
  });

  it('each project uses American spelling', () => {
    for (const p of projects) {
      expect(p.front, p.file).not.toMatch(BRITISH);
      expect(p.body, p.file).not.toMatch(BRITISH);
    }
  });

  it('each dev blog post uses curly apostrophes and quotes in its frontmatter, and American spelling', () => {
    expect(posts.length).toBeGreaterThan(0);
    for (const p of posts) {
      for (const s of visibleFrontmatter(p.front)) expect(s, `${p.file}: ${s}`).not.toMatch(STRAIGHT);
      expect(p.front, p.file).not.toMatch(BRITISH);
      expect(p.body, p.file).not.toMatch(BRITISH);
    }
  });
});
