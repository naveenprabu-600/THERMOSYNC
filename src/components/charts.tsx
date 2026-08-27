import { useState, type ReactNode } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Table2 } from 'lucide-react';
import { CHART, MUTED_MARK, SEQUENTIAL_BLUE, rampColor, rampInk } from '../theme';
import type { Pathway } from '../engine/thermalAnalysis';
import type { DesignSpace, DesignSpaceMetric } from '../engine/designSpace';
import { METRIC_META } from '../engine/designSpace';
import { clockLabel } from './ui';

/* ------------------------------------------------------------------ */
/* Shared chart chrome                                                 */
/* ------------------------------------------------------------------ */

export interface TempSeries {
  key: string;
  name: string;
  color: string;
  /** Renders as a hairline reference rather than a primary series */
  subdued?: boolean;
}

const AXIS_TICK = { fill: CHART.axisText, fontSize: 11 };
const HOUR_TICKS = [0, 3, 6, 9, 12, 15, 18, 21, 23];

function ChartTooltip({
  active,
  payload,
  label,
  unit,
  decimals = 1,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number | string; color?: string; dataKey?: string | number }>;
  label?: string | number;
  unit: string;
  decimals?: number;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded border border-hairline bg-surface/98 px-3 py-2 shadow-lift backdrop-blur-sm">
      <p className="label-xs mb-1.5">{clockLabel(Number(label))}</p>
      <ul className="space-y-1">
        {payload.map((entry) => (
          <li key={String(entry.dataKey)} className="flex items-center gap-2 text-xs">
            <span
              aria-hidden="true"
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ background: entry.color }}
            />
            <span className="text-ink-500">{entry.name}</span>
            <span className="tabular ml-auto pl-3 font-semibold text-ink-900">
              {typeof entry.value === 'number' ? entry.value.toFixed(decimals) : entry.value}
              {unit}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ChartLegend({
  series,
  extra,
}: {
  series: TempSeries[];
  extra?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
      {series.map((s) => (
        <span key={s.key} className="flex items-center gap-2 text-xs text-ink-600">
          <span
            aria-hidden="true"
            className="h-0.5 w-4 rounded-full"
            style={{ background: s.color }}
          />
          {s.name}
        </span>
      ))}
      {extra}
    </div>
  );
}

export function BandLegendItem({ label, fill, edge }: { label: string; fill: string; edge: string }) {
  return (
    <span className="flex items-center gap-2 text-xs text-ink-600">
      <span
        aria-hidden="true"
        className="h-3 w-4 rounded-sm border"
        style={{ background: fill, borderColor: edge }}
      />
      {label}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* 24-hour temperature chart                                           */
/* ------------------------------------------------------------------ */

export interface TemperaturePoint {
  hour: number;
  [key: string]: number;
}

export function TemperatureChart({
  data,
  series,
  comfortMin,
  comfortMax,
  sunrise,
  sunset,
  height = 300,
  markers = [],
  cursorHour,
}: {
  data: TemperaturePoint[];
  series: TempSeries[];
  comfortMin: number;
  comfortMax: number;
  sunrise: number;
  sunset: number;
  height?: number;
  markers?: Array<{ hour: number; label: string }>;
  cursorHour?: number;
}) {
  const values = data.flatMap((d) => series.map((s) => d[s.key]).filter((v) => typeof v === 'number'));
  const lo = Math.min(comfortMin, ...values);
  const hi = Math.max(comfortMax, ...values);
  const pad = Math.max(2, (hi - lo) * 0.12);
  const domain: [number, number] = [Math.floor(lo - pad), Math.ceil(hi + pad)];

  // Recharts picks very few ticks on a wide explicit domain, so step them.
  const tickStep = domain[1] - domain[0] > 45 ? 10 : 5;
  const yTicks: number[] = [];
  for (
    let v = Math.ceil(domain[0] / tickStep) * tickStep;
    v <= domain[1];
    v += tickStep
  ) {
    yTicks.push(v);
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data} margin={{ top: 16, right: 18, bottom: 6, left: 0 }}>
        {/* Night is an annotation, not a series — it sits behind everything. */}
        <ReferenceArea x1={0} x2={sunrise} fill={CHART.nightFill} fillOpacity={1} stroke="none" />
        <ReferenceArea x1={sunset} x2={23} fill={CHART.nightFill} fillOpacity={1} stroke="none" />
        <ReferenceArea
          y1={comfortMin}
          y2={comfortMax}
          fill={CHART.comfortFill}
          fillOpacity={1}
          stroke={CHART.comfortEdge}
          strokeWidth={1}
        />

        <CartesianGrid stroke={CHART.grid} strokeWidth={1} vertical={false} />
        <XAxis
          dataKey="hour"
          type="number"
          domain={[0, 23]}
          ticks={HOUR_TICKS}
          tickFormatter={(v: number) => clockLabel(v)}
          tick={AXIS_TICK}
          tickLine={false}
          axisLine={{ stroke: CHART.axis }}
          height={26}
        />
        <YAxis
          domain={domain}
          ticks={yTicks}
          tick={AXIS_TICK}
          tickLine={false}
          axisLine={false}
          width={44}
          tickFormatter={(v: number) => `${v}°`}
        />

        {markers.map((m) => (
          <ReferenceLine
            key={m.label}
            x={m.hour}
            stroke={CHART.annotation}
            strokeWidth={1}
            label={{
              value: m.label,
              position: 'top',
              fill: CHART.annotationText,
              fontSize: 10,
              offset: 6,
            }}
          />
        ))}

        {cursorHour !== undefined ? (
          <ReferenceLine x={cursorHour} stroke="#0E6A73" strokeWidth={1.5} />
        ) : null}

        <Tooltip
          content={<ChartTooltip unit=" °C" />}
          cursor={{ stroke: CHART.axis, strokeWidth: 1 }}
        />

        {series.map((s) => (
          <Line
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={s.name}
            stroke={s.color}
            strokeWidth={s.subdued ? 1.5 : 2}
            strokeOpacity={s.subdued ? 0.75 : 1}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 2, stroke: CHART.surface }}
            isAnimationActive={false}
          />
        ))}
      </ComposedChart>
    </ResponsiveContainer>
  );
}

/* ------------------------------------------------------------------ */
/* Heat-flow chart — gains against losses, in watts                    */
/* ------------------------------------------------------------------ */

export function HeatFlowChart({
  data,
  height = 170,
  sunrise,
  sunset,
}: {
  data: Array<{ hour: number; gain: number; loss: number }>;
  height?: number;
  sunrise: number;
  sunset: number;
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data} margin={{ top: 10, right: 18, bottom: 6, left: 0 }}>
        <ReferenceArea x1={0} x2={sunrise} fill={CHART.nightFill} fillOpacity={1} stroke="none" />
        <ReferenceArea x1={sunset} x2={23} fill={CHART.nightFill} fillOpacity={1} stroke="none" />
        <CartesianGrid stroke={CHART.grid} strokeWidth={1} vertical={false} />
        <XAxis
          dataKey="hour"
          type="number"
          domain={[0, 23]}
          ticks={HOUR_TICKS}
          tickFormatter={(v: number) => clockLabel(v)}
          tick={AXIS_TICK}
          tickLine={false}
          axisLine={{ stroke: CHART.axis }}
          height={26}
        />
        <YAxis
          tick={AXIS_TICK}
          tickLine={false}
          axisLine={false}
          width={44}
          tickFormatter={(v: number) => `${Math.round(v / 100) / 10}k`}
        />
        <ReferenceLine y={0} stroke={CHART.axis} strokeWidth={1} />
        <Tooltip content={<ChartTooltip unit=" W" decimals={0} />} cursor={{ stroke: CHART.axis, strokeWidth: 1 }} />
        <Area
          type="monotone"
          dataKey="gain"
          name="Heat gained"
          stroke="#eb6834"
          strokeWidth={2}
          fill="#eb6834"
          fillOpacity={0.1}
          isAnimationActive={false}
        />
        <Area
          type="monotone"
          dataKey="loss"
          name="Heat lost"
          stroke="#2a78d6"
          strokeWidth={2}
          fill="#2a78d6"
          fillOpacity={0.1}
          isAnimationActive={false}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

/* ------------------------------------------------------------------ */
/* Heat-loss breakdown                                                 */
/* ------------------------------------------------------------------ */

/**
 * One measure across five nominal categories, so every bar carries the same
 * hue and the dominant pathway is picked out by emphasis rather than by a
 * value ramp — colour here means "this is the bottleneck", not "this is big".
 */
export function LossBreakdown({ pathways }: { pathways: Pathway[] }) {
  const max = Math.max(...pathways.map((p) => p.share), 1);
  return (
    <ul className="space-y-3.5">
      {pathways.map((p, index) => {
        const dominant = index === 0;
        return (
          <li key={p.key}>
            <div className="flex items-baseline justify-between gap-3">
              <span
                className={`text-xs font-semibold ${dominant ? 'text-ink-900' : 'text-ink-600'}`}
              >
                {p.label}
                {dominant ? (
                  <span className="ml-2 rounded bg-cobalt-50 px-1.5 py-0.5 text-2xs font-semibold uppercase tracking-label text-cobalt-600">
                    Primary
                  </span>
                ) : null}
              </span>
              <span className="tabular shrink-0 text-xs font-semibold text-ink-900">
                {p.share.toFixed(0)}%
                <span className="ml-2 font-normal text-ink-400">{p.energy.toFixed(2)} kWh</span>
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-sm bg-canvas">
              <div
                className="h-full rounded-sm transition-all duration-300"
                style={{
                  width: `${Math.max(1.5, (p.share / max) * 100)}%`,
                  background: dominant ? '#2a78d6' : MUTED_MARK,
                }}
              />
            </div>
            <p className="mt-1 text-2xs text-ink-400">{p.detail}</p>
          </li>
        );
      })}
    </ul>
  );
}

/* ------------------------------------------------------------------ */
/* Design-space heatmap                                                */
/* ------------------------------------------------------------------ */

export function DesignSpaceHeatmap({
  space,
  metric,
  onSelect,
}: {
  space: DesignSpace;
  metric: DesignSpaceMetric;
  onSelect?: (insulationMm: number, openingPct: number) => void;
}) {
  const meta = METRIC_META[metric];
  const range = space.ranges[metric];
  // A "lower is better" metric is inverted so that dark always reads as good.
  const value = (v: number) => (meta.higherIsBetter ? v : range.max - (v - range.min));
  const bounds = { min: value(meta.higherIsBetter ? range.min : range.max), max: value(meta.higherIsBetter ? range.max : range.min) };

  const rows = [...space.openingAxis].reverse();

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[520px]">
        <div className="flex">
          <div className="relative w-7 shrink-0">
            <span className="label-xs absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-90 whitespace-nowrap">
              Opening %
            </span>
          </div>
          <div className="flex-1">
            {rows.map((opening) => (
              <div key={opening} className="flex items-stretch gap-1 pb-1">
                <span className="tabular w-9 shrink-0 self-center text-right text-2xs font-semibold text-ink-500">
                  {opening}%
                </span>
                <div
                  className="grid flex-1 gap-1"
                  style={{ gridTemplateColumns: `repeat(${space.insulationAxis.length}, minmax(0, 1fr))` }}
                >
                  {space.insulationAxis.map((insulation) => {
                    const cell = space.cells.find(
                      (c) => c.insulationMm === insulation && c.openingPct === opening
                    );
                    if (!cell) return <span key={insulation} />;
                    const raw = cell[metric];
                    const shade = rampColor(value(raw), bounds.min, bounds.max);
                    const ink = rampInk(value(raw), bounds.min, bounds.max);
                    const isBest =
                      cell.insulationMm === space.best.insulationMm &&
                      cell.openingPct === space.best.openingPct;
                    return (
                      <button
                        key={insulation}
                        type="button"
                        onClick={() => onSelect?.(insulation, opening)}
                        title={`${insulation} mm insulation · ${opening}% opening — ${meta.format(raw)} ${meta.unit}`}
                        className={`tabular relative flex h-11 items-center justify-center rounded-sm text-2xs font-semibold transition-transform hover:z-10 hover:scale-[1.06] ${
                          isBest ? 'ring-2 ring-ember-500 ring-offset-1 ring-offset-white' : ''
                        } ${cell.isCurrent ? 'outline outline-2 outline-offset-1 outline-ink-900' : ''}`}
                        style={{ background: shade, color: ink }}
                      >
                        {meta.format(raw)}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            <div
              className="ml-10 grid gap-1 pt-1.5"
              style={{ gridTemplateColumns: `repeat(${space.insulationAxis.length}, minmax(0, 1fr))` }}
            >
              {space.insulationAxis.map((insulation) => (
                <span key={insulation} className="tabular text-center text-2xs text-ink-400">
                  {insulation}
                </span>
              ))}
            </div>
            <p className="label-xs ml-10 pt-2 text-center">Envelope insulation (mm)</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function HeatmapScale({ metric, min, max }: { metric: DesignSpaceMetric; min: number; max: number }) {
  const meta = METRIC_META[metric];
  return (
    <div className="flex items-center gap-3">
      <span className="tabular text-2xs text-ink-400">
        {meta.format(meta.higherIsBetter ? min : max)}
      </span>
      <div className="flex h-2.5 w-32 overflow-hidden rounded-sm">
        {SEQUENTIAL_BLUE.map((c) => (
          <span key={c} className="flex-1" style={{ background: c }} />
        ))}
      </div>
      <span className="tabular text-2xs text-ink-400">
        {meta.format(meta.higherIsBetter ? max : min)} {meta.unit}
      </span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Table view — the accessibility fallback for every chart             */
/* ------------------------------------------------------------------ */

export function DataTableToggle({
  columns,
  rows,
  label = 'Show hourly data table',
}: {
  columns: string[];
  rows: Array<Array<string | number>>;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="no-print">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 text-2xs font-semibold text-ink-500 transition-colors hover:text-teal-700"
      >
        <Table2 size={13} strokeWidth={2} />
        {open ? 'Hide data table' : label}
      </button>
      {open ? (
        <div className="mt-3 max-h-72 overflow-auto rounded border border-hairline">
          <table className="w-full border-collapse text-left">
            <thead className="sticky top-0 bg-canvas">
              <tr>
                {columns.map((c) => (
                  <th
                    key={c}
                    scope="col"
                    className="label-xs whitespace-nowrap border-b border-hairline px-3 py-2"
                  >
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i} className="border-b border-hairline last:border-0">
                  {row.map((cell, j) => (
                    <td
                      key={j}
                      className={`tabular whitespace-nowrap px-3 py-1.5 text-xs ${
                        j === 0 ? 'font-semibold text-ink-700' : 'text-ink-600'
                      }`}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
