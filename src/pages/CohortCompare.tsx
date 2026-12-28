// /cohorts/:id/compare?ncts=NCT1,NCT2 — side by side comparison of 2 to 4
// trials from a saved cohort. Values come live from each NCT record on
// ClinicalTrials.gov. This is an interpretation aid: no ranking, no winner.

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueries } from '@tanstack/react-query';
import { fetchEnrolledDemographics, postedResultsReady, type PostedResultsSnapshot } from '@/lib/enrolledDemographics';
import { ArrowLeft, ExternalLink, Loader2, Info, Download } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useTrialComparison } from '@/contexts/TrialComparisonContext';
import { buildComparisonReport, downloadReport } from '@/lib/comparisonReport';
import { TrialGeographyPanel } from '@/components/compare/TrialGeographyPanel';
import { EnrolledDemographicsPanel } from '@/components/compare/EnrolledDemographicsPanel';
import { ReportFeedback } from '@/components/compare/ReportFeedback';
import { ComparisonAssistant, ComparisonSummary } from '@/components/compare/ComparisonAssistant';
import type { ReportPopulation } from '@/lib/reportContext';
import { usePlainMode } from '@/contexts/PlainModeContext';
import { useSeo } from '@/hooks/useSeo';
import {
  SCREEN_COMPARE_FIELDS, CompareTrial, MAX_COMPARE, MIN_COMPARE, enrollmentGap, fieldDiffers, fieldValue, recordHistoryUrl,
} from '@/lib/trialCompare';

