import { useMemo } from 'react';
import {
  ArrowRight,
  Check,
  CircleDot,
  Cpu,
  Loader2,
  RefreshCw,
  Target,
  Undo2,
} from 'lucide-react';
import { useSimulation } from '../state/SimulationContext';
import { designDeltas, peakSolarHour, solarWindow } from '../engine/thermalAnalysis';
import { MIN_OPENING_PCT } from '../engine/optimizer';
import type { SimulationResult } from '../engine/types';
import {
  BandLegendItem,
  ChartLegend,
  DataTableToggle,
  TemperatureChart,
  type TempSeries,
} from '../components/charts';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  Note,
  PageHeader,
  SectionLabel,
  deltaTone,
  signed,
} from '../components/ui';
import { CHART, SERIES } from '../theme';

export function Optimizer() {
  const {
    optimization,
    isOptimizing,
    optimizationStale,
    runOptimization,
    hasRun,
  } = useSimulation();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Step 05 — Optimise"
        title="Passive Design Optimizer"
        subtitle="A deterministic coordinate-descent search over construction, insulation, openings, orientation and thermal mass. Every candidate is scored by running the full 24-hour simulation."
        action={
          optimization && !isOptimizing ? (
            <Button
              variant={optimizationStale ? 'primary' : 'secondary'}
              icon={RefreshCw}
              onClick={runOptimization}
            >
              {optimizationStale ? 'Re-run search' : 'Run search again'}
            </Button>
          ) : null
        }
      />

      {isOptimizing ? (
        <SearchingState />
      ) : !optimization ? (
        <EmptyState
          icon={Target}
          title="No optimisation has been run yet"
          body={
            hasRun
              ? 'The search starts from the design currently loaded and re-simulates candidate configurations until no single change improves the score.'
              : 'Run a simulation first, or start the search directly — it will simulate the current design as its baseline.'
          }
          action={
            <Button variant="primary" icon={Cpu} onClick={runOptimization}>
              Run design search
            </Button>
          }
        />
      ) : (
        <OptimizerBody />
      )}
    </div>
  );
}

function SearchingState() {
  return (
    <div className="card flex flex-col items-center justify-center px-8 py-20 text-center">
      <Loader2 size={22} strokeWidth={2} className="animate-spin text-teal-600" />
      <p className="mt-4 text-sm font-semibold text-ink-900">Searching the design space…</p>
      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-ink-500">
        Sweeping each design variable in turn and re-running the full thermal simulation for every
        candidate, until a complete pass yields no improvement.
      </p>
    </div>
  );
}

