// Shared assessment state: stage-one answers and stage-two answers, kept in the
// URL so any view can be shared or reloaded.

import { useCallback, useEffect, useMemo, useState } from 'react';
import { decodeImpl, encodeImpl, sanitizeImpl, type ImplAnswers } from './core/implementation';
import { decodeAnswers, encodeAnswers, type Answers } from './core/questions';
import { PRODUCT } from './product';
import { recommend, walk, type NodeId, type Recommendation } from './core/tree';

export const REGISTRY_CASE: Answers = {
  release: 'aggregate',
  trust: 'curator',
  outside: 'likely',
  accuracy: 'yes',
  repeat: 'yes',
  identifiable: 'yes',
  euWork: 'no',
  euOffer: 'no',
  euTrack: 'no',
  caResidents: 'no',
  healthLinked: 'yes',
  healthEntity: 'yes',
  studentRecords: 'no',
  kidsOnline: 'no',
  kidsSite: 'no',
  foiaRequest: 'yes',
  mandated: 'regulator',
};

export const REGISTRY_IMPL: ImplAnswers = {
  'dp.releases': '3',
  'dp.unit': 'bounded',
  'dp.cap': '2',
  'dp.query': 'counts',
  'dp.smallest': '5',
  'dp.error': '5',
  'law.safeHarbor': 'no',
  'law.foia': 'yes',
  'law.audience': 'public',
};

function readParam(key: string): string | null {
  return new URLSearchParams(window.location.search).get(key);
}

function writeParams(entries: Record<string, string>) {
  const params = new URLSearchParams(window.location.search);
  for (const [k, v] of Object.entries(entries)) {
    if (v) params.set(k, v);
    else params.delete(k);
  }
  const qs = params.toString();
  window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`);
}

export interface Assessment {
  answers: Answers;
  setAnswers: (fn: (a: Answers) => Answers) => void;
  impl: ImplAnswers;
  setImpl: (id: string, value: string) => void;
  path: NodeId[];
  rec: Recommendation | null;
  loadCase: () => void;
  reset: () => void;
  /** True while the answers are exactly the worked example's. */
  isExample: boolean;
  /** What to call the current assessment in the UI. */
  name: string;
}

export function useAssessment(): Assessment {
  const [answers, setAnswersRaw] = useState<Answers>(() => decodeAnswers(readParam('a')));
  const [rawImpl, setRawImpl] = useState<ImplAnswers>(() => decodeImpl(readParam('i')));

  const path = useMemo(() => walk(answers), [answers]);
  const rec = useMemo(() => recommend(answers), [answers]);
  // Stage-two answers only make sense for the current technology.
  const impl = useMemo(() => (rec ? sanitizeImpl(rec.leaf, answers, rawImpl) : {}), [rec, answers, rawImpl]);

  useEffect(() => writeParams({ a: encodeAnswers(answers), i: encodeImpl(impl) }), [answers, impl]);

  const setAnswers = useCallback((fn: (a: Answers) => Answers) => setAnswersRaw(fn), []);
  const setImpl = useCallback((id: string, value: string) => setRawImpl((cur) => ({ ...cur, [id]: value })), []);
  const loadCase = useCallback(() => {
    setAnswersRaw(REGISTRY_CASE);
    setRawImpl(REGISTRY_IMPL);
  }, []);
  const reset = useCallback(() => {
    setAnswersRaw({});
    setRawImpl({});
  }, []);

  const isExample = encodeAnswers(answers) === encodeAnswers(REGISTRY_CASE);
  const name = isExample ? `Example: ${PRODUCT.exampleName}` : PRODUCT.newName;

  return { answers, setAnswers, impl, setImpl, path, rec, loadCase, reset, isExample, name };
}
