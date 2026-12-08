// Generalization, equivalence classes, k-anonymity and l-diversity.

export interface Participant {
  id: string;
  age: number;
  zip: string;
  sex: 'F' | 'M';
  event: string;
}

export type AgeLevel = 'exact' | 'band5' | 'band10' | 'hidden';
export type ZipLevel = 'full' | 'prefix3' | 'hidden';
export type SexLevel = 'shown' | 'hidden';

export interface Generalization {
  age: AgeLevel;
  zip: ZipLevel;
  sex: SexLevel;
}

export interface QuasiIds {
  age: string;
  zip: string;
  sex: string;
}

export function validateParticipant(p: Participant): void {
  if (!Number.isInteger(p.age) || p.age < 0 || p.age > 120) throw new RangeError(`${p.id}: bad age ${p.age}`);
  if (!/^\d{5}$/.test(p.zip)) throw new RangeError(`${p.id}: ZIP must be 5 digits, got ${p.zip}`);
  if (p.sex !== 'F' && p.sex !== 'M') throw new RangeError(`${p.id}: bad sex ${String(p.sex)}`);
  if (!p.event) throw new RangeError(`${p.id}: missing event`);
}

function band(age: number, width: number): string {
  const lo = Math.floor(age / width) * width;
  return `${lo}–${lo + width - 1}`;
}

export function generalize(p: Participant, g: Generalization): QuasiIds {
  const age =
    g.age === 'exact' ? String(p.age) : g.age === 'band5' ? band(p.age, 5) : g.age === 'band10' ? band(p.age, 10) : '*';
  const zip = g.zip === 'full' ? p.zip : g.zip === 'prefix3' ? `${p.zip.slice(0, 3)}**` : '*';
  const sex = g.sex === 'shown' ? p.sex : '*';
  return { age, zip, sex };
}

export interface Group {
  key: string;
  qi: QuasiIds;
  members: Participant[];
  distinctEvents: number;
}

export function groupBy(people: Participant[], g: Generalization): Group[] {
  const map = new Map<string, Group>();
  for (const p of people) {
    const qi = generalize(p, g);
    const key = `${qi.age}|${qi.zip}|${qi.sex}`;
    let grp = map.get(key);
    if (!grp) {
      grp = { key, qi, members: [], distinctEvents: 0 };
      map.set(key, grp);
    }
    grp.members.push(p);
  }
  const groups = [...map.values()];
  for (const grp of groups) grp.distinctEvents = new Set(grp.members.map((m) => m.event)).size;
  // Stable order: by age band then ZIP then sex, so the table reads naturally.
  return groups.sort((x, y) => {
    const ax = x.members[0]!.age, ay = y.members[0]!.age;
    return ax - ay || x.key.localeCompare(y.key);
  });
}

export interface Assessment {
  groups: Group[];
  released: number;
  suppressed: number;
  /** Smallest released group size. 0 if nothing is released. */
  k: number;
  /** Smallest number of distinct sensitive values in a released group. */
  l: number;
  belowK: Group[];
  /** Groups that meet k but where everyone shares one sensitive value. */
  homogeneous: Group[];
}

export function assess(
  people: Participant[],
  g: Generalization,
  targetK: number,
  opts: { suppressSmallGroups: boolean },
): Assessment {
  if (!Number.isInteger(targetK) || targetK < 1) throw new RangeError(`k must be a positive integer, got ${targetK}`);
  people.forEach(validateParticipant);
  const all = groupBy(people, g);
  const groups = opts.suppressSmallGroups ? all.filter((x) => x.members.length >= targetK) : all;
  const released = groups.reduce((s, x) => s + x.members.length, 0);
  return {
    groups,
    released,
    suppressed: people.length - released,
    k: groups.length ? Math.min(...groups.map((x) => x.members.length)) : 0,
    l: groups.length ? Math.min(...groups.map((x) => x.distinctEvents)) : 0,
    belowK: groups.filter((x) => x.members.length < targetK),
    homogeneous: groups.filter((x) => x.members.length >= targetK && x.distinctEvents === 1),
  };
}