const DETAIL_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ctg-trial-detail`;

type Slot = { nct: string; data?: CompareTrial; error?: string };

const CohortCompare = () => {
  const { selected: ncts } = useTrialComparison();
  const { termsAccepted } = usePlainMode();
  const [population, setPopulation] = useState<ReportPopulation | null>(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(true);
  const [onlyDiff, setOnlyDiff] = useState(false);
  const [report, setReport] = useState<Uint8Array | null>(null);
  const [reportError, setReportError] = useState(false);

  useSeo({ title: 'Compare trials | Clinical Trial Diversity Studio', description: 'Side by side comparison of live ClinicalTrials.gov records.', canonical: '/compare-trials', noindex: true });

  useEffect(() => {
    if (!termsAccepted) return;
    let cancelled = false;
    setLoading(true);
    setPopulation(null);
    Promise.all(
      ncts.map(async (nct): Promise<Slot> => {
        try {
          const r = await fetch(`${DETAIL_URL}?nctId=${nct}`, { headers: { Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}` } });
          const b = await r.json();
          return r.ok ? { nct, data: b } : { nct, error: b.error ?? 'Could not load record' };
        } catch {
          return { nct, error: 'Network error' };
        }
      }),
    ).then((s) => { if (!cancelled) { setSlots(s); setLoading(false); } });
    return () => { cancelled = true; };
  }, [ncts, termsAccepted]);

  const loaded = useMemo(() => slots.flatMap((slot) => slot.data ? [slot.data] : []), [slots]);
  const results = useQueries({ queries: loaded.map((t) => ({
    queryKey: ['posted-enrollment', t.nctId],
    queryFn: ({ signal }: { signal: AbortSignal }) => fetchEnrolledDemographics(t.nctId, signal),
    enabled: termsAccepted && !loading,
    retry: false,
    staleTime: Infinity,
    gcTime: 0,
  })) });
  const resultsVersion = results.map((r) => `${r.status}:${r.dataUpdatedAt}:${r.errorUpdatedAt}`).join(',');
  const demographics: PostedResultsSnapshot = useMemo(() => Object.fromEntries(loaded.map((t, i) => [t.nctId,
    results[i].isError ? { status: 'error' } : results[i].data ? { status: 'ok', data: results[i].data } : { status: 'loading' },
  ])), [loaded, resultsVersion]);
  const allRecordsLoaded = !loading && loaded.length === ncts.length && ncts.every((id) => loaded.some((t) => t.nctId === id));
  const demographicsReady = postedResultsReady(ncts, demographics);
  useEffect(() => {
    let cancelled = false;
    setReport(null);
    setReportError(false);
    if (termsAccepted && allRecordsLoaded && demographicsReady && loaded.length >= MIN_COMPARE && population && !population.loading) {
      buildComparisonReport(loaded, population, demographics).then((bytes) => { if (!cancelled) setReport(bytes); })
        .catch(() => { if (!cancelled) setReportError(true); });
    }
    return () => { cancelled = true; };
  }, [allRecordsLoaded, demographicsReady, demographics, loaded, population, termsAccepted]);
  const back = '/search-registry';

  if (ncts.length < MIN_COMPARE) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <p className="text-sm text-muted-foreground mb-4">Select between {MIN_COMPARE} and {MAX_COMPARE} trials in Search Registry.</p>
        <Button asChild><Link to={back}>Search Registry</Link></Button>
      </div>
    );
  }

  return (
    <div className="bg-background min-h-screen">
      <section className="px-4 md:px-6 lg:px-16 pt-10 pb-6 border-b border-border/50">
        <div className="max-w-6xl mx-auto">
          <Link to={back} className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground mb-4">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Search Registry
          </Link>
          <h1 className="font-display text-3xl font-medium text-foreground">Compare trials</h1>
          <p className="mt-2 text-[13px] text-muted-foreground max-w-3xl flex gap-2">
            <Info className="h-4 w-4 shrink-0 mt-0.5 text-primary" />
            Values are shown exactly as reported on each ClinicalTrials.gov record. Highlighted rows show where the records differ. This comparison does not rank trials or say one is better, and it is not medical advice.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-[13px] text-foreground cursor-pointer">
              <input type="checkbox" checked={onlyDiff} onChange={(e) => setOnlyDiff(e.target.checked)} className="accent-primary h-4 w-4" />
              Show only rows that differ
            </label>
            <Button
              variant="outline"
              disabled={!report || !allRecordsLoaded || !demographicsReady}
              onClick={() => { if (report && termsAccepted && allRecordsLoaded && demographicsReady) { downloadReport(report); setFeedbackOpen(true); } }}
              className="gap-1.5"
            >
              <Download className="h-3.5 w-3.5" /> Download report (PDF)
            </Button>
            {!loading && !allRecordsLoaded && <span className="text-sm text-destructive">Report unavailable until every selected record loads. Reload to try again.</span>}
            {!loading && allRecordsLoaded && !demographicsReady && <span role="status" className="text-sm text-muted-foreground">Waiting for posted results before preparing the report.</span>}
            {reportError && <span role="alert" className="text-sm text-destructive">Report could not be prepared. Reload the records and try again.</span>}
          </div>
        </div>
      </section>

      <section className="px-4 md:px-6 lg:px-16 py-8">
        <div className="max-w-6xl mx-auto">
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading records from ClinicalTrials.gov</div>
          ) : (
            <>
              {slots.some((s) => s.error) && (
                <p className="mb-4 text-[12px] text-destructive">
                  Could not load: {slots.filter((s) => s.error).map((s) => `${s.nct} (${s.error})`).join(', ')}
                </p>
              )}
              <div className="overflow-x-auto rounded-md border border-border" data-testid="compare-scroll">
                <table className="w-full text-[13px] border-collapse" style={{ minWidth: `${160 + loaded.length * 220}px` }}>
                  <thead>
                    <tr className="bg-muted/40">
                      <th className="sticky left-0 z-10 bg-muted text-left p-3 w-40 align-bottom text-[11px] uppercase tracking-wider text-muted-foreground">Field</th>
                      {loaded.map((t) => (
                        <th key={t.nctId} className="text-left p-3 align-top font-normal min-w-[220px]">
                          <a href={t.ctgUrl ?? `https://clinicaltrials.gov/study/${t.nctId}`} target="_blank" rel="noopener noreferrer"
                             className="font-mono text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1">
                            {t.nctId} <ExternalLink className="h-3 w-3" />
                          </a>
                          <p className="mt-1 text-foreground font-medium leading-snug line-clamp-3">{t.briefTitle || '—'}</p>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {SCREEN_COMPARE_FIELDS.map((f) => {
                      const diff = fieldDiffers(loaded, f.key);
                      if (onlyDiff && !diff) return null;
                      return (
                        <tr key={f.key} className={`border-t border-border ${diff ? 'bg-primary/5' : ''}`}>
                          <th scope="row" className={`sticky left-0 z-10 text-left p-3 align-top font-semibold text-foreground ${diff ? 'bg-accent border-l-4 border-l-primary' : 'bg-card'}`}>
                            {f.label}
                            {f.key === 'keyExclusions' && <p className="mt-2 text-[11px] font-normal text-muted-foreground">Exact registry excerpts, not a clinical summary. Includes the labelled exclusion section and identified functional inclusion requirements. Review full eligibility below.</p>}
                            {diff && <Badge variant="outline" className="ml-1 mt-1 text-[10px] h-5 py-0 border-primary text-primary">Differs</Badge>}
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <button type="button" aria-label={`Source field for ${f.label}`} className="ml-1 inline-flex align-middle text-muted-foreground hover:text-primary">
                                  <Info className="h-3 w-3" />
                                </button>
                              </TooltipTrigger>
                              <TooltipContent side="right" className="max-w-[260px]">
                                <p className="text-[11px]">ClinicalTrials.gov source field:</p>
                                <p className="text-[11px] font-mono break-all">{f.source}</p>
                              </TooltipContent>
                            </Tooltip>
                          </th>
                          {loaded.map((t) => {
                            const v = fieldValue(t, f.key);
                            return (
                              <td key={t.nctId} className="p-3 align-top text-foreground">
                                {v == null ? (
                                  <span className="italic text-muted-foreground">{f.key === 'keyExclusions' ? (t.eligibility?.criteria?.trim() ? 'Relevant labelled excerpts could not be identified. Review full eligibility criteria below.' : 'Eligibility criteria not reported on record.') : enrollmentGap(t, f.key) ?? 'Not reported on record'}</span>
                                ) : f.key === 'eligibility' ? (
                                  <details>
                                    <summary className="cursor-pointer text-primary text-[12px]">View criteria ({v.length.toLocaleString()} characters)</summary>
                                    <p className="mt-2 whitespace-pre-line text-[12px] max-h-80 overflow-y-auto">{v}</p>
                                  </details>
                                ) : (
                                  <span className={`break-words ${f.key === 'arms' || f.key === 'primaryEndpoint' || f.key === 'keyExclusions' ? 'whitespace-pre-line' : ''}`}>{v}</span>
                                )}
                                {f.key === 'plannedEnrollment' && v == null && enrollmentGap(t, f.key) && (
                                  <a href={recordHistoryUrl(t.nctId)} target="_blank" rel="noopener noreferrer" className="mt-1 flex items-center gap-1 text-xs font-semibold text-primary hover:underline">
                                    View record history <ExternalLink className="h-3 w-3" />
                                  </a>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-border bg-muted/40">
                      <th className="sticky left-0 z-10 bg-muted text-left p-3 text-[11px] uppercase tracking-wider text-muted-foreground">Source record</th>
                      {loaded.map((t) => (
                        <td key={t.nctId} className="p-3">
                          <a href={t.ctgUrl ?? `https://clinicaltrials.gov/study/${t.nctId}`} target="_blank" rel="noopener noreferrer"
                             className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1">
                            View {t.nctId} on ClinicalTrials.gov <ExternalLink className="h-3 w-3" />
                          </a>
                        </td>
                      ))}
                    </tr>
                  </tfoot>
                </table>
              </div>
              <p className="mt-3 text-[11px] text-muted-foreground">Source: ClinicalTrials.gov API v2, fetched live. Follow each NCT link to verify the full record.</p>
              <p className="mt-2 rounded-sm border border-border bg-muted/50 p-3 text-[12px] leading-relaxed text-muted-foreground" data-testid="compare-disclaimer">
                <strong className="text-foreground">Not medical advice.</strong> This comparison shows registry fields side by side as entered by each sponsor. It does not rank trials, recommend a trial, or say whether anyone is eligible. Records can be incomplete or out of date; confirm details on ClinicalTrials.gov and talk with a qualified clinician or the study team before making any decision. See the <a href="/medical-disclaimer" className="text-primary underline">medical disclaimer</a>.
              </p>
              {loaded.length > 0 && <EnrolledDemographicsPanel trials={loaded} state={demographics} />}
              {loaded.length > 0 && <TrialGeographyPanel trials={loaded} onPopulation={setPopulation} />}
              {loaded.length >= MIN_COMPARE && <ComparisonSummary key={`summary:${ncts.join(',')}`} ncts={ncts} population={population} ready={!!population && !population.loading && loaded.length === ncts.length} />}
            </>
          )}
        </div>
      </section>
      <ReportFeedback open={feedbackOpen} onOpenChange={setFeedbackOpen} />
      {loaded.length >= MIN_COMPARE && <ComparisonAssistant key={`chat:${ncts.join(',')}`} ncts={ncts} population={population} ready={!loading && loaded.length === ncts.length} />}
    </div>
  );
};

export default CohortCompare;
