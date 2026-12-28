// Trial comparison helpers. Pure functions, unit tested.
// Every value comes straight from the ClinicalTrials.gov v2 record returned by
// ctg-trial-detail. Missing values stay missing (null) and are never filled in.
// No ranking, scoring or "winner" logic belongs here by design.

export const MIN_COMPARE = 2;
export const MAX_COMPARE = 4;

export interface CompareTrial {
  nctId: string;
  briefTitle?: string;
  conditions?: string[];
  status?: string;
  phase?: string[];
  studyType?: string;
  designInfo?: {
    allocation?: string;
    interventionModel?: string;
    observationalModel?: string;
    primaryPurpose?: string;
    masking?: string;
    timePerspective?: string;
  };
  armGroups?: { label?: string; type?: string; description?: string; interventionNames?: string[] }[];
  primaryOutcomes?: { measure?: string; description?: string; timeFrame?: string }[];
  interventions?: { type?: string; name?: string }[];
  eligibility?: { criteria?: string; sex?: string; minAge?: string; maxAge?: string; healthyVolunteers?: boolean };
  enrollment?: number | null;
  enrollmentType?: string;
  resultsPosted?: boolean | null;
  startDate?: string;
  primaryCompletionDate?: string;
  completionDate?: string;
  lastUpdatePostDate?: string;
  leadSponsor?: { name?: string; class?: string };
  locations?: { facility?: string; city?: string; state?: string; country?: string }[];
  countries?: string[];
  ctgUrl?: string;
}

export type FieldKey =
  | 'phase' | 'status' | 'resultsPosted' | 'sponsor' | 'intervention' | 'arms' | 'primaryEndpoint' | 'plannedEnrollment' | 'actualEnrollment' | 'eligibility'
  | 'age' | 'sex' | 'design' | 'startDate' | 'primaryCompletionDate' | 'completionDate' | 'lastUpdatePostDate' | 'locations' | 'keyExclusions';

export interface FieldDef {
  key: FieldKey;
  label: string;
  source: string;
}

export const COMPARE_FIELDS: FieldDef[] = [
  { key: 'phase', label: 'Phase', source: 'designModule.phases' },
  { key: 'status', label: 'Recruitment status', source: 'statusModule.overallStatus' },
  { key: 'resultsPosted', label: 'Results posted', source: 'hasResults' },
  { key: 'sponsor', label: 'Lead sponsor', source: 'sponsorCollaboratorsModule.leadSponsor' },
  { key: 'intervention', label: 'Intervention', source: 'armsInterventionsModule.interventions' },
  { key: 'arms', label: 'Study arms', source: 'armsInterventionsModule.armGroups' },
  { key: 'plannedEnrollment', label: 'Planned enrollment target', source: 'designModule.enrollmentInfo (type ESTIMATED)' },
  { key: 'actualEnrollment', label: 'Actual enrollment', source: 'designModule.enrollmentInfo (type ACTUAL)' },
  { key: 'age', label: 'Age range', source: 'eligibilityModule.minimumAge / maximumAge' },
  { key: 'sex', label: 'Sex', source: 'eligibilityModule.sex' },
  { key: 'design', label: 'Study design', source: 'designModule.studyType / designInfo' },
  { key: 'primaryEndpoint', label: 'Primary outcome (endpoint)', source: 'outcomesModule.primaryOutcomes.measure / timeFrame' },
  { key: 'startDate', label: 'Start date', source: 'statusModule.startDateStruct.date' },
  { key: 'primaryCompletionDate', label: 'Primary completion date', source: 'statusModule.primaryCompletionDateStruct.date' },
  { key: 'completionDate', label: 'Completion date', source: 'statusModule.completionDateStruct.date' },
  { key: 'lastUpdatePostDate', label: 'Last update posted', source: 'statusModule.lastUpdatePostDateStruct.date' },
  { key: 'locations', label: 'Locations', source: 'contactsLocationsModule.locations' },
  { key: 'keyExclusions', label: 'Key exclusions and functional requirements', source: 'eligibilityModule.eligibilityCriteria' },
  { key: 'eligibility', label: 'Eligibility criteria', source: 'eligibilityModule.eligibilityCriteria' },
];

