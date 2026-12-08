# Privacy Decision Tool

Final project for Policy of Privacy Technologies (Donald Ye, Ewan Huh, Kyle Deng, Chi En Peng).

The tool works in two stages. Stage one is a short questionnaire that walks a decision tree and recommends a privacy technology (differential privacy, k-anonymity, synthetic data, the Privacy Funnel, MPC, or suppression plus legal controls), with notes on what to layer on top. Stage two then asks implementation questions for whichever technology was picked (for DP: unit of privacy, contribution cap, release count, tolerated error, which give a concrete ε; for k-anonymity: k, generalization method, l-diversity vs t-closeness; and so on), plus legal questions.

Questions appear conditionally: follow-ups only show up when an earlier answer makes them relevant, and a numbered question that doesn't apply (for example Q4 on the records path) is shown greyed out with the reason it was skipped.

The legal layer (Q5) is a screener of fourteen yes/no questions, L1 to L14, covering the six privacy laws from class. Each law has one rule:

| Law   | Shown as "Check ..." when      |
| ----- | ------------------------------ |
| GDPR  | L1 and at least one of L2, L3, L4 |
| CCPA  | L5 and L6                      |
| HIPAA | L7 and L8                      |
| FERPA | L9, L10 and L11                |
| COPPA | L12 or L13                     |
| FOIA  | L14                            |

Follow-ups only appear when they can change a rule (L2 only after L1 is yes, L3 only after L2 is no, L13 only after L12 is no, and so on). If no rule fires, the tool recommends further legal consultation, so there is always at least one legal step. It also flags interactions, such as CCPA exempting HIPAA-covered and clinical trial data. `laws.test.ts` checks every possible combination of screener answers against these rules.

- **Differential privacy.** Adverse event counts by arm across interim, primary completion and updated releases, with a shared privacy budget and a differencing check.
- **k-anonymity.** Participant records with adjustable generalization, showing groups below k and the homogeneity problem.

## Running it

You need Node 22 or newer (`node -v` to check, `brew install node` if missing).

```sh
make dev        # installs dependencies the first time, then opens http://localhost:5173
```

Other targets (`make` alone lists them):

| Target            | What it does                                                         |
| ----------------- | -------------------------------------------------------------------- |
| `make test`       | Unit tests for the tree, DP and k-anonymity code                     |
| `make check`      | Typecheck, tests and production build                                |
| `make standalone` | One self-contained `dist-standalone/index.html` that opens from disk |
| `make open`       | Build the standalone file and open it                                |
| `make preview`    | Serve the production build                                           |
| `make clean`      | Delete build output (`distclean` also removes `node_modules`)        |

For the presentation, `make open` is the safest option since it needs no server or internet.

## Layout

```
src/
  core/                 plain TypeScript, no React, fully unit-tested
    questions.ts        the questions, input sanitizing, URL encoding
    tree.ts             walks the tree, builds the recommendation and notes
    implementation.ts   stage-two questions and the decisions they produce
    laws.ts             the six class laws, Q5 mapping, interactions
    technologies.ts     text for each technology (summary, limit, steps)
    dp.ts               Laplace mechanism, budget splitting, table release
    kanon.ts            generalization, equivalence classes, k and l
    report.ts           markdown export
    data/registry.ts    synthetic registry data
  components/           React UI (AssessmentPage, PlanPage, ReportPage, labs)
  state.ts              shared assessment state, synced to the URL
  product.ts            product name and copy (rename the tool here)
  App.tsx, main.tsx, styles.css
```

To change a question, edit `QUESTIONS` in `questions.ts`. To change the tree, edit `walk` in `tree.ts` and the node layout in `components/DecisionTree.tsx`. The test in `tree.test.ts` enumerates every possible set of answers and fails if any of them doesn't reach a technology, or if any technology becomes unreachable.

## Method notes

- **Unit of privacy.** Each count is the number of participants in an arm with at least one event of that type, as on clinicaltrials.gov. A participant is in one arm and, after clipping, counts toward at most *c* event types, so the table's L1 sensitivity is *c* (the "contribution bound" slider).
- **Mechanism.** Laplace noise with scale *c* / ε per release, drawn by inverse CDF. The demo uses a seeded generator so it is reproducible. "Draw new noise" switches to `crypto.getRandomValues`.
- **Composition.** The total ε is split across releases up front, and the parts add back to the total (sequential composition).
- **Post-processing.** Rounding, clamping at zero and suppressing small counts happen after noise, so they don't spend budget.
- **95% interval.** For Laplace(0, b), P(|X| ≤ b ln 20) = 0.95.
- **Suggested ε.** Stage two inverts that: to keep 95% of counts within ±e with sensitivity c, use ε = c ln 20 / e per release, then multiply by the number of releases for the total. "Open the DP lab with these settings" carries the result into the lab.

The answers are stored in the URL (`?a=...`), so a filled-in questionnaire can be shared as a link. Anything in the URL is validated before use.
