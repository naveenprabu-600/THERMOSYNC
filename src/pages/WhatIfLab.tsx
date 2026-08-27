import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Sparkles, Waypoints } from 'lucide-react';
import { useSimulation } from '../state/SimulationContext';
import { WHAT_IF_PARAMETERS, runWhatIf, type WhatIfParameter } from '../engine/whatIf';
import { solarWindow } from '../engine/thermalAnalysis';
import {
  BandLegendItem,
  ChartLegend,
  DataTableToggle,
  TemperatureChart,
  type TempSeries,
} from '../components/charts';
import { RequireSimulation } from '../components/RequireSimulation';
import {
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
import type { ShelterDesign } from '../engine/types';

/** Picks a contrasting value so the lab opens on a meaningful comparison. */
function defaultAlternative(parameter: WhatIfParameter, design: ShelterDesign): string | number {
  const current = parameter.current(design);
  const options = parameter.options;
  if (typeof current === 'number') {
    const numeric = options.map((o) => Number(o.value));
    const higher = numeric.filter((v) => v > current);
    const lower = numeric.filter((v) => v < current);
    // Prefer a step up; fall back to a step down when already at the ceiling.
    if (higher.length) return higher[Math.min(1, higher.length - 1)];
    if (lower.length) return lower[lower.length - 1];
    return current;
  }
  const other = options.find((o) => o.value !== current);
  return other ? other.value : current;
}

export function WhatIfLab() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Step 06 — Interrogate"
        title="What-If Lab"
        subtitle="Change exactly one variable and watch the whole 24-hour response move. Both curves are full simulations — nothing is interpolated from the current result."
      />
      <RequireSimulation>
        <WhatIfBody />
      </RequireSimulation>
    </div>
  );
}

