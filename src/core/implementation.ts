// Stage two: once the tree has picked a technology, ask the questions that
// decide how to implement it, plus the legal questions that apply to every
// path. The tree itself (tree.ts) is unchanged; this only runs after a leaf.
//
// Each technology gets 3-7 questions, so the tool holds 30+ questions in total
// but any one user answers roughly 10-15.

import { CONSULT_TEXT, applies, legalLayer, type LawId } from './laws';
import type { Answers, Option } from './questions';
import type { Leaf } from './tree';

export type ImplAnswers = Record<string, string>;
type Group = 'dp' | 'ldp' | 'ka' | 'syn' | 'pf' | 'mpc' | 'sup' | 'law';

export interface Ctx {
  leaf: Leaf;
  base: Answers;
  impl: ImplAnswers;
}

export interface ImplQuestion {
  id: string;
  group: Group;
  text: string;
  help?: string;
  options: Option[];
  appliesWhen?: (c: Ctx) => boolean;
}

const GROUPS: Record<Leaf, Group[]> = {
  centralDp: ['dp', 'law'],
  localDp: ['dp', 'ldp', 'law'],
  suppression: ['sup', 'law'],
  synthetic: ['syn', 'law'],
  kAnon: ['ka', 'law'],
  funnel: ['pf', 'law'],
  mpc: ['mpc', 'law'],
};

export const GROUP_TITLES: Record<Group, string> = {
  dp: 'Differential privacy settings',
  ldp: 'Local model',
  ka: 'k-anonymity settings',
  syn: 'Synthetic data settings',
  pf: 'Privacy Funnel settings',
  mpc: 'Computation setup',
  sup: 'Suppression rules',
  law: 'Legal layer',
};

const o = (value: string, label: string): Option => ({ value, label });
const has = (c: Ctx, law: LawId) => applies(c.base, law);

