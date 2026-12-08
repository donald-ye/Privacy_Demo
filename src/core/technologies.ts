import type { Leaf } from './tree';

export interface Technology {
  name: string;
  summary: string;
  limit: string;
  steps: string[];
}

export const TECHNOLOGIES: Record<Leaf, Technology> = {
  centralDp: {
    name: 'Central differential privacy',
    summary:
      'The data holder computes the statistics and adds calibrated random noise before publishing, so the output barely changes whether or not any one person is in the data.',
    limit: 'Small counts get noisy, and the budget runs out over repeated releases.',
    steps: [
      'Set the unit of privacy to the person, not the individual event or transaction. One person can appear in several rows.',
      'Cap how many cells one person can affect. That cap is the sensitivity.',
      'Fix a total ε and divide it across every planned release before the first one goes out.',
      'Add Laplace noise with scale sensitivity / ε to each count.',
      'Round, clamp at zero, and suppress or merge small cells. Post-processing does not use up budget.',
      'Publish ε, the unit of privacy and the mechanism alongside the table.',
    ],
  },
  localDp: {
    name: 'Local differential privacy',
    summary:
      'Each person randomizes their own answer before sending it, so the collector never sees true values.',
    limit: 'Needs far more people than central DP for the same accuracy.',
    steps: [
      'Choose a local mechanism, e.g. randomized response for yes/no items.',
      'Set a per-person ε. It is usually larger than in central DP.',
      'Collect the randomized reports and correct the estimates for the known noise.',
      'Check the sample is big enough for the error you can tolerate.',
    ],
  },
  suppression: {
    name: 'Cell suppression with legal controls',
    summary:
      'Exact figures are published, but small cells are hidden or merged and recipients are bound by agreements on use.',
    limit: 'No formal guarantee. Vulnerable to differencing across releases and to linkage.',
    steps: [
      'Pick a minimum cell size (CMS uses 11).',
      'Suppress complementary cells so hidden values can’t be recovered from totals.',
      'Compare each new release against earlier ones before publishing.',
      'Put the remaining risk in a data use agreement.',
    ],
  },
  synthetic: {
    name: 'Synthetic data',
    summary: 'Artificial records that keep the statistical patterns of the real data.',
    limit: 'Generators can memorize real records and miss rare cases.',
    steps: [
      'Fit a generator to the real data (a statistical model, Bayesian network or GAN).',
      'Train it with differential privacy if outside data is a concern.',
      'Check utility (marginals, correlations) and privacy (distance to the nearest real record).',
      'Label it as synthetic and keep it out of confirmatory analysis.',
    ],
  },
  kAnon: {
    name: 'k-anonymity',
    summary:
      'Direct identifiers are removed and quasi-identifiers generalized until every record matches at least k−1 others.',
    limit: 'Vulnerable to linkage attacks, especially for rare diseases and small groups.',
    steps: [
      'Remove direct identifiers (names, account or record numbers, exact dates).',
      'List the quasi-identifiers: age, ZIP, sex, site, visit dates.',
      'Choose k based on sensitivity, group sizes and what outside data exists.',
      'Generalize or suppress until every group has at least k rows.',
      'Check l-diversity so no group shares a single sensitive value.',
    ],
  },
  funnel: {
    name: 'Privacy Funnel',
    summary:
      'Releases a transformed version of the data that keeps useful information while minimizing mutual information with chosen sensitive attributes.',
    limit: 'Someone has to decide which attributes count as sensitive and which as useful.',
    steps: [
      'Name the sensitive attributes S and the useful ones U.',
      'Learn a mapping that keeps information about U and removes it about S.',
      'Choose the trade-off point.',
      'Test it by training a model to predict S from the release.',
    ],
  },
  mpc: {
    name: 'Secure multi-party computation',
    summary:
      'Organizations compute a joint result on secret-shared inputs without revealing their own data to each other, as in the Boston Women’s Workforce Council pay study.',
    limit: 'Computational cost on complex operations, and the trust assumptions it requires.',
    steps: [
      'Write down exactly which function is computed and who sees the result.',
      'Choose a protocol and threat model (semi-honest or malicious parties).',
      'Estimate compute and network cost for the real data size.',
      'If the result is published, add DP to it. MPC hides inputs, not what the output reveals.',
    ],
  },
};
