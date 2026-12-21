import { describe, it, expect } from 'vitest';
import { reportInsights, populationPercent } from '@/lib/reportContext';
import registryEligibility from './eligibilityRegistry.fixtures.json';

describe('report observations', () => {
  it('includes excerpt differences in report takeaways without counting full eligibility separately', () => {
    const trials = registryEligibility.filter((r) => ['NCT02578680', 'NCT03811561'].includes(r.nctId)).map((r) => ({ nctId: r.nctId, eligibility: { criteria: r.criteria } }));
    const result = reportInsights(trials);
    expect(result.differenceCount).toBe(1);
    expect(result.items[1].text).toContain('Key exclusions and functional requirements');
    expect(result.items[1].source).toBe('eligibilityModule.eligibilityCriteria');
  });
  it('counts only differences in concise fields without inventing missing enrollment', () => {
    const result = reportInsights([{ nctId: 'NCT00000001', status: 'RECRUITING' }, { nctId: 'NCT00000002', status: 'COMPLETED' }]);
    expect(result.trialCount).toBe(2);
    expect(result.differenceCount).toBe(1);
    expect(result.stateCount).toBe(0);
  });
  it('counts a results status difference in the same concise fields used by the report table', () => {
    const result = reportInsights([
      { nctId: 'NCT03548935', resultsPosted: true },
      { nctId: 'NCT03811561', resultsPosted: false },
    ]);
    expect(result.differenceCount).toBe(1);
    expect(result.items[1].text).toContain('Results posted');
  });
  it('calculates Census percentages from the statewide denominator only', () => {
    expect(populationPercent(250, 1000)).toBe('25.0%');
    expect(populationPercent(undefined, 1000)).toBe('Not reported');
    expect(populationPercent(250, 0)).toBe('Not reported');
  });
});