export const IMPL_QUESTIONS: ImplQuestion[] = [
  // ---- Differential privacy (central and local) ----
  {
    id: 'dp.releases', group: 'dp',
    text: 'How many times will results from this data be released?',
    options: [o('1', 'Once'), o('3', 'A fixed number, about 2 to 4 (e.g. interim, final, updated)'), o('ongoing', 'Ongoing, with no planned end')],
  },
  {
    id: 'dp.unit', group: 'dp',
    text: 'Can one person contribute to more than one cell or record?',
    help: 'A customer with two kinds of purchase, or a trial participant with two side effects, appears in two cells.',
    options: [o('no', 'No, one person affects one cell'), o('bounded', 'Yes, but we can cap it'), o('unbounded', 'Yes, with no natural cap')],
  },
  {
    id: 'dp.cap', group: 'dp',
    text: 'At most how many cells should one person be allowed to affect?',
    help: 'Contributions above the cap get dropped before release. The cap is the sensitivity.',
    appliesWhen: (c) => c.impl['dp.unit'] === 'bounded' || c.impl['dp.unit'] === 'unbounded',
    options: [o('2', '2'), o('3', '3'), o('5', '5')],
  },
  {
    id: 'dp.query', group: 'dp',
    text: 'What kind of statistics are released?',
    options: [o('counts', 'Counts and tables'), o('sums', 'Sums or averages of bounded values'), o('many', 'Many queries, or training a model')],
  },
  {
    id: 'dp.smallest', group: 'dp',
    text: 'What is the smallest count that still needs to be useful?',
    options: [o('5', 'Around 5'), o('20', 'Around 20'), o('100', '100 or more')],
  },
  {
    id: 'dp.error', group: 'dp',
    text: 'How far off can a released count be, 95% of the time?',
    options: [o('2', 'Within ±2'), o('5', 'Within ±5'), o('10', 'Within ±10')],
  },
  {
    id: 'ldp.n', group: 'ldp',
    text: 'Roughly how many people will send reports?',
    options: [o('small', 'Under 1,000'), o('mid', '1,000 to 100,000'), o('large', 'Over 100,000')],
  },
  {
    id: 'ldp.type', group: 'ldp',
    text: 'What does each person report?',
    options: [o('binary', 'A yes/no answer'), o('categorical', 'One of several categories'), o('numeric', 'A number')],
  },

  // ---- k-anonymity ----
  {
    id: 'ka.size', group: 'ka',
    text: 'How many records are in the dataset?',
    options: [o('small', 'Under 100'), o('mid', '100 to 10,000'), o('large', 'Over 10,000')],
  },
  {
    id: 'ka.qi', group: 'ka',
    text: 'Which quasi-identifiers are in the data?',
    options: [o('few', 'A few coarse ones (age, sex, state)'), o('many', 'Detailed ones (dates, ZIP codes, site, occupation)')],
  },
  {
    id: 'ka.skew', group: 'ka',
    text: 'What does the sensitive column look like?',
    options: [
      o('balanced', 'Several values, none dominant'),
      o('dominant', 'One value covers most rows'),
      o('rare', 'Some values are rare and especially sensitive'),
    ],
  },
  {
    id: 'ka.drop', group: 'ka',
    text: 'Can some records be left out of the release?',
    options: [o('yes', 'Yes, a small share'), o('no', 'No, every record must be included')],
  },

  // ---- Synthetic data ----
  {
    id: 'syn.purpose', group: 'syn',
    text: 'What will the synthetic data be used for?',
    options: [o('testing', 'Testing software and pipelines'), o('explore', 'Exploratory research'), o('results', 'Results that will be reported')],
  },
  {
    id: 'syn.size', group: 'syn',
    text: 'How big is the real dataset?',
    options: [o('small', 'Under 1,000 rows'), o('large', '1,000 rows or more')],
  },
  {
    id: 'syn.rare', group: 'syn',
    text: 'Do rare cases matter to the people using it?',
    options: [o('yes', 'Yes'), o('no', 'No, overall patterns are enough')],
  },

  // ---- Privacy Funnel ----
  {
    id: 'pf.named', group: 'pf',
    text: 'Are the sensitive attributes known in advance?',
    options: [o('yes', 'Yes, we can list them'), o('no', 'No, anything could be sensitive')],
  },
  {
    id: 'pf.type', group: 'pf',
    text: 'What kind of data is it?',
    appliesWhen: (c) => c.impl['pf.named'] === 'yes',
    options: [o('small', 'A few categorical columns'), o('large', 'Many columns, continuous or high-dimensional')],
  },
  {
    id: 'pf.leak', group: 'pf',
    text: 'How much can an attacker’s guess about the sensitive attribute improve?',
    appliesWhen: (c) => c.impl['pf.named'] === 'yes',
    options: [o('none', 'Barely at all'), o('some', 'Some, if utility needs it')],
  },

  // ---- MPC ----
  {
    id: 'mpc.parties', group: 'mpc',
    text: 'How many organizations hold inputs?',
    options: [o('2', 'Two'), o('few', '3 to 10'), o('many', 'More than 10')],
  },
  {
    id: 'mpc.compute', group: 'mpc',
    text: 'What has to be computed?',
    options: [o('sums', 'Sums, counts or averages'), o('stats', 'Statistics like regressions or comparisons'), o('ml', 'Training a model')],
  },
  {
    id: 'mpc.hardware', group: 'mpc',
    text: 'Would all parties trust secure hardware from a chip or cloud vendor?',
    options: [o('yes', 'Yes'), o('no', 'No')],
  },
  {
    id: 'mpc.threat', group: 'mpc',
    text: 'Might a party cheat, not just look?',
    help: 'Semi-honest parties follow the protocol but try to learn extra. Malicious ones may deviate.',
    appliesWhen: (c) => c.impl['mpc.hardware'] === 'no',
    options: [o('semi', 'No, they follow the protocol'), o('malicious', 'Possibly')],
  },
  {
    id: 'mpc.frequency', group: 'mpc',
    text: 'How often will it run?',
    options: [o('once', 'Once'), o('recurring', 'Regularly')],
  },

  // ---- Suppression ----
  {
    id: 'sup.min', group: 'sup',
    text: 'Does a regulator or data provider set a minimum cell size?',
    options: [o('yes', 'Yes'), o('no', 'No')],
  },
  {
    id: 'sup.totals', group: 'sup',
    text: 'Are row or column totals published?',
    options: [o('yes', 'Yes'), o('no', 'No')],
  },

  // ---- Law (every path). One follow-up per law that Q5 triggered. ----
  {
    id: 'law.safeHarbor', group: 'law',
    text: 'HIPAA: could you remove all 18 Safe Harbor identifiers and still do what you need?',
    help: 'Includes names, all dates more specific than the year, and ZIP codes beyond the first 3 digits.',
    appliesWhen: (c) => has(c, 'hipaa'),
    options: [o('yes', 'Yes'), o('no', 'No, we need some of them')],
  },
  {
    id: 'law.gdpr', group: 'law',
    text: 'GDPR: could anyone, using reasonably likely means, link the released data back to a person?',
    appliesWhen: (c) => has(c, 'gdpr'),
    options: [o('yes', 'Yes'), o('no', 'No'), o('unsure', 'Not sure')],
  },
  {
    id: 'law.ccpa', group: 'law',
    text: 'CCPA: can you publicly commit not to re-identify, and bind recipients to the same by contract?',
    // HIPAA-covered data is exempt from CCPA, so the question only matters without it.
    appliesWhen: (c) => has(c, 'ccpa') && !has(c, 'hipaa'),
    options: [o('yes', 'Yes'), o('no', 'No')],
  },
  {
    id: 'law.coppa', group: 'law',
    text: 'COPPA: do you have verifiable parental consent for the collection?',
    appliesWhen: (c) => has(c, 'coppa'),
    options: [o('yes', 'Yes'), o('no', 'No, or not yet')],
  },
  {
    id: 'law.ferpa', group: 'law',
    text: 'FERPA: who receives the records?',
    appliesWhen: (c) => has(c, 'ferpa'),
    options: [o('study', 'Researchers doing a study for the school, under a written agreement'), o('other', 'Anyone else, including the public')],
  },
  {
    id: 'law.foia', group: 'law',
    text: 'FOIA: does the submission include trade secrets or confidential commercial information?',
    appliesWhen: (c) => has(c, 'foia'),
    options: [o('yes', 'Yes'), o('no', 'No')],
  },
  {
    id: 'law.audience', group: 'law',
    text: 'Who receives the data or results?',
    options: [o('public', 'The public'), o('partners', 'Named outside partners'), o('internal', 'Only people inside the organization')],
  },
];

