import { useMemo } from 'react';
import { AlertTriangle, ArrowRight, Check, Clock4, Stethoscope, TrendingUp } from 'lucide-react';
import { useSimulation } from '../state/SimulationContext';
import {
  buildRecommendations,
  coldPeriod,
  dominantPathway,
  lossPathways,
  overheatPeriod,
  solarWindow,
} from '../engine/thermalAnalysis';
import { generateInsights } from '../engine/insights';
import {
  BandLegendItem,
  ChartLegend,
  LossBreakdown,
  TemperatureChart,
  type TempSeries,
} from '../components/charts';
import { InsightCard, InsightHeader } from '../components/InsightCard';
import { RequireSimulation } from '../components/RequireSimulation';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Note,
  PageHeader,
  SectionLabel,
  deltaTone,
  signed,
} from '../components/ui';
import { CHART, SERIES } from '../theme';

export function ThermalAutopsy() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Step 04 — Diagnose"
        title="Thermal Autopsy"
        subtitle="Why is this shelter losing comfort? Every kilowatt-hour leaving the envelope is attributed to a pathway, and the period where comfort is actually lost is identified from the simulated curve."
      />
      <RequireSimulation>
        <AutopsyBody />
      </RequireSimulation>
    </div>
  );
}

function AutopsyBody() {
  const { result, climate, updateDesign, setPage } = useSimulation();

  const pathways = useMemo(() => lossPathways(result), [result]);
  const dominant = useMemo(() => dominantPathway(result), [result]);
  const cold = useMemo(() => coldPeriod(result), [result]);
  const hot = useMemo(() => overheatPeriod(result), [result]);
  const sun = useMemo(() => solarWindow(climate), [climate]);
  const recommendations = useMemo(() => buildRecommendations(result, climate, 4), [result, climate]);
  const insights = useMemo(() => generateInsights(result, climate), [result, climate]);

  const data = useMemo(
    () =>
      result.hours.map((h) => ({
        hour: h.hour,
        outdoor: Number(h.outdoor.toFixed(2)),
        indoor: Number(h.indoor.toFixed(2)),
      })),
    [result]
  );

  const series: TempSeries[] = [
    { key: 'outdoor', name: 'Outdoor air', color: SERIES.outdoor },
    { key: 'indoor', name: 'Indoor (current design)', color: SERIES.indoor },
  ];

  const primary = recommendations[0];

  return (
    <div className="space-y-6">
      {/* --- Headline diagnosis --------------------------------- */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="border-ember-100 lg:col-span-1">
          <div className="px-5 py-4">
            <div className="flex items-center gap-2">
              <AlertTriangle size={14} strokeWidth={2.2} className="text-ember-500" />
              <SectionLabel>Primary bottleneck</SectionLabel>
            </div>
            <p className="mt-3 text-2xl font-semibold tracking-tight text-ink-900">
              {dominant.label}
            </p>
            <p className="tabular mt-1 text-sm font-semibold text-ember-600">
              {dominant.share.toFixed(0)}% of estimated heat loss
            </p>
            <p className="mt-2.5 text-xs leading-relaxed text-ink-500">
              {dominant.energy.toFixed(2)} kWh of the {result.metrics.totalLossKWh.toFixed(2)} kWh
              leaving the shelter over 24 hours passes through this pathway — {dominant.detail}.
            </p>
          </div>
        </Card>

        <Card className="lg:col-span-1">
          <div className="px-5 py-4">
            <div className="flex items-center gap-2">
              <Clock4 size={14} strokeWidth={2.2} className="text-cobalt-500" />
              <SectionLabel>Critical period</SectionLabel>
            </div>
            {cold ? (
              <>
                <p className="tabular mt-3 text-2xl font-semibold tracking-tight text-ink-900">
                  {cold.label}
                </p>
                <p className="mt-1 text-sm font-semibold text-cobalt-600">
                  {cold.hours} h below {result.comfortMin} °C
                </p>
                <p className="mt-2.5 text-xs leading-relaxed text-ink-500">
                  Indoor temperature falls below the habitability threshold{' '}
                  {cold.startHour >= Math.floor(sun.sunset) - 2 || cold.startHour < 6
                    ? 'primarily after sunset'
                    : 'for much of the day'}
                  , bottoming out at {result.metrics.minIndoor.toFixed(1)} °C.{' '}
                  {result.metrics.coldDegreeHours.toFixed(0)} K·h of deficit accumulate over the
                  cycle.
                </p>
              </>
            ) : (
              <>
                <p className="mt-3 text-2xl font-semibold tracking-tight text-teal-700">
                  None detected
                </p>
                <p className="mt-2.5 text-xs leading-relaxed text-ink-500">
                  Indoor temperature stays at or above {result.comfortMin} °C for the whole cycle.
                  {hot
                    ? ` The remaining exposure is overheating between ${hot.label}.`
                    : ' No overheating either.'}
                </p>
              </>
            )}
          </div>
        </Card>

        <Card className="lg:col-span-1">
          <div className="px-5 py-4">
            <div className="flex items-center gap-2">
              <TrendingUp size={14} strokeWidth={2.2} className="text-teal-600" />
              <SectionLabel>Highest-leverage single change</SectionLabel>
            </div>
            {primary ? (
              <>
                <p className="mt-3 text-base font-semibold leading-snug tracking-tight text-ink-900">
                  {primary.action}
                </p>
                <p className="tabular mt-1.5 text-sm">
                  <span className="text-ink-500">{primary.from}</span>
                  <ArrowRight size={12} className="mx-1.5 inline text-ink-300" strokeWidth={2.4} />
                  <span className="font-semibold text-teal-700">{primary.to}</span>
                </p>
                <p className="tabular mt-2.5 text-xs font-semibold text-teal-700">
                  Predicted {signed(primary.deltaComfortHours)} h comfort ·{' '}
                  {signed(primary.deltaMinIndoor)} K minimum
                </p>
                <Button
                  variant="primary"
                  icon={Check}
                  className="mt-3 w-full"
                  onClick={() => updateDesign(primary.patch)}
                >
                  Apply this change
                </Button>
              </>
            ) : (
              <p className="mt-3 text-xs leading-relaxed text-ink-500">
                Every available single-parameter improvement is already at its limit on this design.
              </p>
            )}
          </div>
        </Card>
      </div>

      {/* --- Breakdown + curve ---------------------------------- */}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        <Card>
          <CardHeader
            icon={Stethoscope}
            title="Heat-loss breakdown"
            subtitle="Energy integrated over the 24-hour cycle, counting only outward flow."
          />
          <div className="px-5 py-4">
            <LossBreakdown pathways={pathways} />
          </div>
          <div className="border-t border-hairline px-5 py-3">
            <Note>
              Shares sum to the {result.metrics.totalLossKWh.toFixed(2)} kWh total. Gains are
              excluded, so a pathway that runs inward during the day contributes only its outward
              hours.
            </Note>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Where the curve fails"
            subtitle="The same simulated day, with the failure window marked."
          />
          <div className="px-2 pt-4">
            <TemperatureChart
              data={data}
              series={series}
              comfortMin={result.comfortMin}
              comfortMax={result.comfortMax}
              sunrise={sun.sunrise}
              sunset={sun.sunset}
              height={300}
              markers={
                cold
                  ? [
                      { hour: cold.startHour, label: 'Comfort lost' },
                      { hour: (cold.endHour + 1) % 24, label: 'Comfort regained' },
                    ]
                  : [{ hour: Math.round(sun.sunset), label: 'Sunset' }]
              }
            />
          </div>
          <div className="px-5 pb-4 pt-1">
            <ChartLegend
              series={series}
              extra={
                <BandLegendItem
                  label={`Habitability band ${result.comfortMin}–${result.comfortMax} °C`}
                  fill={CHART.comfortFill}
                  edge={CHART.comfortEdge}
                />
              }
            />
          </div>
        </Card>
      </div>

      {/* --- Recommendations ------------------------------------ */}
      <Card>
        <CardHeader
          title="Recommended design changes"
          subtitle="Each option below was re-simulated in full — the predicted improvement is a model output, not an estimate. Ranked by comfort-hour gain."
          action={
            <Button variant="secondary" icon={ArrowRight} iconRight onClick={() => setPage('optimizer')}>
              Search all combinations
            </Button>
          }
        />
        <ul className="divide-y divide-hairline">
          {recommendations.map((rec, index) => (
            <li key={rec.id} className="px-5 py-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="tabular text-2xs font-semibold text-ink-300">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <h3 className="text-sm font-semibold text-ink-900">{rec.action}</h3>
                    <Badge tone="neutral">{rec.targetPathway}</Badge>
                  </div>
                  <p className="tabular mt-1.5 text-xs">
                    <span className="text-ink-500">{rec.from}</span>
                    <ArrowRight size={11} className="mx-1.5 inline text-ink-300" strokeWidth={2.4} />
                    <span className="font-semibold text-ink-900">{rec.to}</span>
                  </p>
                  <p className="mt-2 max-w-2xl text-xs leading-relaxed text-ink-500">
                    {rec.rationale}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-5">
                  <dl className="flex gap-5">
                    <div className="text-right">
                      <dt className="label-xs">Comfort</dt>
                      <dd
                        className={`tabular mt-1 text-sm font-semibold ${deltaTone(rec.deltaComfortHours, true)}`}
                      >
                        {signed(rec.deltaComfortHours)} h
                      </dd>
                    </div>
                    <div className="text-right">
                      <dt className="label-xs">Min temp</dt>
                      <dd
                        className={`tabular mt-1 text-sm font-semibold ${deltaTone(rec.deltaMinIndoor, true)}`}
                      >
                        {signed(rec.deltaMinIndoor)} K
                      </dd>
                    </div>
                    <div className="text-right">
                      <dt className="label-xs">Daily loss</dt>
                      <dd
                        className={`tabular mt-1 text-sm font-semibold ${deltaTone(rec.deltaLossPct, false, 0.5)}`}
                      >
                        {signed(rec.deltaLossPct, 0)}%
                      </dd>
                    </div>
                  </dl>
                  <Button variant="secondary" onClick={() => updateDesign(rec.patch)}>
                    Apply
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <div className="border-t border-hairline px-5 py-3">
          <Note>
            A rising daily loss beside a rising comfort figure is not a contradiction: a warmer
            shelter runs a larger temperature difference against the same outdoor air, so it loses
            more energy while holding a better indoor condition. Envelope conductance (UA) is the
            fabric-quality measure that is independent of the temperature achieved.
          </Note>
        </div>
      </Card>

      {/* --- Insight engine ------------------------------------- */}
      <section className="space-y-3">
        <InsightHeader count={insights.length} />
        <div className="grid gap-3 md:grid-cols-2">
          {insights.map((insight) => (
            <InsightCard key={insight.id} insight={insight} />
          ))}
        </div>
      </section>
    </div>
  );
}
