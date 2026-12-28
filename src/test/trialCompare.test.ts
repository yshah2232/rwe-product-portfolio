import { describe, it, expect } from 'vitest';
import { CONCISE_COMPARE_FIELDS, SCREEN_COMPARE_FIELDS, eligibilityExcerpts, toggleSelection, fieldValue, fieldDiffers, MAX_COMPARE, enrollmentGap } from '@/lib/trialCompare';
import registryEligibility from './eligibilityRegistry.fixtures.json';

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
  it('uses the same excerpt field and source on screen and in the concise PDF', () => {
    expect(SCREEN_COMPARE_FIELDS.map((f) => f.key)).toContain('keyExclusions');
    expect(CONCISE_COMPARE_FIELDS.find((f) => f.key === 'keyExclusions')).toEqual(SCREEN_COMPARE_FIELDS.find((f) => f.key === 'keyExclusions'));
    expect(CONCISE_COMPARE_FIELDS.find((f) => f.key === 'keyExclusions')?.source).toBe('eligibilityModule.eligibilityCriteria');
  });
  it.each(registryEligibility)('preserves every explicitly posted exclusion and exception for $nctId', ({ nctId, criteria }) => {
    const exclusions = criteria.split('Exclusion Criteria:')[1].trim();
    expect(fieldValue({ nctId, eligibility: { criteria } }, 'keyExclusions')).toContain(`Exclusion Criteria:\n\n${exclusions}`);
  });
  it('does not relabel ECOG and organ function inclusion requirements as exclusions', () => {
    const criteria = registryEligibility.find((r) => r.nctId === 'NCT02578680')!.criteria;
    const excerpts = eligibilityExcerpts(criteria)!;
    const inclusion = excerpts.split('Exclusion Criteria:')[0];
    expect(inclusion).toContain('Inclusion Criteria (functional requirements):');
    expect(inclusion).toContain('* Has a performance status of 0 or 1 on the Eastern Cooperative Oncology Group (ECOG) Performance Status.');
    expect(inclusion).toContain('* Has adequate organ function');
    expect(inclusion).not.toContain('* Has measurable disease.');
    expect(inclusion).not.toContain('epidermal growth factor receptor (EGFR)');
  });
  it('preserves renal thresholds and malignancy exceptions without interpreting them', () => {
    const criteria = registryEligibility.find((r) => r.nctId === 'NCT03811561')!.criteria;
    const excerpts = eligibilityExcerpts(criteria)!;
    expect(excerpts).toContain('eGFR less than 30 ml/min/1.73 m\\^2');
    expect(excerpts).toContain('Basal and squamous cell skin cancer and any carcinoma in-situ are allowed');
  });
  it('does not classify unlabelled wording or invent missing exclusions', () => {
    expect(eligibilityExcerpts()).toBeNull();
    expect(eligibilityExcerpts('')).toBeNull();
    const criteria = registryEligibility[0].criteria.split('Exclusion Criteria:')[1].trim();
    expect(eligibilityExcerpts(criteria)).toBeNull();
  });
  it('includes results status and registry dates in the concise report fields', () => {
    expect(CONCISE_COMPARE_FIELDS.map((field) => field.key)).toEqual(expect.arrayContaining([
      'resultsPosted', 'primaryCompletionDate', 'lastUpdatePostDate',
    ]));
    expect(CONCISE_COMPARE_FIELDS.map((field) => field.key)).not.toContain('eligibility');
    expect(CONCISE_COMPARE_FIELDS.map((field) => field.key)).not.toContain('locations');
  });
  it('keeps missing fields empty instead of filling them', () => {
    expect(fieldValue({ nctId: 'NCT00000001' }, 'plannedEnrollment')).toBeNull();
    expect(fieldValue({ nctId: 'NCT00000001' }, 'actualEnrollment')).toBeNull();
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
  it('never presents an actual enrollment count as the planned target', () => {
    // Registry values read December 27, 2026 from designModule.enrollmentInfo.
    const completed = { nctId: 'NCT03548935', enrollment: 1961, enrollmentType: 'ACTUAL' };
    const ongoing = { nctId: 'NCT03811561', enrollment: 1500, enrollmentType: 'ESTIMATED' };
    expect(fieldValue(completed, 'actualEnrollment')).toBe('1,961 (Actual)');
    expect(fieldValue(completed, 'plannedEnrollment')).toBeNull();
    expect(enrollmentGap(completed, 'plannedEnrollment')).toContain('record history');
    expect(fieldValue(ongoing, 'plannedEnrollment')).toBe('1,500 (Estimated)');
    expect(fieldValue(ongoing, 'actualEnrollment')).toBeNull();
    expect(enrollmentGap(ongoing, 'actualEnrollment')).toContain('estimated target only');
  });
  it('flags a difference when one trial is missing a value', () => {
    expect(fieldDiffers([{ nctId: 'a', enrollment: 100, enrollmentType: 'ACTUAL' }, { nctId: 'b' }], 'actualEnrollment')).toBe(true);
  });
  it('does not flag identical values', () => {
    expect(fieldDiffers([{ nctId: 'a', status: 'RECRUITING' }, { nctId: 'b', status: 'RECRUITING' }], 'status')).toBe(false);
  });
});