function WhatIfBody() {
  const { design, climate, result, updateDesign } = useSimulation();

  const [paramKey, setParamKey] = useState(WHAT_IF_PARAMETERS[0].key);
  const parameter =
    WHAT_IF_PARAMETERS.find((p) => p.key === paramKey) ?? WHAT_IF_PARAMETERS[0];

  const [value, setValue] = useState<string | number>(() =>
    defaultAlternative(WHAT_IF_PARAMETERS[0], design)
  );

  // When the parameter changes — or the design moves under it — re-seed the
  // comparison so the lab never shows "current vs identical".
  useEffect(() => {
    setValue(defaultAlternative(parameter, design));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paramKey]);

  const outcome = useMemo(
    () => runWhatIf(design, climate, parameter, value, result),
    [design, climate, parameter, value, result]
  );

  const sun = useMemo(() => solarWindow(climate), [climate]);

  const data = useMemo(
    () =>
      result.hours.map((h, i) => ({
        hour: h.hour,
        outdoor: Number(h.outdoor.toFixed(2)),
        current: Number(h.indoor.toFixed(2)),
        variant: Number(outcome.variant.hours[i].indoor.toFixed(2)),
      })),
    [result, outcome]
  );

  const series: TempSeries[] = [
    { key: 'outdoor', name: 'Outdoor air', color: SERIES.outdoor, subdued: true },
    { key: 'current', name: `Current — ${parameter.format(outcome.fromValue)}`, color: SERIES.indoor },
    { key: 'variant', name: `What-if — ${parameter.format(value)}`, color: SERIES.optimized },
  ];

  const unchanged = outcome.fromValue === value;

  const quickScenarios = useMemo(() => {
    const keys = ['roofInsulationMm', 'openingPct', 'openingOrientation', 'thermalMass'];
    return keys
      .map((key) => WHAT_IF_PARAMETERS.find((p) => p.key === key))
      .filter((p): p is WhatIfParameter => Boolean(p))
      .map((p) => {
        const to = defaultAlternative(p, design);
        return {
          key: p.key,
          parameter: p,
          to,
          label: `${p.label} ${p.format(p.current(design))} → ${p.format(to)}`,
          disabled: p.current(design) === to,
        };
      });
  }, [design]);

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,330px)_minmax(0,1fr)]">
      {/* --- Controls -------------------------------------------- */}
      <div className="space-y-4">
        <Card>
          <CardHeader icon={Waypoints} title="Variable" subtitle="Pick the one thing to change." />
          <ul className="max-h-[22rem] overflow-y-auto px-2.5 py-2.5">
            {WHAT_IF_PARAMETERS.map((p) => {
              const active = p.key === paramKey;
              return (
                <li key={p.key}>
                  <button
                    type="button"
                    onClick={() => setParamKey(p.key)}
                    aria-current={active ? 'true' : undefined}
                    className={`w-full rounded px-2.5 py-2 text-left transition-colors ${
                      active ? 'bg-teal-50' : 'hover:bg-canvas'
                    }`}
                  >
                    <span
                      className={`block text-xs font-semibold ${active ? 'text-teal-700' : 'text-ink-800'}`}
                    >
                      {p.label}
                    </span>
                    <span className="tabular block text-2xs text-ink-400">
                      now {p.format(p.current(design))}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>

        <Card>
          <CardHeader title="New value" subtitle={parameter.mechanism} />
          <div className="px-5 py-4">
            <div className="grid grid-cols-2 gap-1.5">
              {parameter.options.map((option) => {
                const active = option.value === value;
                const isCurrent = option.value === outcome.fromValue;
                return (
                  <button
                    key={String(option.value)}
                    type="button"
                    onClick={() => setValue(option.value)}
                    className={`rounded border px-2 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'border-teal-600 bg-teal-600 text-white'
                        : 'border-hairline bg-surface text-ink-600 hover:border-ink-300 hover:text-ink-900'
                    }`}
                  >
                    {option.label}
                    {isCurrent ? (
                      <span className={`ml-1 text-2xs ${active ? 'text-teal-50' : 'text-ink-300'}`}>
                        now
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
            <Button
              variant="primary"
              icon={Check}
              className="mt-4 w-full"
              disabled={unchanged}
              onClick={() => updateDesign(parameter.apply(design, value))}
            >
              Apply to the design
            </Button>
          </div>
        </Card>

        <Card>
          <CardHeader icon={Sparkles} title="Quick scenarios" subtitle="Common questions, one click each." />
          <ul className="space-y-1.5 px-3 py-3">
            {quickScenarios.map((s) => (
              <li key={s.key}>
                <button
                  type="button"
                  disabled={s.disabled}
                  onClick={() => {
                    setParamKey(s.key);
                    setValue(s.to);
                  }}
                  className="flex w-full items-center gap-2 rounded border border-hairline bg-canvas px-2.5 py-2 text-left text-2xs font-medium text-ink-600 transition-colors hover:border-teal-400 hover:bg-teal-50 hover:text-teal-700 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-hairline disabled:hover:bg-canvas disabled:hover:text-ink-600"
                >
                  <ArrowRight size={12} strokeWidth={2.2} className="shrink-0 text-ink-300" />
                  <span className="tabular">{s.label}</span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {/* --- Comparison ------------------------------------------ */}
      <div className="space-y-4">
        <Card>
          <CardHeader
            title={`What happens if ${parameter.label.toLowerCase()} changes from ${parameter.format(outcome.fromValue)} to ${parameter.format(value)}?`}
            subtitle="Everything else in the design is held fixed."
          />
          <div className="px-2 pt-4">
            <TemperatureChart
              data={data}
              series={series}
              comfortMin={result.comfortMin}
              comfortMax={result.comfortMax}
              sunrise={sun.sunrise}
              sunset={sun.sunset}
              height={320}
              markers={[{ hour: Math.round(sun.sunset), label: 'Sunset' }]}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 pb-4 pt-1">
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
            <DataTableToggle
              columns={['Hour', 'Outdoor °C', 'Current °C', 'What-if °C']}
              rows={data.map((d) => [
                `${String(d.hour).padStart(2, '0')}:00`,
                d.outdoor.toFixed(1),
                d.current.toFixed(1),
                d.variant.toFixed(1),
              ])}
            />
          </div>
        </Card>

        <Card>
          <CardHeader title="Impact" subtitle="Difference between the two simulations." />
          <div className="grid grid-cols-2 gap-px bg-hairline sm:grid-cols-3">
            {outcome.deltas.map((d) => (
              <div key={d.label} className="bg-surface px-4 py-3.5">
                <SectionLabel>{d.label}</SectionLabel>
                <p
                  className={`tabular mt-2 text-xl font-semibold tracking-tight ${deltaTone(
                    d.delta,
                    d.higherIsBetter,
                    d.decimals === 0 ? 0.5 : 0.05
                  )}`}
                >
                  {signed(d.delta, d.decimals)}
                  <span className="ml-1 text-xs font-medium text-ink-400">{d.unit}</span>
                </p>
                <p className="tabular mt-1 text-2xs text-ink-400">
                  {d.before.toFixed(d.decimals)} → {d.after.toFixed(d.decimals)} {d.unit}
                </p>
              </div>
            ))}
          </div>
          <div className="border-t border-hairline px-5 py-3">
            <Note>
              {unchanged
                ? 'Select a value different from the current one to see an effect.'
                : `Daily envelope loss changes by ${signed(outcome.lossChangePct, 0)}%. Remember that a warmer shelter loses more energy at the same fabric quality — read envelope conductance, not raw kWh, when judging the fabric itself.`}
            </Note>
          </div>
        </Card>
      </div>
    </div>
  );
}
