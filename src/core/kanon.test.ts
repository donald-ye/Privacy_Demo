import { describe, expect, it } from 'vitest';
import { PARTICIPANTS } from './data/registry';
import { assess, generalize, groupBy, validateParticipant, type Generalization, type Participant } from './kanon';

const p = (over: Partial<Participant> = {}): Participant => ({ id: 'x', age: 34, zip: '10027', sex: 'F', event: 'Nausea', ...over });

describe('generalize', () => {
  it('applies each level', () => {
    expect(generalize(p(), { age: 'exact', zip: 'full', sex: 'shown' })).toEqual({ age: '34', zip: '10027', sex: 'F' });
    expect(generalize(p(), { age: 'band5', zip: 'prefix3', sex: 'hidden' })).toEqual({ age: '30–34', zip: '100**', sex: '*' });
    expect(generalize(p({ age: 35 }), { age: 'band10', zip: 'hidden', sex: 'shown' }).age).toBe('30–39');
    expect(generalize(p(), { age: 'hidden', zip: 'full', sex: 'shown' }).age).toBe('*');
  });
});

describe('validation', () => {
  it('rejects bad records', () => {
    expect(() => validateParticipant(p({ age: -1 }))).toThrow();
    expect(() => validateParticipant(p({ age: 3.5 }))).toThrow();
    expect(() => validateParticipant(p({ zip: '1002' }))).toThrow();
    expect(() => validateParticipant(p({ zip: '1002a' }))).toThrow();
    expect(() => validateParticipant(p({ event: '' }))).toThrow();
  });

  it('accepts the bundled data', () => {
    PARTICIPANTS.forEach(validateParticipant);
    expect(new Set(PARTICIPANTS.map((x) => x.id)).size).toBe(PARTICIPANTS.length);
  });
});

describe('assess', () => {
  const g: Generalization = { age: 'band10', zip: 'prefix3', sex: 'shown' };

  it('groups partition the data', () => {
    const groups = groupBy(PARTICIPANTS, g);
    expect(groups.reduce((s, x) => s + x.members.length, 0)).toBe(PARTICIPANTS.length);
  });

  it('finds the outliers and the homogeneous group in the default setting', () => {
    const a = assess(PARTICIPANTS, g, 3, { suppressSmallGroups: false });
    expect(a.k).toBe(1);
    expect(a.belowK.flatMap((x) => x.members.map((m) => m.id)).sort()).toEqual(['P13', 'P14']);
    expect(a.homogeneous).toHaveLength(1);
    expect(a.homogeneous[0]!.members.every((m) => m.event === 'Nausea')).toBe(true);
  });

  it('suppression removes small groups and reaches k', () => {
    const a = assess(PARTICIPANTS, g, 3, { suppressSmallGroups: true });
    expect(a.k).toBeGreaterThanOrEqual(3);
    expect(a.suppressed).toBe(2);
    expect(a.belowK).toHaveLength(0);
  });

  it('hiding everything puts everyone in one group', () => {
    const a = assess(PARTICIPANTS, { age: 'hidden', zip: 'hidden', sex: 'hidden' }, 3, { suppressSmallGroups: false });
    expect(a.groups).toHaveLength(1);
    expect(a.k).toBe(PARTICIPANTS.length);
  });

  it('handles empty input and rejects bad k', () => {
    expect(assess([], g, 2, { suppressSmallGroups: false }).k).toBe(0);
    expect(() => assess(PARTICIPANTS, g, 0, { suppressSmallGroups: false })).toThrow();
    expect(() => assess(PARTICIPANTS, g, 2.5, { suppressSmallGroups: false })).toThrow();
  });
});