/** The report table and briefing insights must always use the same field list. */
export const CONCISE_COMPARE_FIELDS = COMPARE_FIELDS.filter((f) => f.key !== 'eligibility' && f.key !== 'locations');

/** Report source list: the concise fields plus locations, which the site pages use. */
export const TRACEABILITY_FIELDS = COMPARE_FIELDS.filter((f) => f.key !== 'eligibility');

/** Screen and report share the same registry excerpt definition. */
export const SCREEN_COMPARE_FIELDS = COMPARE_FIELDS;

/** Keep the full explicitly labelled exclusion section, including exceptions.
 * Functional requirements can be inclusion criteria, so retain that label.
 * No clinical rule inference or unlabeled text classification is performed. */
export function eligibilityExcerpts(criteria?: string): string | null {
  if (!criteria?.trim()) return null;
  const heading = /^[ \t]*(?:#{1,6}[ \t]+)?(?:\*\*)?(Inclusion|Exclusion) Criteria(?:\*\*)?[ \t]*:[ \t]*(?:\*\*)?[ \t]*$/gim;
  const matches = [...criteria.matchAll(heading)];
  const excerpts: string[] = [];
  matches.forEach((match, index) => {
    const body = criteria.slice(match.index! + match[0].length, matches[index + 1]?.index ?? criteria.length).trim();
    if (!body) return;
    if (match[1].toLowerCase() === 'exclusion') {
      excerpts.push(`Exclusion Criteria:\n\n${body}`);
    } else {
      const items = body.split(/\n(?=[ \t]*(?:\* |[-•] |\d+[.)] ))/);
      // EGFR (tumor receptor) is not eGFR (renal filtration).
      const functional = items.filter((item) => /\b(?:ECOG|Eastern Cooperative Oncology Group|performance status|organ function|renal|kidney|hepatic|liver|creatinine|bilirubin|neutrophil|platelet|haemoglobin|hemoglobin|glomerular filtration)\b/i.test(item) || /\beGFR\b/.test(item));
      if (functional.length) excerpts.push(`Inclusion Criteria (functional requirements):\n\n${functional.join('\n')}`);
    }
  });
  return excerpts.length ? excerpts.join('\n\n') : null;
}

const tidy = (v?: string | null) => (v ?? '').replace(/_/g, ' ').trim();
const title = (v?: string | null) => {
  const t = tidy(v).toLowerCase();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
};

