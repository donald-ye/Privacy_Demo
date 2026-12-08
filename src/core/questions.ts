// Questionnaire definition.
//
// Q1-Q4 decide the technology (release, trust, outside data, accuracy), with
// a few unnumbered follow-ups. Q5 is the legal screener: fourteen yes/no
// questions, L1-L14, each feeding the rule for one of the six privacy laws
// covered in class (see laws.ts).
//
// Questions appear only when an earlier answer makes them relevant. A numbered
// question (Q1-Q4) that doesn't apply is still listed, greyed out, with the
// reason it was skipped. Screener questions that don't matter are hidden.

export type QuestionId =
  | 'release'
  | 'trust'
  | 'outside'
  | 'accuracy'
  | 'realValues'
  | 'risk'
  | 'repeat'
  | 'identifiable'
  | 'euWork'
  | 'euOffer'
  | 'euTrack'
  | 'caResidents'
  | 'caBusiness'
  | 'healthLinked'
  | 'healthEntity'
  | 'studentRecords'
  | 'schoolKept'
  | 'schoolFunded'
  | 'kidsOnline'
  | 'kidsSite'
  | 'foiaRequest'
  | 'mandated';

export type Answers = Partial<Record<QuestionId, string>>;

export interface Option {
  value: string;
  label: string;
}

export type Section = 'release' | 'threat' | 'legal';

export interface Question {
  id: QuestionId;
  section: Section;
  /** Q1-Q4 for the technology questions, undefined for follow-ups and the screener. */
  number?: number;
  /** Short label shown instead of a number, e.g. "L3" for screener questions. */
  tag?: string;
  /** For screener questions: which law's rule this question feeds. */
  law?: string;
  text: string;
  help?: string;
  options: Option[];
  /** Only asked when this returns true. Absent means always asked. */
  appliesWhen?: (a: Answers) => boolean;
  /** Shown next to a numbered question that is skipped. */
  skipReason?: (a: Answers) => string;
}

const YES_NO: Option[] = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
];

const yes = (a: Answers, id: QuestionId) => a[id] === 'yes';
const no = (a: Answers, id: QuestionId) => a[id] === 'no';