const BY_ID = new Map(IMPL_QUESTIONS.map((q) => [q.id, q]));

export function implQuestions(leaf: Leaf, base: Answers, impl: ImplAnswers): ImplQuestion[] {
  const groups = GROUPS[leaf];
  const c: Ctx = { leaf, base, impl };
  return IMPL_QUESTIONS.filter((q) => groups.includes(q.group) && (!q.appliesWhen || q.appliesWhen(c)));
}

/** Same idea as sanitize() for stage one: drop anything invalid or no longer asked. */
export function sanitizeImpl(leaf: Leaf, base: Answers, raw: unknown): ImplAnswers {
  if (typeof raw !== 'object' || raw === null) return {};
  let out: ImplAnswers = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const q = BY_ID.get(k);
    if (q && typeof v === 'string' && q.options.some((opt) => opt.value === v)) out[k] = v;
  }
  for (;;) {
    const visible = new Set(implQuestions(leaf, base, out).map((q) => q.id));
    const next: ImplAnswers = {};
    for (const [k, v] of Object.entries(out)) if (visible.has(k)) next[k] = v;
    if (Object.keys(next).length === Object.keys(out).length) return next;
    out = next;
  }
}

export function encodeImpl(impl: ImplAnswers): string {
  return IMPL_QUESTIONS.filter((q) => impl[q.id] !== undefined)
    .map((q) => `${q.id}.${impl[q.id]}`)
    .join('~');
}

export function decodeImpl(s: string | null | undefined): ImplAnswers {
  if (!s) return {};
  const out: ImplAnswers = {};
  for (const part of s.split('~')) {
    const i = part.lastIndexOf('.');
    if (i > 0) out[part.slice(0, i)] = part.slice(i + 1);
  }
  return out; // callers sanitize against the current leaf
}

// ------------------------------------------------------------------------
// Turning answers into decisions

export interface Decision {
  topic: string;
  choice: string;
  why: string;
  /** True when the decision is waiting on an unanswered question. */
  pending?: boolean;
  level?: 'risk' | 'check';
}

const LN20 = Math.log(20);

export interface DpNumbers {
  sensitivity: number;
  releases: number;
  epsPerRelease: number;
  epsTotal: number;
  error: number;
  smallest: number;
}

/** Epsilon needed so 95% of Laplace noise lands within the tolerated error: eps = sens * ln 20 / error. */
export function dpNumbers(impl: ImplAnswers): DpNumbers | null {
  const unit = impl['dp.unit'];
  const releasesRaw = impl['dp.releases'];
  const errRaw = impl['dp.error'];
  const smallRaw = impl['dp.smallest'];
  if (!unit || !releasesRaw || !errRaw || !smallRaw) return null;
  const sensitivity = unit === 'no' ? 1 : Number(impl['dp.cap']);
  if (!Number.isFinite(sensitivity) || sensitivity <= 0) return null;
  // Ongoing releases: plan per year and assume quarterly releases within it.
  const releases = releasesRaw === 'ongoing' ? 4 : Number(releasesRaw);
  const error = Number(errRaw);
  const smallest = Number(smallRaw);
  const epsPerRelease = (sensitivity * LN20) / error;
  return { sensitivity, releases, epsPerRelease, epsTotal: epsPerRelease * releases, error, smallest };
}

