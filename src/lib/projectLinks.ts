/**
 * Where a project's title goes: the thing itself when it's online (the live site, or the
 * game in the browser), else its code. Shared by the cards, the case studies and the
 * cockpit's radar, so all three send a visitor to the same place.
 */
export type LinkKind = 'live' | 'play' | 'download' | 'source' | 'other';

export interface ProjectLink {
  label: string;
  href: string;
  kind: LinkKind;
}

export function primaryLink<T extends ProjectLink>(links: readonly T[]): T | undefined {
  return links.find((l) => l.kind === 'live' || l.kind === 'play') ?? links.find((l) => l.kind === 'source');
}