export const QUESTIONS: Question[] = [
  // ---- Release ----
  {
    id: 'release',
    section: 'release',
    number: 1,
    text: 'What gets released?',
    help: 'Pick the form of the output, not the form of the stored data.',
    options: [
      { value: 'aggregate', label: 'Aggregate statistics (counts, rates, tables)' },
      { value: 'records', label: 'Individual records (one row per person)' },
      { value: 'joint', label: 'A result computed jointly by several organizations' },
    ],
  },
  {
    id: 'realValues',
    section: 'release',
    text: 'Do recipients need the real records?',
    appliesWhen: (a) => a.release === 'records',
    options: [
      { value: 'yes', label: 'Yes' },
      { value: 'no', label: 'No, realistic artificial records would do' },
    ],
  },
  {
    id: 'risk',
    section: 'release',
    text: 'Must specific sensitive attributes stay hidden?',
    help: 'Yes if the worry is someone learning a particular value, like a diagnosis or salary. No if the worry is someone finding which row belongs to a person.',
    appliesWhen: (a) => a.release === 'records' && a.realValues === 'yes',
    options: [
      { value: 'attribute', label: 'Yes, specific attributes like a diagnosis' },
      { value: 'reid', label: 'No, the concern is re-identifying people' },
    ],
  },
  {
    id: 'repeat',
    section: 'release',
    text: 'Will results be released more than once?',
    help: 'Monthly dashboards, or interim and final results, all describe the same people.',
    appliesWhen: (a) => a.release === 'aggregate',
    options: [
      { value: 'yes', label: 'Yes' },
      { value: 'no', label: 'No, one release' },
    ],
  },

  // ---- Threat model ----
  {
    id: 'trust',
    section: 'threat',
    number: 2,
    text: 'Who holds the raw data, and is there one party everyone trusts with it?',
    help: 'For example, a company publishing statistics about its own users, or a trial sponsor publishing its own results.',
    appliesWhen: (a) => a.release === 'aggregate',
    skipReason: (a) =>
      a.release === undefined
        ? 'Depends on your answer to Q1.'
        : a.release === 'joint'
          ? 'Not needed. A joint computation already assumes no single party sees everything.'
          : 'Not needed. Only used to choose between central and local DP for aggregate statistics.',
    options: [
      { value: 'curator', label: 'Yes, one trusted holder' },
      { value: 'none', label: 'No, nobody should see everyone’s raw data' },
    ],
  },
  {
    id: 'outside',
    section: 'threat',
    number: 3,
    text: 'Could someone match the release against outside data?',
    help: 'News stories, voter files, social media, or earlier releases of the same study all count.',
    options: [
      { value: 'likely', label: 'Likely' },
      { value: 'unlikely', label: 'Unlikely' },
    ],
  },
  {
    id: 'accuracy',
    section: 'threat',
    number: 4,
    text: 'Can you give up some accuracy in exchange for a provable guarantee?',
    appliesWhen: (a) => a.release === 'aggregate',
    skipReason: (a) =>
      a.release === undefined ? 'Depends on your answer to Q1.' : 'Not needed. Only applies to aggregate statistics.',
    options: [
      { value: 'yes', label: 'Yes, small random error is acceptable' },
      { value: 'no', label: 'No, figures must be exact' },
    ],
  },

  // ---- Legal screener (Q5) ----
  {
    id: 'identifiable', section: 'legal', tag: 'L1', law: 'GDPR',
    text: 'Could this information identify a person?',
    help: 'Directly, or by combining it with other information someone could reasonably get.',
    options: YES_NO,
  },
  {
    id: 'euWork', section: 'legal', tag: 'L2', law: 'GDPR',
    text: 'Is the data used as part of your work in the EU or European Economic Area (EEA)?',
    appliesWhen: (a) => yes(a, 'identifiable'),
    options: YES_NO,
  },
  {
    id: 'euOffer', section: 'legal', tag: 'L3', law: 'GDPR',
    text: 'Do you use the data to offer products or services to people in the EU/EEA?',
    appliesWhen: (a) => yes(a, 'identifiable') && no(a, 'euWork'),
    options: YES_NO,
  },
  {
    id: 'euTrack', section: 'legal', tag: 'L4', law: 'GDPR',
    text: 'Do you use the data to track what people in the EU/EEA do?',
    appliesWhen: (a) => yes(a, 'identifiable') && no(a, 'euWork') && no(a, 'euOffer'),
    options: YES_NO,
  },
  {
    id: 'caResidents', section: 'legal', tag: 'L5', law: 'CCPA',
    text: 'Does the data include personal information about California residents?',
    options: YES_NO,
  },
  {
    id: 'caBusiness', section: 'legal', tag: 'L6', law: 'CCPA',
    text: 'Does a for-profit business operating in California handle the data?',
    appliesWhen: (a) => yes(a, 'caResidents'),
    options: YES_NO,
  },
  {
    id: 'healthLinked', section: 'legal', tag: 'L7', law: 'HIPAA',
    text: 'Does the data include health information that can be linked to a person?',
    options: YES_NO,
  },
  {
    id: 'healthEntity', section: 'legal', tag: 'L8', law: 'HIPAA',
    text: 'Does a U.S. hospital, clinic, health insurer, or a company working for one of them handle the data?',
    appliesWhen: (a) => yes(a, 'healthLinked'),
    options: YES_NO,
  },
  {
    id: 'studentRecords', section: 'legal', tag: 'L9', law: 'FERPA',
    text: 'Does the data include student records, like grades or transcripts?',
    options: YES_NO,
  },
  {
    id: 'schoolKept', section: 'legal', tag: 'L10', law: 'FERPA',
    text: 'Are the records kept by or for a school or university?',
    appliesWhen: (a) => yes(a, 'studentRecords'),
    options: YES_NO,
  },
  {
    id: 'schoolFunded', section: 'legal', tag: 'L11', law: 'FERPA',
    text: 'Does that school receive funding from the U.S. Department of Education?',
    appliesWhen: (a) => yes(a, 'studentRecords') && yes(a, 'schoolKept'),
    options: YES_NO,
  },
  {
    id: 'kidsOnline', section: 'legal', tag: 'L12', law: 'COPPA',
    text: 'Do you collect personal information online from children under 13?',
    options: YES_NO,
  },
  {
    id: 'kidsSite', section: 'legal', tag: 'L13', law: 'COPPA',
    text: 'Do you collect personal information through a website or app aimed at children under 13?',
    appliesWhen: (a) => no(a, 'kidsOnline'),
    options: YES_NO,
  },
  {
    id: 'foiaRequest', section: 'legal', tag: 'L14', law: 'FOIA',
    text: 'Is someone requesting these records from a U.S. federal agency?',
    help: 'Or could they, because the records are held by or were submitted to one (e.g. FDA).',
    options: YES_NO,
  },
  {
    id: 'mandated',
    section: 'legal',
    text: 'Is the release required by law or regulation?',
    help: 'For example, statistics an agency must publish, or clinical trial results reporting under FDAAA 801.',
    options: [
      { value: 'public', label: 'Yes, and it must be published' },
      { value: 'regulator', label: 'Exact figures go to a regulator; the public gets a summary' },
      { value: 'no', label: 'No' },
    ],
  },
];