function epsVerdict(eps: number): string {
  if (eps <= 1) return 'a strong guarantee';
  if (eps <= 4) return 'a moderate guarantee, in the range many real deployments use';
  if (eps <= 10) return 'a weak guarantee; say so publicly rather than hide it';
  return 'too weak to mean much; release less detail instead';
}

const fmt = (x: number) => (x >= 10 ? x.toFixed(0) : x.toFixed(2));

function pend(topic: string, what: string): Decision {
  return { topic, choice: '–', why: `Answer “${what}” to decide this.`, pending: true };
}

function dpPlan(c: Ctx): Decision[] {
  const { impl, leaf } = c;
  const d: Decision[] = [];
  const local = leaf === 'localDp';

  d.push({
    topic: 'Model',
    choice: local ? 'Local' : 'Central',
    why: local
      ? 'No single party is trusted with raw data, so each person randomizes before sending.'
      : 'One trusted holder computes the true statistics and adds noise once, which is far more accurate than local noise.',
  });

  if (!impl['dp.unit']) d.push(pend('Unit of privacy', 'Can one person contribute to more than one cell'));
  else if (impl['dp.unit'] === 'no') d.push({ topic: 'Unit of privacy', choice: 'Person (sensitivity 1)', why: 'Each person affects one cell, so record-level and person-level protection coincide.' });
  else if (impl['dp.cap']) {
    d.push({
      topic: 'Unit of privacy',
      choice: `Person, contributions capped at ${impl['dp.cap']}`,
      why: `Protect people, not events. Drop a person's contributions beyond ${impl['dp.cap']} cells before computing, which bounds the sensitivity at ${impl['dp.cap']}.${impl['dp.unit'] === 'unbounded' ? ' Without the cap there is no finite sensitivity and DP cannot be applied.' : ''}`,
    });
  } else d.push(pend('Unit of privacy', 'At most how many cells'));

  const q = impl['dp.query'];
  if (!q) d.push(pend('Mechanism', 'What kind of statistics'));
  else if (local) {
    const t = impl['ldp.type'];
    d.push({
      topic: 'Mechanism',
      choice: t === 'binary' ? 'Randomized response' : t === 'categorical' ? 'Unary encoding or RAPPOR-style hashing' : t === 'numeric' ? 'Bounded numeric perturbation (clip, then add Laplace)' : '–',
      why: t ? 'Standard local mechanisms for this answer type; the server de-biases the aggregate.' : 'Answer “What does each person report” to decide this.',
      pending: !t,
    });
  } else {
    d.push({
      topic: 'Mechanism',
      choice: q === 'counts' ? 'Laplace (or its integer version, the geometric mechanism)' : q === 'sums' ? 'Laplace on clipped values' : 'Gaussian with Rényi or zCDP accounting (DP-SGD for models)',
      why:
        q === 'counts'
          ? 'Counts have small L1 sensitivity, which is what Laplace is calibrated to.'
          : q === 'sums'
            ? 'Clip each value to a known range [a, b]; the sensitivity is then b − a per person.'
            : 'Many queries compose badly under pure ε. Gaussian noise with tighter accounting keeps the total budget usable.',
    });
  }

  const n = dpNumbers(impl);
  if (!n) d.push(pend('Epsilon', 'How far off can a released count be'));
  else if (!local) {
    d.push({
      topic: 'ε per release',
      choice: fmt(n.epsPerRelease),
      why: `To keep 95% of counts within ±${n.error} with sensitivity ${n.sensitivity}: ε = ${n.sensitivity} × ln 20 / ${n.error}. This is ${epsVerdict(n.epsPerRelease)}.`,
      level: n.epsPerRelease > 4 ? 'check' : undefined,
    });
    d.push({
      topic: 'Total ε',
      choice: impl['dp.releases'] === 'ongoing' ? `${fmt(n.epsTotal)} per year` : fmt(n.epsTotal),
      why:
        impl['dp.releases'] === 'ongoing'
          ? 'Assuming quarterly releases. Ongoing releases can’t have an unlimited budget: set a yearly cap and never reset it silently. If the same people stay in the data, a reset is a new disclosure.'
          : `${n.releases} release${n.releases > 1 ? 's' : ''} × ${fmt(n.epsPerRelease)}, by sequential composition. Fix the split before the first release.`,
      level: n.epsTotal > 10 ? 'risk' : undefined,
    });
    if (n.error * 2 > n.smallest) {
      d.push({
        topic: 'Small counts',
        choice: 'Merge or suppress',
        why: `Noise of ±${n.error} is large next to counts around ${n.smallest}. Merge rare categories or suppress counts below ${Math.max(5, n.error)} after noise (post-processing costs no budget).`,
        level: 'check',
      });
    } else {
      d.push({ topic: 'Small counts', choice: 'Publish as is', why: `Counts around ${n.smallest} survive noise of ±${n.error}.` });
    }
  } else {
    const size = impl['ldp.n'];
    d.push({
      topic: 'Feasibility',
      choice: size === 'small' ? 'Not recommended' : size === 'mid' ? 'Workable for simple statistics' : size === 'large' ? 'Good fit' : '–',
      why: size
        ? 'Local DP error shrinks like 1/(ε√n). With few people the noise swamps the signal; consider central DP with a trusted third party or MPC instead.'
        : 'Answer “Roughly how many people” to decide this.',
      pending: !size,
      level: size === 'small' ? 'risk' : undefined,
    });
    d.push({
      topic: 'ε per report',
      choice: '1 to 4',
      why: 'Local deployments use larger ε than central ones because every report is noised separately. Keep it fixed per person per period.',
    });
  }
  return d;
}

