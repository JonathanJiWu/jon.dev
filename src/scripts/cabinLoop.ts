/**
 * The cabin-pressure figure's controls (see src/components/CabinLoop.astro): fly the
 * loop again when a setting changes, at most once per animation frame, and redraw its
 * paths. The spoken summary waits until the slider stops, so a drag isn't a torrent.
 */
import { type LoopSettings, loopPaths, loopSummary, simulateLoop } from '../lib/cabinLoop';

export function mount(fig: HTMLElement): void {
  const form = fig.querySelector<HTMLFormElement>('[data-loop-form]');
  if (!form) return;
  const paths = new Map<string, SVGPathElement>();
  fig.querySelectorAll<SVGPathElement>('[data-loop-path]').forEach((p) => paths.set(p.dataset.loopPath!, p));
  const band = fig.querySelector<SVGGElement>('[data-loop-band]');
  const summary = fig.querySelector<HTMLElement>('[data-loop-summary]');
  const outputs = new Map<string, HTMLOutputElement>();
  form.querySelectorAll<HTMLOutputElement>('output[data-for]').forEach((o) => outputs.set(o.dataset.for!, o));

  const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
  const read = (): LoopSettings => ({
    kp: Number(field('kp').value),
    ki: Number(field('ki').value),
    rateFpm: Number(field('rateFpm').value),
    feedback: field('feedback').checked,
    bleedDrop: field('bleedDrop').checked,
  });

  let frame = 0;
  let speakTimer = 0;
  const draw = () => {
    frame = 0;
    const s = read();
    outputs.get('kp')!.value = s.kp.toFixed(1);
    outputs.get('ki')!.value = s.ki.toFixed(2);
    outputs.get('rateFpm')!.value = `${s.rateFpm} ft/min`;
    const r = simulateLoop(s);
    const d = loopPaths(r);
    for (const [key, el] of paths) el.setAttribute('d', d[key as keyof typeof d]);
    band?.setAttribute('visibility', s.bleedDrop ? 'visible' : 'hidden');
    window.clearTimeout(speakTimer);
    speakTimer = window.setTimeout(() => {
      if (summary) summary.textContent = loopSummary(r);
    }, 450);
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(draw);
  };

  form.addEventListener('input', schedule);
  form.addEventListener('change', schedule);
  // A reset restores the defaults after its event: redraw on the next frame.
  form.addEventListener('reset', () => requestAnimationFrame(schedule));
  form.addEventListener('submit', (e) => e.preventDefault());
}