/** Display value for a field, or null when the registry record has nothing. */
export function fieldValue(t: CompareTrial, key: FieldKey): string | null {
  switch (key) {
    case 'phase': {
      const p = (t.phase ?? []).filter((x) => x && x !== 'NA').map((x) => x.replace(/^PHASE/, 'Phase ').replace('EARLY_Phase ', 'Early Phase '));
      if (p.length) return p.join(' / ');
      return (t.phase ?? []).includes('NA') ? 'Not applicable' : null;
    }
    case 'status': return title(t.status) || null;
    case 'resultsPosted': return typeof t.resultsPosted === 'boolean' ? (t.resultsPosted ? 'Yes' : 'No') : null;
    case 'sponsor': {
      const n = t.leadSponsor?.name?.trim();
      if (!n) return null;
      return t.leadSponsor?.class ? `${n} (${title(t.leadSponsor.class)})` : n;
    }
    case 'intervention': {
      const list = (t.interventions ?? []).filter((i) => i.name).map((i) => (i.type ? `${i.name} (${title(i.type)})` : i.name!));
      return list.length ? list.join('; ') : null;
    }
    case 'arms': {
      const groups = (t.armGroups ?? []).map((group) => {
        const label = group.label?.trim();
        const type = title(group.type);
        const heading = label && type ? `${label} (${type})` : label || type;
        const interventions = (group.interventionNames ?? []).map((name) => name.trim()).filter(Boolean);
        return [heading, interventions.length ? `Interventions: ${interventions.join('; ')}` : ''].filter(Boolean).join('\n');
      }).filter(Boolean);
      return groups.length ? groups.join('\n\n') : null;
    }
    case 'plannedEnrollment':
    case 'actualEnrollment': {
      if (t.enrollment == null) return null;
      const count = t.enrollment.toLocaleString('en-US');
      if (t.enrollmentType === (key === 'plannedEnrollment' ? 'ESTIMATED' : 'ACTUAL')) return `${count} (${title(t.enrollmentType)})`;
      if (t.enrollmentType === 'ESTIMATED' || t.enrollmentType === 'ACTUAL') return null;
      return `Not specified. The record lists ${count} without saying planned or actual.`;
    }
    case 'age': {
      const min = t.eligibility?.minAge?.trim();
      const max = t.eligibility?.maxAge?.trim();
      if (!min && !max) return null;
      return `${min || 'No minimum'} to ${max || 'no maximum'}`;
    }
    case 'sex': return title(t.eligibility?.sex) || null;
    case 'design': {
      const d = t.designInfo ?? {};
      const parts = [title(t.studyType), title(d.allocation), title(d.interventionModel || d.observationalModel), d.masking ? `Masking: ${title(d.masking)}` : '', title(d.primaryPurpose), title(d.timePerspective)].filter(Boolean);
      return parts.length ? parts.join(' · ') : null;
    }
    case 'primaryEndpoint': {
      const outcomes = (t.primaryOutcomes ?? []).map((outcome) => [
        outcome.measure?.trim(),
        outcome.timeFrame?.trim() ? `Time frame: ${outcome.timeFrame.trim()}` : '',
      ].filter(Boolean).join('\n')).filter(Boolean);
      return outcomes.length ? outcomes.join('\n\n') : null;
    }
    case 'startDate': return t.startDate?.trim() || null;
    case 'primaryCompletionDate': return t.primaryCompletionDate?.trim() || null;
    case 'completionDate': return t.completionDate?.trim() || null;
    case 'lastUpdatePostDate': return t.lastUpdatePostDate?.trim() || null;
    case 'locations': {
      const n = (t.locations ?? []).length;
      if (!n) return null;
      const countries = t.countries?.length ? t.countries : Array.from(new Set((t.locations ?? []).map((l) => l.country).filter(Boolean) as string[]));
      return `${n} site${n === 1 ? '' : 's'}${countries.length ? ` · ${countries.join(', ')}` : ''}`;
    }
    case 'keyExclusions': return eligibilityExcerpts(t.eligibility?.criteria);
    case 'eligibility': return t.eligibility?.criteria?.trim() || null;
  }
}

export const recordHistoryUrl = (nctId: string) => `https://clinicaltrials.gov/study/${nctId}?tab=history`;

/** Why one enrollment row is empty. The current record holds a single count,
 *  so an actual count is never presented as the original target. */
export function enrollmentGap(t: CompareTrial, key: FieldKey): string | null {
  if (t.enrollment == null) return null;
  if (key === 'plannedEnrollment' && t.enrollmentType === 'ACTUAL') return 'Not in the current record, which reports actual enrollment. An earlier target may appear in the record history.';
  if (key === 'actualEnrollment' && t.enrollmentType === 'ESTIMATED') return 'Not reported. The current record gives an estimated target only.';
  return null;
}

/** True when at least two trials report a value and those values differ, or
 *  when some trials report a value and others do not. */
export function fieldDiffers(trials: CompareTrial[], key: FieldKey): boolean {
  const vals = trials.map((t) => fieldValue(t, key)?.toLowerCase().replace(/\s+/g, ' ') ?? null);
  return new Set(vals).size > 1;
}

export function toggleSelection(selected: string[], nct: string): string[] {
  if (selected.includes(nct)) return selected.filter((x) => x !== nct);
  if (selected.length >= MAX_COMPARE) return selected;
  return [...selected, nct];
}
