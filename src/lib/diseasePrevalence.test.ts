import { describe, expect, it } from 'vitest';
import { prevalenceForConditions } from './diseasePrevalence';

describe('source reviewed disease prevalence context', () => {
  it('preserves CDC Appendix Table 1 total diabetes rates and scope', () => {
    const [b] = prevalenceForConditions(['Diabetes Mellitus, Type 2']);
    expect(b.rates.map((r) => r.percent)).toEqual([11.2, 16.8, 16.4, 17.6]);
    expect(b.measure).toContain('diagnosed and undiagnosed');
    expect(b.limitation).toContain('not a type 2 specific estimate');
    expect(b.period).toBe('2017 to March 2020');
  });
  it('preserves CDC obesity figures and adult denominator', () => {
    const [b] = prevalenceForConditions(['Obesity']);
    expect(b.rates.map((r) => r.percent)).toEqual([41.4, 49.9, 16.1, 45.6]);
    expect(b.population).toBe('US adults aged 20 years or older');
    expect(b.sourceYear).toBe(2024);
    expect(b.sourceUrl).toBe('https://www.cdc.gov/obesity/adult-obesity-facts/');
    expect(prevalenceForConditions(['Overweight or Obesity'])[0]).toEqual(b);
  });
  it('does not invent matches for unsupported diseases or subtypes', () => {
    for (const c of ['Breast Cancer', 'Gestational Diabetes', 'Type 1 Diabetes', 'Prediabetes', 'Severe Obesity', 'Overweight']) {
      expect(prevalenceForConditions([c])).toEqual([]);
    }
    expect(prevalenceForConditions()).toEqual([]);
  });
  it('keeps multiple explicitly listed conditions separate without duplication', () => {
    expect(prevalenceForConditions(['Obesity', ' obesity ', 'Type 2 Diabetes']).map((b) => b.condition)).toEqual(['Diabetes', 'Obesity']);
  });
});