const BY_ID = new Map(QUESTIONS.map((q) => [q.id, q]));

export function getQuestion(id: QuestionId): Question {
  const q = BY_ID.get(id);
  if (!q) throw new Error(`Unknown question: ${id}`);
  return q;
}

export function isVisible(q: Question, a: Answers): boolean {
  return q.appliesWhen ? q.appliesWhen(a) : true;
}

export function visibleQuestions(a: Answers): Question[] {
  return QUESTIONS.filter((q) => isVisible(q, a));
}

/** Everything to render, in order: visible questions plus skipped numbered ones. */
export function questionList(a: Answers): { question: Question; skipped: string | null }[] {
  const out: { question: Question; skipped: string | null }[] = [];
  for (const q of QUESTIONS) {
    if (isVisible(q, a)) out.push({ question: q, skipped: null });
    else if (q.number) out.push({ question: q, skipped: q.skipReason?.(a) ?? 'Not needed for your answers.' });
  }
  return out;
}

export function optionLabel(q: Question, value: string | undefined): string {
  return q.options.find((o) => o.value === value)?.label ?? value ?? '';
}

/**
 * Turn untrusted input (URL params, saved state) into valid answers.
 * Drops unknown ids, values that aren't options, and answers to questions
 * that no longer apply. Repeats until stable because hiding one question can
 * hide another (e.g. clearing realValues hides risk).
 */
export function sanitize(input: unknown): Answers {
  if (typeof input !== 'object' || input === null) return {};
  let out: Answers = {};
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    const q = BY_ID.get(key as QuestionId);
    if (q && typeof value === 'string' && q.options.some((o) => o.value === value)) out[q.id] = value;
  }
  for (;;) {
    const next: Answers = {};
    for (const q of QUESTIONS) {
      const v = out[q.id];
      if (v !== undefined && isVisible(q, out)) next[q.id] = v;
    }
    if (Object.keys(next).length === Object.keys(out).length) return next;
    out = next;
  }
}

/** Set one answer and drop anything that stops applying as a result. */
export function answer(a: Answers, id: QuestionId, value: string): Answers {
  return sanitize({ ...a, [id]: value });
}

export function progress(a: Answers): { answered: number; total: number } {
  const vis = visibleQuestions(a);
  return { answered: vis.filter((q) => a[q.id] !== undefined).length, total: vis.length };
}

// Compact URL encoding: ?a=release.aggregate~identifiable.yes
export function encodeAnswers(a: Answers): string {
  return QUESTIONS.filter((q) => a[q.id] !== undefined)
    .map((q) => `${q.id}.${a[q.id]}`)
    .join('~');
}

export function decodeAnswers(s: string | null | undefined): Answers {
  if (!s) return {};
  const raw: Record<string, string> = {};
  for (const part of s.split('~')) {
    const i = part.indexOf('.');
    if (i > 0) raw[part.slice(0, i)] = part.slice(i + 1);
  }
  return sanitize(raw);
}
