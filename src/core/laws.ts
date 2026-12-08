// The legal layer. Only the six privacy laws covered in class are considered.
// The screener questions L1-L14 (questions.ts) feed one rule per law:
//
//   GDPR   L1 and (L2 or L3 or L4)
//   CCPA   L5 and L6
//   HIPAA  L7 and L8
//   FERPA  L9 and L10 and L11
//   COPPA  L12 or L13
//   FOIA   L14
//
// If no rule fires, the tool recommends further legal consultation, so it
// always recommends at least one legal step.

import type { Answers, QuestionId } from './questions';

export type LawId = 'gdpr' | 'ccpa' | 'hipaa' | 'ferpa' | 'coppa' | 'foia';

export interface Law {
  id: LawId;
  short: string;
  name: string;
  /** Plain-language version of the rule, for the UI and documentation. */
  rule: string;
  /** Screener questions that feed the rule. */
  inputs: QuestionId[];
  applies: (a: Answers) => boolean;
  /** What it requires of a release like this one. */
  requires: string;
}

const y = (a: Answers, id: QuestionId) => a[id] === 'yes';

export const LAWS: Law[] = [
  {
    id: 'gdpr',
    short: 'GDPR',
    name: 'EU General Data Protection Regulation',
    rule: 'L1 and at least one of L2, L3, L4',
    inputs: ['identifiable', 'euWork', 'euOffer', 'euTrack'],
    applies: (a) => y(a, 'identifiable') && (y(a, 'euWork') || y(a, 'euOffer') || y(a, 'euTrack')),
    requires:
      'Truly anonymous data falls outside GDPR. Pseudonymized data is still personal data and needs a lawful basis, extra conditions for health data, and usually a DPIA.',
  },
  {
    id: 'ccpa',
    short: 'CCPA',
    name: 'California Consumer Privacy Act (as amended by CPRA)',
    rule: 'L5 and L6',
    inputs: ['caResidents', 'caBusiness'],
    applies: (a) => y(a, 'caResidents') && y(a, 'caBusiness'),
    requires:
      'De-identified data is exempt only if you take reasonable measures, publicly commit not to re-identify, and bind recipients by contract.',
  },
  {
    id: 'hipaa',
    short: 'HIPAA',
    name: 'Health Insurance Portability and Accountability Act',
    rule: 'L7 and L8',
    inputs: ['healthLinked', 'healthEntity'],
    applies: (a) => y(a, 'healthLinked') && y(a, 'healthEntity'),
    requires:
      'De-identify before release, by Safe Harbor (remove 18 identifiers) or Expert Determination (an expert certifies very small risk).',
  },
  {
    id: 'ferpa',
    short: 'FERPA',
    name: 'Family Educational Rights and Privacy Act',
    rule: 'L9, L10 and L11',
    inputs: ['studentRecords', 'schoolKept', 'schoolFunded'],
    applies: (a) => y(a, 'studentRecords') && y(a, 'schoolKept') && y(a, 'schoolFunded'),
    requires:
      'Release only de-identified records, or share identifiable records under an exception such as the studies exception with a written agreement.',
  },
  {
    id: 'coppa',
    short: 'COPPA',
    name: 'Children’s Online Privacy Protection Act',
    rule: 'L12 or L13',
    inputs: ['kidsOnline', 'kidsSite'],
    applies: (a) => y(a, 'kidsOnline') || y(a, 'kidsSite'),
    requires: 'Verifiable parental consent before collecting, collect only what is needed, and let parents review and delete.',
  },
  {
    id: 'foia',
    short: 'FOIA',
    name: 'Freedom of Information Act',
    rule: 'L14',
    inputs: ['foiaRequest'],
    applies: (a) => y(a, 'foiaRequest'),
    requires:
      'Records held by a federal agency can be requested by anyone. Exemption 6 shields personal and medical files; Exemption 4 shields trade secrets and confidential commercial data.',
  },
];

const BY_ID = new Map(LAWS.map((l) => [l.id, l]));
export function getLaw(id: LawId): Law {
  return BY_ID.get(id)!;
}

export function applies(a: Answers, id: LawId): boolean {
  return getLaw(id).applies(a);
}

export interface LegalLayer {
  applicable: Law[];
  notTriggered: Law[];
  /** True when no law matched: recommend further legal consultation. */
  consult: boolean;
  /** Interactions between laws worth pointing out. */
  notes: string[];
}

export function legalLayer(a: Answers): LegalLayer {
  const applicable = LAWS.filter((l) => l.applies(a));
  const notTriggered = LAWS.filter((l) => !l.applies(a));
  const on = (id: LawId) => applicable.some((l) => l.id === id);
  const notes: string[] = [];

  if (on('ccpa') && on('hipaa')) {
    notes.push(
      'CCPA exempts health information already covered by HIPAA, and information collected in clinical trials run under federal human-subjects rules. HIPAA governs that part of the data.',
    );
  }
  if (on('foia') && on('hipaa')) {
    notes.push(
      'Once health data reaches a federal agency (e.g. FDA), FOIA requests become a second route to disclosure. Mark confidential material when submitting so Exemptions 4 and 6 can be claimed.',
    );
  }
  if (on('coppa') && on('ferpa')) {
    notes.push(
      'Schools can sometimes consent on parents’ behalf under COPPA when the data is used only for school purposes; FERPA still governs the records.',
    );
  }
  if (on('gdpr') && (on('ccpa') || on('hipaa'))) {
    notes.push('When EU and US laws both apply, design to the stricter one. GDPR’s bar for “anonymous” is higher than HIPAA’s for “de-identified”.');
  }

  return { applicable, notTriggered, consult: applicable.length === 0, notes };
}

export const CONSULT_TEXT =
  'None of the six privacy laws covered here applies based on your answers. Get further legal advice before releasing: sector, state and international laws outside this list may still apply.';
