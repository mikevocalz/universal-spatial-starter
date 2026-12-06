export type HomeChapterTone = 'paper' | 'linen' | 'walnut';

export function homeChapterReadingLine(viewportHeight: number, remainingScroll: number) {
  // Let the reading line reach the bottom of the viewport as the page runs
  // out of scroll room, so a short last chapter can still change the tone.
  return Math.max(viewportHeight * 0.52, viewportHeight - Math.max(0, remainingScroll));
}

export function homeChapterToneAt(
  count: number,
  topAt: (index: number) => number,
  toneAt: (index: number) => string | undefined,
  readingLine: number,
) {
  // The last chapter to cross the line wins, in either direction and even
  // after a jump. Before the first chapter, leave the ordinary page ground.
  let lo = 0;
  let hi = count;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (topAt(mid) <= readingLine) lo = mid + 1;
    else hi = mid;
  }
  const tone = lo === 0 ? undefined : toneAt(lo - 1);
  return tone === 'linen' || tone === 'walnut' ? tone : 'paper';
}
