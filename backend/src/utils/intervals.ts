export interface DateInterval {
  start: Date;
  end: Date | null;
}

/**
 * Parses a YYYY-MM-DD date string into UTC midnight Date.
 */
export const parseUtcDate = (isoDate: string): Date =>
  new Date(`${isoDate}T00:00:00.000Z`);

/**
 * Returns true if two half-open intervals [a.start, a.end) and [b.start, b.end) overlap.
 */
export const intervalsOverlap = (a: DateInterval, b: DateInterval): boolean => {
  const aBeforeBEnd = b.end === null || a.start.getTime() < b.end.getTime();
  const bBeforeAEnd = a.end === null || b.start.getTime() < a.end.getTime();
  return aBeforeBEnd && bBeforeAEnd;
};

/**
 * Computes the peak concurrent count of intervals active at any point inside [windowStart, windowEnd).
 */
export const computePeakOverlapCount = (
  intervals: readonly DateInterval[],
  windowStart: Date,
  windowEnd: Date | null
): number => {
  const relevant = intervals.filter((iv) =>
    intervalsOverlap(iv, { start: windowStart, end: windowEnd })
  );
  if (relevant.length === 0) return 0;

  const checkpoints = new Set<number>([windowStart.getTime()]);
  for (const iv of relevant) {
    const t = iv.start.getTime();
    if (
      t >= windowStart.getTime() &&
      (windowEnd === null || t < windowEnd.getTime())
    ) {
      checkpoints.add(t);
    }
  }

  let peak = 0;
  for (const point of checkpoints) {
    let active = 0;
    for (const iv of relevant) {
      const startsBeforeOrAt = iv.start.getTime() <= point;
      const endsAfter = iv.end === null || iv.end.getTime() > point;
      if (startsBeforeOrAt && endsAfter) {
        active += 1;
      }
    }
    if (active > peak) peak = active;
  }

  return peak;
};
