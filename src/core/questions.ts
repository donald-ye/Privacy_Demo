// Questionnaire definition. The five numbered questions are the ones from the
// slides (release, trust, outside data, accuracy, law). The unnumbered ones are
// follow-ups that only appear once an earlier answer makes them relevant.

export type QuestionId =
  | 'release'
  | 'trust'
  | 'outside'
  | 'accuracy'
  | 'realValues'
  | 'risk'
  | 'repeat'
  | 'law'
  | 'mandated';

export type Answers = Partial<Record<QuestionId, string>>;

export interface Option {
  value: string;
  label: string;
}

export interface Question {
  id: QuestionId;
  /** 1-5 for the core questions, undefined for follow-ups. */
  number?: number;
  text: string;
  help?: string;
  options: Option[];
  /** Only asked when this returns true. Absent means always asked. */
  appliesWhen?: (a: Answers) => boolean;
}

export const QUESTIONS: Question[] = [
  {
    id: 'release',
    number: 1,
    text: 'What gets released?',
    help: 'Pick the form of the output, not the form of the stored data.',
    options: [
      { value: 'aggregate', label: 'Aggregate statistics (counts, rates, tables)' },
      { value: 'records', label: 'Individual patient records' },
      { value: 'joint', label: 'A result computed jointly by several organizations' },
    ],
  },
  {
    id: 'trust',
    number: 2,
    text: 'Who holds the raw data, and is there one party everyone trusts with it?',
    help: 'For a sponsor publishing its own trial, the sponsor is usually the trusted holder.',
    options: [
      { value: 'curator', label: 'Yes, one trusted holder' },
      { value: 'none', label: 'No, nobody should see everyone’s raw data' },
    ],
  },
  {
    id: 'outside',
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
    number: 4,
    text: 'Can you give up some accuracy in exchange for a provable guarantee?',
    appliesWhen: (a) => a.release === 'aggregate',
    options: [
      { value: 'yes', label: 'Yes, small random error is acceptable' },
      { value: 'no', label: 'No, figures must be exact' },
    ],
  },
  {
    id: 'realValues',
    text: 'Do recipients need the real records?',
    appliesWhen: (a) => a.release === 'records',
    options: [
      { value: 'yes', label: 'Yes' },
      { value: 'no', label: 'No, realistic artificial records would do' },
    ],
  },
  {
    id: 'risk',
    text: 'What are you mainly protecting against?',
    help: 'Re-identification means finding which row is a given person. Attribute inference means learning their diagnosis or outcome.',
    appliesWhen: (a) => a.release === 'records' && a.realValues === 'yes',
    options: [
      { value: 'reid', label: 'Re-identification' },
      { value: 'attribute', label: 'Inference of a specific sensitive attribute' },
    ],
  },
  {
    id: 'repeat',
    text: 'Will results be released more than once?',
    help: 'Interim, final and updated results all describe the same participants.',
    appliesWhen: (a) => a.release === 'aggregate',
    options: [
      { value: 'yes', label: 'Yes' },
      { value: 'no', label: 'No, one release' },
    ],
  },
  {
    id: 'law',
    number: 5,
    text: 'Which legal regime applies?',
    options: [
      { value: 'us', label: 'US (HIPAA, FDAAA 801)' },
      { value: 'eu', label: 'EU (GDPR)' },
      { value: 'both', label: 'Both' },
      { value: 'unsure', label: 'Not sure' },
    ],
  },
  {
    id: 'mandated',
    text: 'Is the release required by law?',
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
    if (!q || typeof value !== 'string') continue;
    if (q.options.some((o) => o.value === value)) out[q.id] = value;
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

// Compact URL encoding: ?a=release.aggregate~trust.curator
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
