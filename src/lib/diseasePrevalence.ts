// Source reviewed historical CDC snapshots, not the legacy benchmark table.
// Rates are within each population group, never shares of all disease cases.
export interface PrevalenceBenchmark {
  condition: string;
  measure: string;
  population: string;
  period: string;
  sourceYear: number;
  sourceName: string;
  sourceUrl: string;
  limitation: string;
  rates: { group: string; percent: number }[];
}

export const PREVALENCE_BENCHMARKS: readonly PrevalenceBenchmark[] = [
  {
    condition: 'Diabetes',
    measure: 'Age adjusted total diabetes prevalence, diagnosed and undiagnosed',
    population: 'US adults aged 18 years or older',
    period: '2017 to March 2020',
    sourceYear: 2024,
    sourceName: 'CDC National Diabetes Statistics Report, Appendix Table 1',
    sourceUrl: 'https://archive.cdc.gov/www_cdc_gov/diabetes/php/data-research/appendix.html',
    limitation: 'Includes all diabetes types, not a type 2 specific estimate. Age adjusted rates are not raw population counts.',
    rates: [
      { group: 'White, Non-Hispanic', percent: 11.2 },
      { group: 'Black, Non-Hispanic', percent: 16.8 },
      { group: 'Asian, Non-Hispanic', percent: 16.4 },
      { group: 'Hispanic', percent: 17.6 },
    ],
  },
  {
    condition: 'Obesity',
    measure: 'Obesity prevalence',
    population: 'US adults aged 20 years or older',
    period: '2017 to March 2020',
    sourceYear: 2024,
    sourceName: 'CDC Adult Obesity Facts, Race and Ethnicity',
    sourceUrl: 'https://www.cdc.gov/obesity/adult-obesity-facts/',
    limitation: 'Obesity is defined as body mass index of 30 or higher. This is not a severe obesity or overweight estimate.',
    rates: [
      { group: 'Non-Hispanic White', percent: 41.4 },
      { group: 'Non-Hispanic Black', percent: 49.9 },
      { group: 'Non-Hispanic Asian', percent: 16.1 },
      { group: 'Hispanic', percent: 45.6 },
    ],
  },
];

/** Only explicit registry conditions qualify. Never infer from drug or title. */
export function prevalenceForConditions(conditions: readonly string[] = []): readonly PrevalenceBenchmark[] {
  const normalized = conditions.map((c) => c.trim().toLowerCase().replace(/\s+/g, ' '));
  return PREVALENCE_BENCHMARKS.filter((b) => b.condition === 'Diabetes'
    ? normalized.some((c) => ['diabetes', 'diabetes mellitus', 'type 2 diabetes', 'type 2 diabetes mellitus', 'diabetes mellitus, type 2'].includes(c))
    : normalized.some((c) => ['obesity', 'obese', 'overweight or obesity'].includes(c)));
}