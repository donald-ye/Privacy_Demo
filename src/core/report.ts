// Plain-text summary of a completed questionnaire, for the "Download summary" button.

import type { PlanSection } from './implementation';
import { QUESTIONS, type Answers } from './questions';
import { TECHNOLOGIES } from './technologies';
import type { Recommendation } from './tree';

export function toMarkdown(a: Answers, rec: Recommendation, date = new Date(), plan: PlanSection[] = []): string {
  const tech = TECHNOLOGIES[rec.leaf];
  const lines: string[] = [];
  lines.push('# Privacy technology recommendation', '');
  lines.push(`Generated ${date.toISOString().slice(0, 10)} with the Privacy Decision Tool.`, '');
  lines.push('## Answers', '');
  for (const q of QUESTIONS) {
    const v = a[q.id];
    if (v === undefined) continue;
    const label = q.options.find((o) => o.value === v)?.label ?? v;
    lines.push(`- ${q.text} ${label}`);
  }
  lines.push('', `## Recommendation: ${tech.name}`, '', tech.summary, '');
  lines.push(`Main limitation: ${tech.limit}`, '');
  lines.push('### Combine with', '', ...rec.addOns.map((x) => `- ${x}`), '');
  if (rec.notes.length) {
    lines.push('### Notes', '');
    for (const n of rec.notes) lines.push(`- **${n.title}** (${n.level}). ${n.text}`);
    lines.push('');
  }
  lines.push('### Implementation', '', ...tech.steps.map((s, i) => `${i + 1}. ${s}`), '');
  for (const section of plan) {
    const done = section.decisions.filter((d) => !d.pending);
    if (!done.length) continue;
    lines.push(`### ${section.title}`, '');
    for (const d of done) lines.push(`- **${d.topic}:** ${d.choice}. ${d.why}`);
    lines.push('');
  }
  return lines.join('\n');
}
