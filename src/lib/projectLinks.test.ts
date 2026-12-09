import { describe, expect, it } from 'vitest';
import { primaryLink, type ProjectLink } from './projectLinks';
import { linkName } from '../scene/cockpit/portfolio';

const live: ProjectLink = { label: 'Live demo', href: 'https://jonathanjiwu.github.io/reddit-listener/', kind: 'live' };
const play: ProjectLink = { label: 'Play it', href: 'https://jonathanjiwu.github.io/Cyberpunk-2D77/', kind: 'play' };
const source: ProjectLink = { label: 'Source on GitHub', href: 'https://github.com/JonathanJiWu/eyelevel', kind: 'source' };
const download: ProjectLink = { label: 'Android app', href: 'https://github.com/JonathanJiWu/reddit-listener/releases/latest', kind: 'download' };

describe('primaryLink: where a project title goes', () => {
  it('goes to the live site first, wherever it is in the list', () => {
    expect(primaryLink([download, source, live])).toBe(live);
  });

  it('counts a game in the browser as live', () => {
    expect(primaryLink([source, play])).toBe(play);
  });

  it('falls back to the code on GitHub, never to a download', () => {
    expect(primaryLink([download, source])).toBe(source);
  });

  it('has nothing to offer when there is neither (the card then opens the case study)', () => {
    expect(primaryLink([download])).toBeUndefined();
    expect(primaryLink([])).toBeUndefined();
  });
});

describe('linkName: a link as the cockpit screens name it', () => {
  it('is the last part of the path', () => {
    expect(linkName(live.href)).toBe('reddit-listener');
    expect(linkName(source.href)).toBe('eyelevel');
  });

  it('is the host for a bare domain', () => {
    expect(linkName('https://example.com/')).toBe('example.com');
  });
});