function OptimizerBody() {
  const {
    optimization,
    optimizationStale,
    optimizedApplied,
    applyOptimized,
    revertToBaseline,
    climate,
    setPage,
  } = useSimulation();

  const outcome = optimization!;
  const { baseline, optimized } = outcome;
  const sun = useMemo(() => solarWindow(climate), [climate]);
  const peakHour = useMemo(() => peakSolarHour(optimized), [optimized]);
  const deltas = useMemo(
    () => designDeltas(baseline.design, optimized.design),
    [baseline.design, optimized.design]
  );

  const data = useMemo(
    () =>
      baseline.hours.map((h, i) => ({
        hour: h.hour,
        outdoor: Number(h.outdoor.toFixed(2)),
        baseline: Number(h.indoor.toFixed(2)),
        optimized: Number(optimized.hours[i].indoor.toFixed(2)),
      })),
    [baseline, optimized]
  );

  const series: TempSeries[] = [
    { key: 'outdoor', name: 'Outdoor air', color: SERIES.outdoor, subdued: true },
    { key: 'baseline', name: 'Baseline design', color: SERIES.indoor },
    { key: 'optimized', name: 'ThermoSync optimised', color: SERIES.optimized },
  ];

  // The baseline's worst hour. Annotating it makes the comparison concrete:
  // at the moment the original design fails hardest, the optimised one is
  // still inside the band.
  const worstHour = useMemo(
    () => baseline.hours.reduce((a, b) => (b.indoor < a.indoor ? b : a)).hour,
    [baseline]
  );

  return (
    <div className="space-y-6">
      {optimizationStale ? (
        <div className="flex flex-wrap items-center gap-3 rounded border border-ember-100 bg-ember-50 px-4 py-3">
          <CircleDot size={14} strokeWidth={2.2} className="shrink-0 text-ember-600" />
          <p className="text-xs text-ember-600">
            The design has changed since this search ran, so the comparison below is against the
            earlier baseline.
          </p>
        </div>
      ) : null}

      {optimizedApplied ? (
        <div className="flex flex-wrap items-center gap-3 rounded border border-teal-100 bg-teal-50 px-4 py-3">
          <Check size={14} strokeWidth={2.4} className="shrink-0 text-teal-700" />
          <p className="flex-1 text-xs text-teal-700">
            The optimised configuration is now loaded in the Design Lab. Every other page is
            reporting on it.
          </p>
          <Button variant="secondary" icon={Undo2} onClick={revertToBaseline}>
            Revert to baseline
          </Button>
        </div>
      ) : null}

      {/* --- Search summary -------------------------------------- */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SearchStat label="Configurations simulated" value={outcome.evaluated.toString()} hint="Each a full 24-hour run" />
        <SearchStat label="Search time" value={`${outcome.elapsedMs} ms`} hint={`${outcome.passes} coordinate passes`} />
        <SearchStat
          label="Objective score"
          value={outcome.optimizedScore.toFixed(1)}
          hint={`From ${outcome.baselineScore.toFixed(1)} at baseline`}
        />
        <SearchStat
          label="Accepted moves"
          value={outcome.steps.length.toString()}
          hint="Changes that improved the score"
        />
      </div>

      {/* --- Comparison ------------------------------------------ */}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,440px)]">
        <Card>
          <CardHeader
            title="Baseline against optimised"
            subtitle="Same climate, same 24 hours, same model. The difference is entirely design."
            action={
              <Badge tone="teal">
                {signed(optimized.metrics.comfortHours - baseline.metrics.comfortHours)} h comfort
              </Badge>
            }
          />
          <div className="px-2 pt-4">
            <TemperatureChart
              data={data}
              series={series}
              comfortMin={optimized.comfortMin}
              comfortMax={optimized.comfortMax}
              sunrise={sun.sunrise}
              sunset={sun.sunset}
              height={340}
              markers={[
                { hour: peakHour, label: 'Peak solar gain' },
                { hour: Math.round(sun.sunset), label: 'Sunset' },
                { hour: worstHour, label: 'Comfort recovery' },
              ]}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 pb-4 pt-1">
            <ChartLegend
              series={series}
              extra={
                <BandLegendItem
                  label={`Habitability band ${optimized.comfortMin}–${optimized.comfortMax} °C`}
                  fill={CHART.comfortFill}
                  edge={CHART.comfortEdge}
                />
              }
            />
            <DataTableToggle
              columns={['Hour', 'Outdoor °C', 'Baseline °C', 'Optimised °C']}
              rows={data.map((d) => [
                `${String(d.hour).padStart(2, '0')}:00`,
                d.outdoor.toFixed(1),
                d.baseline.toFixed(1),
                d.optimized.toFixed(1),
              ])}
            />
          </div>
          <div className="border-t border-hairline px-5 py-3">
            <Note>
              The optimised curve holds its night-time temperature because the envelope discharges
              more slowly — its time constant rises from{' '}
              {baseline.envelope.timeConstant.toFixed(1)} h to{' '}
              {optimized.envelope.timeConstant.toFixed(1)} h — and because the aperture collects
              more of the day's solar energy in the first place.
            </Note>
          </div>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader title="Performance" subtitle="Current design against the search result." />
            <div className="px-5 py-2">
              <ComparisonTable baseline={baseline} optimized={optimized} />
            </div>
          </Card>

          <Card>
            <CardHeader title="Configuration changes" subtitle="Only the highlighted rows differ." />
            <div className="px-5 py-3">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr>
                    <th scope="col" className="label-xs pb-2">Parameter</th>
                    <th scope="col" className="label-xs pb-2 text-right">Current</th>
                    <th scope="col" className="label-xs pb-2 text-right">Optimised</th>
                  </tr>
                </thead>
                <tbody>
                  {deltas.map((row) => (
                    <tr key={row.label} className="border-t border-hairline">
                      <td className="py-1.5 text-xs text-ink-500">{row.label}</td>
                      <td className="tabular py-1.5 text-right text-xs text-ink-500">{row.before}</td>
                      <td
                        className={`tabular py-1.5 text-right text-xs font-semibold ${
                          row.changed ? 'text-teal-700' : 'text-ink-400'
                        }`}
                      >
                        {row.after}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="border-t border-hairline px-5 py-4">
              <Button
                variant="primary"
                icon={Check}
                className="w-full"
                onClick={applyOptimized}
                disabled={optimizedApplied}
              >
                {optimizedApplied ? 'Optimised design applied' : 'Apply optimised design'}
              </Button>
              <Button
                variant="ghost"
                icon={ArrowRight}
                iconRight
                className="mt-2 w-full"
                onClick={() => setPage('report')}
              >
                Generate design report
              </Button>
            </div>
          </Card>
        </div>
      </div>

      {/* --- Search trace ---------------------------------------- */}
      <Card>
        <CardHeader
          icon={Cpu}
          title="Optimisation path"
          subtitle="The moves the search accepted, in order. A move is kept only if it raises the objective score."
        />
        <ol className="divide-y divide-hairline">
          {outcome.steps.map((step, i) => (
            <li key={`${step.parameter}-${i}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-2.5">
              <span className="tabular w-8 shrink-0 text-2xs font-semibold text-ink-300">
                {String(i + 1).padStart(2, '0')}
              </span>
              <span className="w-40 shrink-0 text-xs font-semibold text-ink-900">
                {step.parameter}
              </span>
              <span className="tabular flex-1 text-xs text-ink-500">
                {step.from}
                <ArrowRight size={11} className="mx-1.5 inline text-ink-300" strokeWidth={2.4} />
                <span className="font-semibold text-ink-800">{step.to}</span>
              </span>
              <span className="tabular shrink-0 text-2xs text-ink-400">
                comfort {step.comfortHours.toFixed(1)} h
              </span>
              <span className="tabular w-16 shrink-0 text-right text-xs font-semibold text-teal-700">
                {step.score.toFixed(2)}
              </span>
            </li>
          ))}
        </ol>
        <div className="border-t border-hairline px-5 py-3">
          <Note>
            Objective = comfort hours + 0.4 × resilience margin − 0.25 × overheating degree-hours −
            0.02 × cold degree-hours − 0.35 × relative cost above baseline. Comfort hours saturate
            at 24, so past that point the score resolves on how much margin the coldest hour holds
            above {optimized.comfortMin} °C. Glazing is never taken below {MIN_OPENING_PCT}% of the
            wall area, since a shelter still needs daylight and ventilation.
          </Note>
        </div>
      </Card>
    </div>
  );
}

function SearchStat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <Card className="px-4 py-3.5">
      <SectionLabel>{label}</SectionLabel>
      <p className="tabular mt-2 text-xl font-semibold tracking-tight text-ink-900">{value}</p>
      <p className="mt-1 text-2xs text-ink-400">{hint}</p>
    </Card>
  );
}

function ComparisonTable({
  baseline,
  optimized,
}: {
  baseline: SimulationResult;
  optimized: SimulationResult;
}) {
  const rows: Array<{
    label: string;
    before: number;
    after: number;
    unit: string;
    decimals: number;
    higherIsBetter: boolean;
    note?: string;
  }> = [
    {
      label: 'Comfort hours',
      before: baseline.metrics.comfortHours,
      after: optimized.metrics.comfortHours,
      unit: 'h',
      decimals: 1,
      higherIsBetter: true,
    },
    {
      label: 'Minimum indoor',
      before: baseline.metrics.minIndoor,
      after: optimized.metrics.minIndoor,
      unit: '°C',
      decimals: 1,
      higherIsBetter: true,
    },
    {
      label: 'Maximum indoor',
      before: baseline.metrics.maxIndoor,
      after: optimized.metrics.maxIndoor,
      unit: '°C',
      decimals: 1,
      higherIsBetter: false,
    },
    {
      label: 'Envelope conductance',
      before: baseline.envelope.uaTotal,
      after: optimized.envelope.uaTotal,
      unit: 'W/K',
      decimals: 1,
      higherIsBetter: false,
      note: 'Fabric quality, independent of the temperature reached',
    },
    {
      label: 'Time constant',
      before: baseline.envelope.timeConstant,
      after: optimized.envelope.timeConstant,
      unit: 'h',
      decimals: 1,
      higherIsBetter: true,
    },
    {
      label: 'Night retention',
      before: baseline.metrics.nightRetentionPct,
      after: optimized.metrics.nightRetentionPct,
      unit: '%',
      decimals: 0,
      higherIsBetter: true,
    },
    {
      label: 'Solar collected',
      before: baseline.metrics.solarGainKWh,
      after: optimized.metrics.solarGainKWh,
      unit: 'kWh',
      decimals: 1,
      higherIsBetter: true,
    },
    {
      label: 'Relative cost index',
      before: 100,
      after: (optimized.envelope.costIndex / baseline.envelope.costIndex) * 100,
      unit: '',
      decimals: 0,
      higherIsBetter: false,
      note: 'Indicative material index, not a quotation',
    },
  ];

  return (
    <table className="w-full border-collapse text-left">
      <thead>
        <tr>
          <th scope="col" className="label-xs pb-2">Metric</th>
          <th scope="col" className="label-xs pb-2 text-right">Current</th>
          <th scope="col" className="label-xs pb-2 text-right">Optimised</th>
          <th scope="col" className="label-xs pb-2 text-right">Δ</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.label} className="border-t border-hairline align-top">
            <td className="py-2 text-xs text-ink-600">
              {row.label}
              {row.note ? (
                <span className="block text-2xs leading-snug text-ink-400">{row.note}</span>
              ) : null}
            </td>
            <td className="tabular py-2 text-right text-xs text-ink-500">
              {row.before.toFixed(row.decimals)}
              {row.unit ? ` ${row.unit}` : ''}
            </td>
            <td className="tabular py-2 text-right text-xs font-semibold text-ink-900">
              {row.after.toFixed(row.decimals)}
              {row.unit ? ` ${row.unit}` : ''}
            </td>
            <td
              className={`tabular py-2 text-right text-xs font-semibold ${deltaTone(
                row.after - row.before,
                row.higherIsBetter,
                row.decimals === 0 ? 0.5 : 0.05
              )}`}
            >
              {signed(row.after - row.before, row.decimals)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