function kaPlan(c: Ctx): Decision[] {
  const { impl, base } = c;
  const d: Decision[] = [];
  const outside = base.outside === 'likely';
  const size = impl['ka.size'];
  if (!size) d.push(pend('k', 'How many records'));
  else {
    const k = outside ? 10 : 5;
    d.push({
      topic: 'k',
      choice: String(k),
      why: `${outside ? 'Outside data is likely, so use a larger group size.' : 'k = 5 is a common baseline.'}${size === 'small' ? ' With under 100 records, k-anonymity will erase most of the detail; a controlled-access enclave or synthetic data may serve better.' : ''}`,
      level: size === 'small' ? 'risk' : undefined,
    });
  }
  const qi = impl['ka.qi'];
  d.push(
    !qi
      ? pend('Generalization', 'Which quasi-identifiers')
      : {
          topic: 'Generalization',
          choice: qi === 'few' ? 'Full-domain generalization' : 'Multidimensional (Mondrian), dates to year or shifted per person, ZIP to 3 digits',
          why:
            qi === 'few'
              ? 'With few coarse columns, generalizing each column uniformly (e.g. with the ARX tool) is simple and easy to explain.'
              : 'Detailed quasi-identifiers make almost every row unique. Partitioning the data adaptively keeps more detail than coarsening every column the same way.',
        },
  );
  const skew = impl['ka.skew'];
  d.push(
    !skew
      ? pend('Sensitive column', 'What does the sensitive column look like')
      : {
          topic: 'Sensitive column',
          choice: skew === 'balanced' ? 'Distinct l-diversity, l = 2' : skew === 'dominant' ? 'l-diversity, l = 3' : 't-closeness',
          why:
            skew === 'balanced'
              ? 'Stops the homogeneity attack, where everyone in a group shares one value.'
              : skew === 'dominant'
                ? 'When one value dominates, groups easily end up all the same. Require more distinct values per group.'
                : 'When rare values are the sensitive ones, l-diversity can still leak them. t-closeness keeps each group’s distribution close to the overall one.',
        },
  );
  const drop = impl['ka.drop'];
  d.push(
    !drop
      ? pend('Outliers', 'Can some records be left out')
      : {
          topic: 'Outliers',
          choice: drop === 'yes' ? 'Suppress up to 5% of records' : 'Generalize further, no suppression',
          why:
            drop === 'yes'
              ? 'Dropping a few outliers (the oldest person, the one rural ZIP) saves the rest of the table from heavy generalization. Report how many were dropped.'
              : 'Outliers have to be merged by coarsening, so expect wider age bands and fewer ZIP digits.',
        },
  );
  if (outside) {
    d.push({
      topic: 'Residual risk',
      choice: 'Add a data use agreement',
      why: 'k-anonymity gives no guarantee against outside data it didn’t anticipate. Contractually ban re-identification and linkage.',
      level: 'check',
    });
  }
  return d;
}

