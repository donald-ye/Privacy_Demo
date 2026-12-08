// Synthetic data for the registry use case. Nothing here describes real people.
// Organ classes follow MedDRA naming, as clinicaltrials.gov results tables do.

import type { Participant } from '../kanon';

export const ARMS = [
  { name: 'Placebo', n: 40 },
  { name: 'Drug 10 mg', n: 38 },
  { name: 'Drug 20 mg', n: 12 },
] as const;

export const EVENTS = [
  { term: 'Nausea', soc: 'Gastrointestinal disorders', serious: false },
  { term: 'Headache', soc: 'Nervous system disorders', serious: false },
  { term: 'Fatigue', soc: 'General disorders', serious: false },
  { term: 'Hepatic enzyme increased', soc: 'Investigations', serious: true },
  { term: 'Anaphylactic reaction', soc: 'Immune system disorders', serious: true },
] as const;

export const RELEASES = [
  { name: 'Interim', when: 'Month 6' },
  { name: 'Primary completion', when: 'Month 18' },
  { name: 'Updated', when: 'Month 24' },
] as const;

/** COUNTS[release][event][arm]: participants with at least one such event. */
export const COUNTS: number[][][] = [
  [
    [3, 6, 2],
    [5, 4, 1],
    [2, 3, 1],
    [0, 1, 0],
    [0, 0, 0],
  ],
  [
    [6, 11, 5],
    [9, 8, 3],
    [4, 6, 2],
    [0, 2, 1],
    [0, 0, 1],
  ],
  [
    [6, 12, 5],
    [9, 8, 3],
    [4, 7, 2],
    [0, 2, 2],
    [0, 0, 1],
  ],
];

/** The differencing example: hepatic events in the 20 mg arm, primary vs updated. */
export const DIFFERENCING = { event: 3, arm: 2, from: 1, to: 2 } as const;

export const PARTICIPANTS: Participant[] = [
  { id: 'P01', age: 34, zip: '10027', sex: 'F', event: 'Nausea' },
  { id: 'P02', age: 37, zip: '10025', sex: 'F', event: 'Headache' },
  { id: 'P03', age: 31, zip: '10031', sex: 'F', event: 'Nausea' },
  { id: 'P04', age: 45, zip: '10027', sex: 'M', event: 'Fatigue' },
  { id: 'P05', age: 48, zip: '10032', sex: 'M', event: 'Headache' },
  { id: 'P06', age: 42, zip: '10026', sex: 'M', event: 'Hepatic enzyme increased' },
  { id: 'P07', age: 52, zip: '07302', sex: 'F', event: 'Nausea' },
  { id: 'P08', age: 58, zip: '07306', sex: 'F', event: 'Nausea' },
  { id: 'P09', age: 55, zip: '07310', sex: 'F', event: 'Nausea' },
  { id: 'P10', age: 63, zip: '07302', sex: 'M', event: 'Anaphylactic reaction' },
  { id: 'P11', age: 67, zip: '07307', sex: 'M', event: 'Headache' },
  { id: 'P12', age: 61, zip: '07304', sex: 'M', event: 'Fatigue' },
  { id: 'P13', age: 29, zip: '11375', sex: 'F', event: 'Headache' },
  { id: 'P14', age: 71, zip: '11368', sex: 'M', event: 'Hepatic enzyme increased' },
];
