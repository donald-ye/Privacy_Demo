// The decision tree. `walk` follows the answers as far as they go and returns
// the visited node ids; `recommend` turns a finished walk into a
// recommendation with add-ons and notes driven by the cross-cutting questions
// (outside data, repeat releases, law, mandate).

import type { Answers } from './questions';

export type Leaf = 'centralDp' | 'localDp' | 'suppression' | 'synthetic' | 'kAnon' | 'funnel' | 'mpc';
export type Branch = 'root' | 'aggregate' | 'records' | 'joint' | 'trust' | 'risk';
export type NodeId = Branch | Leaf;

export const LEAVES: readonly Leaf[] = ['centralDp', 'localDp', 'suppression', 'synthetic', 'kAnon', 'funnel', 'mpc'];

export function isLeaf(id: NodeId): id is Leaf {
  return (LEAVES as readonly string[]).includes(id);
}

export function walk(a: Answers): NodeId[] {
  const path: NodeId[] = ['root'];
  switch (a.release) {
    case 'aggregate':
      path.push('aggregate');
      if (a.accuracy === 'no') path.push('suppression');
      else if (a.accuracy === 'yes') {
        path.push('trust');
        if (a.trust === 'curator') path.push('centralDp');
        else if (a.trust === 'none') path.push('localDp');
      }
      break;
    case 'records':
      path.push('records');
      if (a.realValues === 'no') path.push('synthetic');
      else if (a.realValues === 'yes') {
        path.push('risk');
        if (a.risk === 'reid') path.push('kAnon');
        else if (a.risk === 'attribute') path.push('funnel');
      }
      break;
    case 'joint':
      path.push('joint', 'mpc');
      break;
  }
  return path;
}

export function leafOf(path: NodeId[]): Leaf | null {
  const last = path[path.length - 1];
  return last !== undefined && isLeaf(last) ? last : null;
}

export type NoteLevel = 'risk' | 'check' | 'ok';
export interface Note {
  level: NoteLevel;
  title: string;
  text: string;
}
export interface Recommendation {
  leaf: Leaf;
  path: NodeId[];
  addOns: string[];
  notes: Note[];
}

const LAW_ADD_ON: Record<string, string> = {
  us: 'HIPAA de-identification rules and FDAAA 801 reporting requirements',
  eu: 'GDPR (pseudonymized data is still personal data)',
  both: 'HIPAA, FDAAA 801 and GDPR; design to whichever is stricter',
  unsure: 'A data use agreement limiting how released results may be used',
};

/**
 * Returns null until the walk reaches a leaf. The law and outside-data
 * questions don't change the leaf, only what gets layered on top, so a
 * recommendation can appear before they're answered; the caller decides
 * whether to wait for them.
 */
export function recommend(a: Answers): Recommendation | null {
  const path = walk(a);
  const leaf = leafOf(path);
  if (!leaf) return null;

  const addOns: string[] = [];
  const notes: Note[] = [];
  const dp = leaf === 'centralDp' || leaf === 'localDp';

  addOns.push(LAW_ADD_ON[a.law ?? 'unsure'] ?? LAW_ADD_ON.unsure!);

  if (dp) {
    if (a.repeat === 'yes') addOns.push('One privacy budget split across all planned releases');
    addOns.push('Small noisy counts suppressed or merged after noise is added');
  }
  if (leaf === 'mpc') addOns.push('Differential privacy on the output, if the output is published');
  if (leaf === 'synthetic' && a.outside === 'likely') addOns.push('Train the generator with differential privacy');
  if (leaf === 'kAnon') addOns.push('l-diversity check on the sensitive column');

  if (a.outside === 'likely') {
    if (dp) {
      notes.push({
        level: 'ok',
        title: 'Outside data',
        text: 'The differential privacy guarantee does not depend on what else the attacker knows.',
      });
    } else if (leaf === 'kAnon') {
      notes.push({
        level: 'risk',
        title: 'Outside data',
        text: 'k-anonymity has been broken repeatedly by linkage (AOL, Netflix). Rare events and small groups are the weak point. Pair it with a data use agreement, or reconsider synthetic data or DP.',
      });
    } else if (leaf === 'suppression') {
      notes.push({
        level: 'risk',
        title: 'Outside data',
        text: 'Suppression gives no formal guarantee against linkage, so the legal controls are doing most of the work.',
      });
    }
  }

  if (a.repeat === 'yes' && leaf === 'suppression') {
    notes.push({
      level: 'risk',
      title: 'Repeated releases',
      text: 'Exact tables released over time can be subtracted from each other to isolate a single participant. Check each release against the earlier ones.',
    });
  }

  if (dp && a.mandated === 'public') {
    notes.push({
      level: 'check',
      title: 'Legal mandate',
      text: 'Check that the reporting rule accepts noisy figures. If it requires exact counts, send exact counts to the regulator and apply DP only to the public table.',
    });
  }
  if (dp && a.mandated === 'regulator') {
    notes.push({
      level: 'ok',
      title: 'Legal mandate',
      text: 'The regulator receives exact figures under its own confidentiality rules, and only the public table is noised.',
    });
  }
  if (a.law === 'unsure') {
    notes.push({
      level: 'check',
      title: 'Jurisdiction',
      text: 'Work out which laws apply before release. The technical choice above holds either way, but the legal layer depends on it.',
    });
  }

  return { leaf, path, addOns, notes };
}