function synPlan(c: Ctx): Decision[] {
  const { impl, base } = c;
  const d: Decision[] = [];
  const purpose = impl['syn.purpose'];
  const size = impl['syn.size'];
  const dpTrain = base.outside === 'likely' || purpose === 'results';
  d.push(
    !size
      ? pend('Generator', 'How big is the real dataset')
      : {
          topic: 'Generator',
          choice: `${size === 'small' ? 'Marginal-based (e.g. MST, PrivBayes)' : 'Marginal-based, or a deep model such as CTGAN if relationships are complex'}${dpTrain ? ', trained with DP' : ''}`,
          why: `${size === 'small' ? 'Deep models overfit small data and can memorize rows.' : 'Enough data for richer models.'}${dpTrain ? ' DP training bounds what the generator can memorize about any one person.' : ''}`,
        },
  );
  if (dpTrain) d.push({ topic: 'Generator ε', choice: '1 to 4 total', why: 'Spend it once on training. Every synthetic row generated afterwards is post-processing.' });
  d.push(
    !purpose
      ? pend('Use', 'What will the synthetic data be used for')
      : {
          topic: 'Use',
          choice: purpose === 'testing' ? 'Low fidelity is fine' : purpose === 'explore' ? 'Explore, then confirm on real data' : 'Confirm every reported result on real data',
          why:
            purpose === 'results'
              ? 'Synthetic data can invent or erase effects. Run final analyses on the real data in a controlled environment.'
              : purpose === 'explore'
                ? 'Use it to form hypotheses and write code; check findings against the real data.'
                : 'Schema and rough distributions are enough to test pipelines.',
          level: purpose === 'results' ? 'check' : undefined,
        },
  );
  if (impl['syn.rare'] === 'yes') {
    d.push({ topic: 'Rare cases', choice: 'Keep analysis on real data', why: 'Generators smooth over rare cases, and DP noise hits them hardest. Analyze them in an enclave instead.', level: 'check' });
  }
  d.push({ topic: 'Evaluation', choice: 'Fidelity + privacy tests', why: 'Compare marginals and correlations; measure distance to the closest real record and run a membership inference test.' });
  return d;
}

function pfPlan(c: Ctx): Decision[] {
  const { impl } = c;
  if (!impl['pf.named']) return [pend('Fit', 'Are the sensitive attributes known')];
  if (impl['pf.named'] === 'no') {
    return [{ topic: 'Fit', choice: 'Use DP or k-anonymity + l-diversity instead', why: 'The Privacy Funnel needs a named sensitive attribute S to minimize information about. Without one it has nothing to optimize.', level: 'risk' }];
  }
  const d: Decision[] = [{ topic: 'Fit', choice: 'Privacy Funnel', why: 'Write down S (e.g. HIV status, genotype) and the useful attributes U before building anything.' }];
  const type = impl['pf.type'];
  d.push(
    !type
      ? pend('Method', 'What kind of data')
      : {
          topic: 'Method',
          choice: type === 'small' ? 'Solve the funnel directly over the joint distribution' : 'Learn the mapping adversarially',
          why:
            type === 'small'
              ? 'With small alphabets the optimization over p(y|x) is tractable and exact.'
              : 'Train an encoder to keep U predictable while an adversary tries and fails to predict S.',
        },
  );
  const leak = impl['pf.leak'];
  d.push(
    !leak
      ? pend('Trade-off', 'How much can an attacker’s guess improve')
      : {
          topic: 'Trade-off',
          choice: leak === 'none' ? 'Mutual information with S near 0' : 'Bounded leakage, tuned for utility',
          why: 'Audit by training a fresh classifier for S on the release and comparing it to guessing the most common value.',
        },
  );
  return d;
}

function mpcPlan(c: Ctx): Decision[] {
  const { impl, base } = c;
  const d: Decision[] = [];
  const parties = impl['mpc.parties'], compute = impl['mpc.compute'], hw = impl['mpc.hardware'];
  if (!parties || !compute || !hw) d.push(pend('Technique', !parties ? 'How many organizations' : !compute ? 'What has to be computed' : 'Would all parties trust secure hardware'));
  else if (hw === 'yes') {
    d.push({ topic: 'Technique', choice: 'Trusted execution environment (e.g. Intel SGX/TDX, AWS Nitro Enclaves)', why: 'Much cheaper than cryptographic MPC. The trust moves to the hardware vendor, and side-channel attacks are a known weakness.' });
  } else if (compute === 'sums') {
    d.push({ topic: 'Technique', choice: 'Additive secret sharing', why: 'Each party splits its numbers into random shares; sums are computed on shares. This is the setup used for the Boston Women’s Workforce Council pay study.' });
  } else if (parties === '2') {
    d.push({ topic: 'Technique', choice: compute === 'ml' ? 'Homomorphic encryption or 2-party secret sharing' : 'Garbled circuits', why: 'Two-party protocols handle comparisons and logic well. Model training is slow, so start with a small model.' });
  } else {
    d.push({ topic: 'Technique', choice: compute === 'ml' ? 'Federated learning with secure aggregation, or an MPC framework (MP-SPDZ, CrypTen)' : 'Secret-sharing MPC framework (e.g. MP-SPDZ)', why: 'General-purpose frameworks handle many parties; expect large slowdowns compared to plaintext.' });
  }
  if (impl['mpc.threat']) {
    d.push({
      topic: 'Security model',
      choice: impl['mpc.threat'] === 'malicious' ? 'Malicious security' : 'Semi-honest security',
      why: impl['mpc.threat'] === 'malicious' ? 'Protocols with integrity checks (SPDZ-style) catch cheating, at several times the cost.' : 'Cheaper, but only safe if parties are contractually and practically bound to follow the protocol.',
    });
  }
  if (impl['mpc.frequency'] === 'recurring') d.push({ topic: 'Operations', choice: 'Automate a fixed computation', why: 'Agree on the exact function once; every change to it needs every party’s sign-off.' });
  d.push({
    topic: 'Output',
    choice: base.outside === 'likely' || impl['law.audience'] === 'public' ? 'Add DP to the result' : 'Restrict who sees the result',
    why: 'MPC hides the inputs, not what the output itself reveals. A total over three organizations can still expose one of them.',
  });
  return d;
}

