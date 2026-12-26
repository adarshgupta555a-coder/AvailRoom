// Moon phase for the theme toggle: the moon icon shows tonight's real phase.

const SYNODIC_MONTH = 29.530588853; // days between two new moons
const KNOWN_NEW_MOON = Date.UTC(2000, 0, 6, 18, 14); // 6 Jan 2000, 18:14 UTC
const DAY_MS = 86_400_000;

/** 0 = new moon, 0.25 = first quarter, 0.5 = full moon, 0.75 = last quarter. */
export function moonPhase(date: Date = new Date()): number {
  const days = (date.getTime() - KNOWN_NEW_MOON) / DAY_MS;
  const age = ((days % SYNODIC_MONTH) + SYNODIC_MONTH) % SYNODIC_MONTH;
  return age / SYNODIC_MONTH;
}

export function moonPhaseName(p: number): string {
  if (p < 0.03 || p > 0.97) return "New moon";
  if (p < 0.22) return "Waxing crescent";
  if (p < 0.28) return "First quarter";
  if (p < 0.47) return "Waxing gibbous";
  if (p < 0.53) return "Full moon";
  if (p < 0.72) return "Waning gibbous";
  if (p < 0.78) return "Last quarter";
  return "Waning crescent";
}

/**
 * SVG path (24×24 box, disc of radius r at 12,12) for the lit part of the moon.
 * Lit limb is a half circle; the terminator is a half ellipse whose width
 * follows cos(2πp). Waxing moons are lit on the right (as seen from India).
 */
export function moonLitPath(p: number, r = 8.5): string {
  const cx = 12;
  const top = 12 - r;
  const bottom = 12 + r;
  const waxing = p < 0.5;
  const cos = Math.cos(2 * Math.PI * p);
  const crescent = cos > 0;
  const rx = Math.max(0.01, Math.abs(cos) * r);
  const limbSweep = waxing ? 1 : 0;
  const termSweep = waxing ? (crescent ? 0 : 1) : crescent ? 1 : 0;
  const f = (n: number) => n.toFixed(2);
  return `M${cx} ${f(top)} A${f(r)} ${f(r)} 0 0 ${limbSweep} ${cx} ${f(bottom)} A${f(rx)} ${f(r)} 0 0 ${termSweep} ${cx} ${f(top)}Z`;
}
