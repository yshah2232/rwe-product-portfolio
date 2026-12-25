// Enrolled participant race and ethnicity, read only from the posted results
// (resultsSection.baselineCharacteristicsModule) of a ClinicalTrials.gov record.
// Counts are used exactly as reported. Nothing is estimated when results are absent.

export interface DemoCategory { label: string; count: number; share: number }
export interface DemoMeasure { title: string; total: number; categories: DemoCategory[] }
export interface EnrolledDemographics { race: DemoMeasure | null; ethnicity: DemoMeasure | null; unavailableReason?: string }

interface RawMeasure {
  title?: string;
  paramType?: string;
  classes?: { categories?: { title?: string; measurements?: { groupId?: string; value?: string }[] }[] }[];
}
interface RawModule { groups?: { id?: string; title?: string }[]; measures?: RawMeasure[] }

function totalGroupId(groups: RawModule['groups']): string | null {
  if (!groups?.length) return null;
  const total = groups.find((g) => (g.title ?? '').trim().toLowerCase() === 'total');
  return (total ?? (groups.length === 1 ? groups[0] : null))?.id ?? null;
}

function readMeasure(m: RawMeasure | undefined, groupId: string): DemoMeasure | null {
  if (!m || m.paramType !== 'COUNT_OF_PARTICIPANTS') return null;
  const rows: { label: string; count: number }[] = [];
  for (const cl of m.classes ?? []) for (const c of cl.categories ?? []) {
    const raw = c.measurements?.find((x) => x.groupId === groupId)?.value;
    const n = raw == null ? NaN : Number(raw);
    if (!c.title || !Number.isFinite(n) || n < 0) continue;
    rows.push({ label: c.title.trim(), count: n });
  }
  const total = rows.reduce((s, r) => s + r.count, 0);
  if (!rows.length || total === 0) return null;
  return { title: m.title ?? '', total, categories: rows.map((r) => ({ ...r, share: r.count / total })) };
}

export function parseEnrolledDemographics(mod: RawModule | null | undefined): EnrolledDemographics {
  const empty = { race: null, ethnicity: null };
  const gid = totalGroupId(mod?.groups);
  if (!mod) return empty;
  if (!gid) return { ...empty, unavailableReason: 'Posted baseline results are present, but no Total or sole group can be used. Review the record directly.' };
  const find = (re: RegExp) => mod.measures?.find((m) => re.test(m.title ?? ''));
  const result = {
    race: readMeasure(find(/^race\b/i), gid),
    ethnicity: readMeasure(find(/^ethnicity\b/i), gid),
  };
  return result.race || result.ethnicity ? result : { ...result, unavailableReason: 'Posted baseline results are present, but usable race or ethnicity counts could not be identified. Review the record directly.' };
}

export async function fetchEnrolledDemographics(nctId: string, signal?: AbortSignal): Promise<EnrolledDemographics> {
  if (!/^NCT\d{8}$/.test(nctId)) throw new Error('Invalid NCT ID');
  const r = await fetch(`https://clinicaltrials.gov/api/v2/studies/${nctId}?fields=resultsSection.baselineCharacteristicsModule`, { signal });
  if (!r.ok) throw new Error(`Registry responded ${r.status}`);
  const body = await r.json();
  return parseEnrolledDemographics(body?.resultsSection?.baselineCharacteristicsModule);
}

export type PostedResultsState = { status: 'loading' } | { status: 'error' } | { status: 'ok'; data: EnrolledDemographics };
export type PostedResultsSnapshot = Record<string, PostedResultsState>;
export const POSTED_RESULTS_SOURCE = 'ClinicalTrials.gov API v2, resultsSection.baselineCharacteristicsModule. Total or sole group. Shares use the reported category counts as the denominator.';
export function postedResultsMessage(state?: PostedResultsState): string | null {
  if (!state || state.status === 'loading') return 'Loading posted results';
  if (state.status === 'error') return 'Posted results could not be loaded. Check the record directly.';
  if (!state.data.race && !state.data.ethnicity) return state.data.unavailableReason ?? 'No race or ethnicity results posted for this trial.';
  return null;
}
export function postedResultsReady(ids: readonly string[], snapshot: PostedResultsSnapshot): boolean {
  return ids.every((id) => !!snapshot[id] && snapshot[id].status !== 'loading');
}