function supPlan(c: Ctx): Decision[] {
  const { impl, base } = c;
  const d: Decision[] = [];
  d.push(
    !impl['sup.min']
      ? pend('Minimum cell size', 'Does a regulator set a minimum cell size')
      : { topic: 'Minimum cell size', choice: impl['sup.min'] === 'yes' ? 'Use the required size (CMS uses 11)' : '11, or at least 5', why: 'Cells below the threshold are hidden or merged.' },
  );
  if (impl['sup.totals'] === 'yes') {
    d.push({ topic: 'Complementary suppression', choice: 'Required', why: 'If totals are published, one hidden cell can be recovered by subtraction. Hide at least one more cell in each affected row and column.', level: 'check' });
  } else if (impl['sup.totals'] === 'no') {
    d.push({ topic: 'Complementary suppression', choice: 'Not needed', why: 'No totals to subtract from.' });
  } else d.push(pend('Complementary suppression', 'Are row or column totals published'));
  if (base.repeat === 'yes') {
    d.push({ topic: 'Release log', choice: 'Check each table against earlier ones', why: 'Keep every published cell on file and test new tables for differencing before release.', level: 'check' });
  }
  return d;
}

function lawPlan(c: Ctx): Decision[] {
  const { impl, base } = c;
  const d: Decision[] = [];
  const legal = legalLayer(base);

  if (legal.consult) {
    d.push({ topic: 'Applicable law', choice: 'Further legal consultation', why: CONSULT_TEXT, level: 'check' });
  }
  for (const law of legal.applicable) {
    switch (law.id) {
      case 'hipaa': {
        const sh = impl['law.safeHarbor'];
        d.push(
          !sh
            ? pend('HIPAA', 'Could you remove all 18 Safe Harbor identifiers')
            : {
                topic: 'HIPAA',
                choice: sh === 'yes' ? 'Safe Harbor, 45 CFR 164.514(b)(2)' : 'Expert Determination, 45 CFR 164.514(b)(1)',
                why:
                  sh === 'yes'
                    ? 'Remove the 18 listed identifiers and have no actual knowledge that the rest could identify someone.'
                    : 'A qualified expert certifies the re-identification risk is very small. The technical analysis above is the evidence for that report.',
              },
        );
        break;
      }
      case 'gdpr': {
        const g = impl['law.gdpr'];
        d.push(
          !g
            ? pend('GDPR', 'Could anyone link the released data back to a person')
            : g === 'no'
              ? { topic: 'GDPR', choice: 'Anonymous data, outside GDPR (Recital 26)', why: 'Document the anonymization assessment and revisit it as outside data grows.' }
              : { topic: 'GDPR', choice: 'Treat as pseudonymized personal data', why: 'Needs a lawful basis (Art. 6, plus Art. 9 for health data) and a DPIA (Art. 35).', level: 'check' },
        );
        break;
      }
      case 'ccpa': {
        const v = impl['law.ccpa'];
        const exempt = has(c, 'hipaa');
        d.push(
          exempt
            ? { topic: 'CCPA', choice: 'Likely exempt', why: 'Health data covered by HIPAA, and clinical trial data under federal human-subjects rules, are exempt from CCPA. HIPAA governs instead.' }
            : !v
              ? pend('CCPA', 'Can you publicly commit not to re-identify')
              : v === 'yes'
                ? { topic: 'CCPA', choice: 'Release as de-identified data', why: 'Keep the technical measures above, publish the no-re-identification commitment, and put it in every recipient contract.' }
                : { topic: 'CCPA', choice: 'Still personal information', why: 'Without those commitments the data stays in scope: notice, opt-out of sale or sharing, and deletion rights all apply.', level: 'risk' },
        );
        break;
      }
      case 'coppa': {
        const v = impl['law.coppa'];
        d.push(
          !v
            ? pend('COPPA', 'Do you have verifiable parental consent')
            : v === 'yes'
              ? { topic: 'COPPA', choice: 'Consent in place', why: 'Keep collection to what the purpose needs and honor parents\u2019 requests to review or delete.' }
              : { topic: 'COPPA', choice: 'Get consent before collecting', why: 'Collecting personal information from under-13s online without verifiable parental consent is not allowed. Local DP reduces what is collected but does not remove the requirement.', level: 'risk' },
        );
        break;
      }
      case 'ferpa': {
        const v = impl['law.ferpa'];
        d.push(
          !v
            ? pend('FERPA', 'Who receives the records')
            : v === 'study'
              ? { topic: 'FERPA', choice: 'Studies exception', why: 'Identifiable records can go to researchers working for the school under a written agreement that limits use and requires destruction afterwards.' }
              : { topic: 'FERPA', choice: 'De-identified records only', why: 'Outside an exception, records must be de-identified so a reasonable person in the school community could not identify a student.', level: 'check' },
        );
        break;
      }
      case 'foia': {
        const v = impl['law.foia'];
        d.push(
          !v
            ? pend('FOIA', 'Does the submission include trade secrets')
            : {
                topic: 'FOIA',
                choice: v === 'yes' ? 'Mark for Exemptions 4 and 6' : 'Rely on Exemption 6',
                why:
                  v === 'yes'
                    ? 'Label confidential commercial material when submitting so the agency can withhold it, and rely on Exemption 6 for participants\u2019 medical information.'
                    : 'Participant-level medical information is shielded by Exemption 6, but anything already aggregated may be released on request. Submit only what the agency needs.',
              },
        );
        break;
      }
    }
  }
  for (const note of legal.notes) d.push({ topic: 'Laws together', choice: 'Overlap', why: note });

  if (base.mandated === 'public' || base.mandated === 'regulator') {
    d.push({ topic: 'Mandated reporting', choice: 'Check the reporting rule', why: 'Rules like FDAAA 801 fix which results must be posted. Confirm which figures must be exact and which can be noised or suppressed.' });
  }

  const aud = impl['law.audience'];
  d.push(
    !aud
      ? pend('Recipients', 'Who receives the data or results')
      : {
          topic: 'Recipients',
          choice: aud === 'public' ? 'No contract possible' : aud === 'partners' ? 'Data use agreement' : 'Access controls and audit logs',
          why:
            aud === 'public'
              ? 'Readers of a public release can\u2019t be bound by contract, so the technical protection has to hold on its own.'
              : aud === 'partners'
                ? `Ban re-identification and linkage, require breach notice, and limit onward sharing.${has(c, 'hipaa') ? ' Add a business associate agreement if the partner handles PHI for you.' : ''}`
                : 'Limit access to the minimum necessary and log who queries what.',
        },
  );
  return d;
}

