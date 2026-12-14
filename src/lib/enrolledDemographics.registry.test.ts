import { describe, it, expect } from 'vitest';
import { parseEnrolledDemographics } from './enrolledDemographics';

// Public registry fixtures retrieved December 14, 2026. Only Total group
// race and ethnicity fields retained; no visitor or patient records.
// https://clinicaltrials.gov/study/NCT03548935?tab=results
const NCT03548935 = {"groups":[{"id":"BG002","title":"Total"}],"measures":[{"title":"Ethnicity (NIH/OMB)","paramType":"COUNT_OF_PARTICIPANTS","classes":[{"categories":[{"title":"Hispanic or Latino","measurements":[{"groupId":"BG002","value":"236"}]},{"title":"Not Hispanic or Latino","measurements":[{"groupId":"BG002","value":"1669"}]},{"title":"Unknown or Not Reported","measurements":[{"groupId":"BG002","value":"56"}]}]}]},{"title":"Race (NIH/OMB)","paramType":"COUNT_OF_PARTICIPANTS","classes":[{"categories":[{"title":"American Indian or Alaska Native","measurements":[{"groupId":"BG002","value":"27"}]},{"title":"Asian","measurements":[{"groupId":"BG002","value":"261"}]},{"title":"Native Hawaiian or Other Pacific Islander","measurements":[{"groupId":"BG002","value":"2"}]},{"title":"Black or African American","measurements":[{"groupId":"BG002","value":"111"}]},{"title":"White","measurements":[{"groupId":"BG002","value":"1472"}]},{"title":"More than one race","measurements":[{"groupId":"BG002","value":"33"}]},{"title":"Unknown or Not Reported","measurements":[{"groupId":"BG002","value":"55"}]}]}]}]};
// https://clinicaltrials.gov/study/NCT03914326?tab=results
const NCT03914326 = {"groups":[{"id":"BG002","title":"Total"}],"measures":[{"title":"Ethnicity (NIH/OMB)","paramType":"COUNT_OF_PARTICIPANTS","classes":[{"categories":[{"title":"Hispanic or Latino","measurements":[{"groupId":"BG002","value":"1380"}]},{"title":"Not Hispanic or Latino","measurements":[{"groupId":"BG002","value":"8178"}]},{"title":"Unknown or Not Reported","measurements":[{"groupId":"BG002","value":"92"}]}]}]},{"title":"Race (NIH/OMB)","paramType":"COUNT_OF_PARTICIPANTS","classes":[{"categories":[{"title":"American Indian or Alaska Native","measurements":[{"groupId":"BG002","value":"19"}]},{"title":"Asian","measurements":[{"groupId":"BG002","value":"2255"}]},{"title":"Native Hawaiian or Other Pacific Islander","measurements":[{"groupId":"BG002","value":"9"}]},{"title":"Black or African American","measurements":[{"groupId":"BG002","value":"252"}]},{"title":"White","measurements":[{"groupId":"BG002","value":"6648"}]},{"title":"More than one race","measurements":[{"groupId":"BG002","value":"377"}]},{"title":"Unknown or Not Reported","measurements":[{"groupId":"BG002","value":"90"}]}]}]}]};

describe('source reviewed enrolled demographics', () => {
  it('matches STEP 1 posted counts and denominator, including unknown categories', () => {
    const d = parseEnrolledDemographics(NCT03548935);
    expect(d.race?.total).toBe(1961);
    expect(d.ethnicity?.total).toBe(1961);
    expect(d.race?.categories.map(c => c.count)).toEqual([27, 261, 2, 111, 1472, 33, 55]);
    expect(d.ethnicity?.categories.map(c => c.count)).toEqual([236, 1669, 56]);
    expect(d.race?.categories.find(c => c.label === 'White')?.share).toBe(1472 / 1961);
  });
  it('uses the SOUL baseline denominator, not overall enrollment of 9651', () => {
    const d = parseEnrolledDemographics(NCT03914326);
    expect(d.race?.total).toBe(9650);
    expect(d.ethnicity?.total).toBe(9650);
    expect(d.race?.categories.map(c => c.count)).toEqual([19, 2255, 9, 252, 6648, 377, 90]);
    expect(d.ethnicity?.categories.map(c => c.count)).toEqual([1380, 8178, 92]);
    expect(d.ethnicity?.categories[0].share).toBe(1380 / 9650);
  });
  it('does not estimate missing baseline results, as in NCT03811561', () => {
    expect(parseEnrolledDemographics(undefined)).toEqual({ race: null, ethnicity: null });
  });
});
