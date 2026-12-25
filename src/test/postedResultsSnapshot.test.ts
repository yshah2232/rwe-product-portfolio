import { describe, it, expect } from 'vitest';
import { postedResultsReady, postedResultsMessage, parseEnrolledDemographics } from '@/lib/enrolledDemographics';
import { buildComparisonReport } from '@/lib/comparisonReport';

const ids = ['NCT03548935', 'NCT03914326'];
describe('shared posted results report snapshot', () => {
  it('waits for every selected trial, not just the first available result', () => {
    expect(postedResultsReady(ids, {})).toBe(false);
    expect(postedResultsReady(ids, { [ids[0]]: { status: 'ok', data: parseEnrolledDemographics(undefined) }, [ids[1]]: { status: 'loading' } })).toBe(false);
  });
  it('permits settled failures and missing results with explicit messages', () => {
    const snapshot = { [ids[0]]: { status: 'error' as const }, [ids[1]]: { status: 'ok' as const, data: parseEnrolledDemographics(undefined) } };
    expect(postedResultsReady(ids, snapshot)).toBe(true);
    expect(postedResultsMessage(snapshot[ids[0]])).toContain('could not be loaded');
    expect(postedResultsMessage(snapshot[ids[1]])).toContain('No race or ethnicity results posted');
  });
  it('does not describe present unsupported tables as unposted', () => {
    const data = parseEnrolledDemographics({ groups: [{ id: 'arm1', title: 'Treatment' }, { id: 'arm2', title: 'Placebo' }] });
    expect(postedResultsMessage({ status: 'ok', data })).toContain('Posted baseline results are present');
    expect(data.race).toBeNull();
    expect(data.ethnicity).toBeNull();
  });
  it('rejects report generation without a completed posted results snapshot', async () => {
    await expect(buildComparisonReport(ids.map((nctId) => ({ nctId })))).rejects.toThrow('still loading');
  });
});