export interface PlanSection {
  title: string;
  decisions: Decision[];
}

export function implementationPlan(leaf: Leaf, base: Answers, impl: ImplAnswers): PlanSection[] {
  const c: Ctx = { leaf, base, impl };
  const tech: Record<Leaf, () => Decision[]> = {
    centralDp: () => dpPlan(c),
    localDp: () => dpPlan(c),
    kAnon: () => kaPlan(c),
    synthetic: () => synPlan(c),
    funnel: () => pfPlan(c),
    mpc: () => mpcPlan(c),
    suppression: () => supPlan(c),
  };
  return [
    { title: 'Technical decisions', decisions: tech[leaf]() },
    { title: 'Legal decisions', decisions: lawPlan(c) },
  ];
}

/** Settings string for the DP lab (?dp=eps:bound:threshold:split), or null if not applicable. */
export function dpLabParams(leaf: Leaf, impl: ImplAnswers): string | null {
  if (leaf !== 'centralDp') return null;
  const n = dpNumbers(impl);
  if (!n) return null;
  const eps = Math.min(8, Math.max(0.1, Math.round(n.epsTotal * 10) / 10));
  const bound = Math.min(5, n.sensitivity);
  const threshold = n.error * 2 > n.smallest ? Math.min(11, Math.max(5, n.error)) : 0;
  const split = impl['dp.releases'] === '1' ? 'primary' : 'weighted';
  return `${eps}:${bound}:${threshold}:${split}`;
}
