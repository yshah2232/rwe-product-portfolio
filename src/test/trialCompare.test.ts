import { describe, it, expect } from 'vitest';
import { CONCISE_COMPARE_FIELDS, toggleSelection, fieldValue, fieldDiffers, MAX_COMPARE } from '@/lib/trialCompare';

describe('trial comparison selection', () => {
  it('allows at most four trials', () => {
    let s: string[] = [];
    for (const n of ['A', 'B', 'C', 'D', 'E']) s = toggleSelection(s, n);
    expect(s).toEqual(['A', 'B', 'C', 'D']);
    expect(MAX_COMPARE).toBe(4);
  });
  it('deselects a selected trial', () => {
    expect(toggleSelection(['A', 'B'], 'A')).toEqual(['B']);
  });
});

describe('trial comparison values', () => {
  it('includes results status and registry dates in the concise report fields', () => {
    expect(CONCISE_COMPARE_FIELDS.map((field) => field.key)).toEqual(expect.arrayContaining([
      'resultsPosted', 'primaryCompletionDate', 'lastUpdatePostDate',
    ]));
    expect(CONCISE_COMPARE_FIELDS.map((field) => field.key)).not.toContain('eligibility');
    expect(CONCISE_COMPARE_FIELDS.map((field) => field.key)).not.toContain('locations');
  });
  it('keeps missing fields empty instead of filling them', () => {
    expect(fieldValue({ nctId: 'NCT00000001' }, 'enrollment')).toBeNull();
    expect(fieldValue({ nctId: 'NCT00000001' }, 'age')).toBeNull();
    expect(fieldValue({ nctId: 'NCT00000001' }, 'arms')).toBeNull();
    expect(fieldValue({ nctId: 'NCT00000001' }, 'primaryEndpoint')).toBeNull();
    expect(fieldValue({ nctId: 'NCT00000001' }, 'resultsPosted')).toBeNull();
    expect(fieldValue({ nctId: 'NCT00000001' }, 'primaryCompletionDate')).toBeNull();
    expect(fieldValue({ nctId: 'NCT00000001' }, 'lastUpdatePostDate')).toBeNull();
  });
  it('reports the registry results flag and dates without inferring missing values', () => {
    const completed = {
      nctId: 'NCT03548935',
      resultsPosted: true,
      primaryCompletionDate: '2020-03-30',
      lastUpdatePostDate: '2021-11-19',
    };
    expect(fieldValue(completed, 'resultsPosted')).toBe('Yes');
    expect(fieldValue({ nctId: 'NCT03811561', resultsPosted: false }, 'resultsPosted')).toBe('No');
    expect(fieldValue(completed, 'primaryCompletionDate')).toBe('2020-03-30');
    expect(fieldValue(completed, 'lastUpdatePostDate')).toBe('2021-11-19');
  });
  it('shows STEP 1 study structure using the registered arm and primary outcome fields', () => {
    // Source reviewed December 15, 2026:
    // https://clinicaltrials.gov/study/NCT03548935
    const step1 = {
      nctId: 'NCT03548935',
      studyType: 'INTERVENTIONAL',
      designInfo: { allocation: 'RANDOMIZED', interventionModel: 'PARALLEL', primaryPurpose: 'TREATMENT', masking: 'QUADRUPLE' },
      armGroups: [
        { label: 'Semaglutide s.c. 2.4 mg once weekly', type: 'EXPERIMENTAL', interventionNames: ['Drug: Semaglutide'] },
        { label: 'Semaglutide placebo', type: 'PLACEBO_COMPARATOR', interventionNames: ['Drug: Placebo (semaglutide)'] },
      ],
      primaryOutcomes: [
        { measure: 'Change in Body Weight (%)', timeFrame: 'Baseline (week 0) to week 68' },
        { measure: 'Participants Who Achieve 5 or More Percent Body Weight Reduction (Yes/no)', timeFrame: 'After week 68' },
      ],
    };
    expect(fieldValue(step1, 'design')).toBe('Interventional · Randomized · Parallel · Masking: Quadruple · Treatment');
    expect(fieldValue(step1, 'arms')).toBe('Semaglutide s.c. 2.4 mg once weekly (Experimental)\nInterventions: Drug: Semaglutide\n\nSemaglutide placebo (Placebo comparator)\nInterventions: Drug: Placebo (semaglutide)');
    expect(fieldValue(step1, 'primaryEndpoint')).toBe('Change in Body Weight (%)\nTime frame: Baseline (week 0) to week 68\n\nParticipants Who Achieve 5 or More Percent Body Weight Reduction (Yes/no)\nTime frame: After week 68');
  });
  it('flags a difference when one trial is missing a value', () => {
    expect(fieldDiffers([{ nctId: 'a', enrollment: 100 }, { nctId: 'b' }], 'enrollment')).toBe(true);
  });
  it('does not flag identical values', () => {
    expect(fieldDiffers([{ nctId: 'a', status: 'RECRUITING' }, { nctId: 'b', status: 'RECRUITING' }], 'status')).toBe(false);
  });
});
