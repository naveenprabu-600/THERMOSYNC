import { useMemo, useState } from 'react';
import { Check, Grid3x3, Info } from 'lucide-react';
import { useSimulation } from '../state/SimulationContext';
import { METRIC_META, sweepDesignSpace, type DesignSpaceMetric } from '../engine/designSpace';
import { DesignSpaceHeatmap, HeatmapScale } from '../components/charts';
import { RequireSimulation } from '../components/RequireSimulation';
import { SegmentedControl } from '../components/controls';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  KeyValue,
  Note,
  PageHeader,
  SectionLabel,
} from '../components/ui';

export function DesignSpace() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Step 07 — Explore"
        title="Thermal Design Space"
        subtitle="Explore combinations of insulation and openings before construction. Every cell is a complete 24-hour simulation of the current design with those two variables substituted."
      />
      <RequireSimulation>
        <DesignSpaceBody />
      </RequireSimulation>
    </div>
  );
}

function DesignSpaceBody() {
  const { design, climate, updateDesign } = useSimulation();
  const [metric, setMetric] = useState<DesignSpaceMetric>('comfortHours');

  const space = useMemo(() => sweepDesignSpace(design, climate), [design, climate]);
  const meta = METRIC_META[metric];
  const range = space.ranges[metric];

  const applyCell = (insulationMm: number, openingPct: number) =>
    updateDesign({
      wallInsulationMm: insulationMm,
      roofInsulationMm: insulationMm,
      openingPct,
    });

  const currentCell = space.cells.find((c) => c.isCurrent);

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="px-4 py-3.5">
          <SectionLabel>Configurations simulated</SectionLabel>
          <p className="tabular mt-2 text-xl font-semibold tracking-tight text-ink-900">
            {space.evaluated}
          </p>
          <p className="mt-1 text-2xs text-ink-400">
            {space.insulationAxis.length} insulation × {space.openingAxis.length} opening steps
          </p>
        </Card>
        <Card className="px-4 py-3.5">
          <SectionLabel>Best comfort result</SectionLabel>
          <p className="tabular mt-2 text-xl font-semibold tracking-tight text-ink-900">
            {space.best.comfortHours.toFixed(1)} h
          </p>
          <p className="tabular mt-1 text-2xs text-ink-400">
            at {space.best.insulationMm} mm and {space.best.openingPct}% opening
          </p>
        </Card>
        <Card className="px-4 py-3.5">
          <SectionLabel>Feasible region</SectionLabel>
          <p className="tabular mt-2 text-xl font-semibold tracking-tight text-ink-900">
            {space.feasible}
            <span className="ml-1 text-xs font-medium text-ink-400">
              / {space.evaluated} cells
            </span>
          </p>
          <p className="mt-1 text-2xs text-ink-400">
            Within 0.5 h of the best result — the build tolerance
          </p>
        </Card>
        <Card className="px-4 py-3.5">
          <SectionLabel>Current design sits at</SectionLabel>
          <p className="tabular mt-2 text-xl font-semibold tracking-tight text-ink-900">
            {currentCell ? `${currentCell.comfortHours.toFixed(1)} h` : '—'}
          </p>
          <p className="tabular mt-1 text-2xs text-ink-400">
            {Math.round((design.wallInsulationMm + design.roofInsulationMm) / 2)} mm mean insulation
            · {design.openingPct}% opening
          </p>
        </Card>
      </div>

      <Card>
        <CardHeader
          icon={Grid3x3}
          title="Design space map"
          subtitle="Insulation is applied to walls and roof together so the axis stays one-dimensional. Click any cell to load it into the design."
          action={
            <div className="w-64">
              <SegmentedControl
                label="Metric"
                value={metric}
                onChange={setMetric}
                options={[
                  { value: 'comfortHours', label: 'Comfort' },
                  { value: 'minIndoor', label: 'Min temp' },
                  { value: 'totalLossKWh', label: 'Loss' },
                ]}
              />
            </div>
          }
        />
        <div className="px-5 py-5">
          <DesignSpaceHeatmap space={space} metric={metric} onSelect={applyCell} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-hairline px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-5">
            <HeatmapScale metric={metric} min={range.min} max={range.max} />
            <span className="flex items-center gap-2 text-2xs text-ink-500">
              <span aria-hidden="true" className="h-3 w-3 rounded-sm ring-2 ring-ember-500" />
              Recommended point
            </span>
            <span className="flex items-center gap-2 text-2xs text-ink-500">
              <span aria-hidden="true" className="h-3 w-3 rounded-sm outline outline-2 outline-ink-900" />
              Current design
            </span>
          </div>
          <Badge tone="neutral">
            {meta.label} · {meta.unit}
          </Badge>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            icon={Info}
            title="Reading this map"
            subtitle="The shape of the surface says more than its maximum."
          />
          <div className="space-y-3 px-5 py-4 text-xs leading-relaxed text-ink-600">
            <p>
              Insulation and aperture are not independent levers. Moving right along the insulation
              axis lowers the envelope conductance, so heat collected during the day survives
              longer into the night. Moving up the opening axis raises both the solar aperture{' '}
              <em>and</em> the loss — glazing is the least resistant element in the envelope and
              also the only one that lets energy in.
            </p>
            <p>
              That is why the good region is a ridge rather than a corner. With too little
              insulation, extra glazing loses more overnight than it collects by day. With plenty
              of insulation, extra glazing eventually pushes the interior above{' '}
              {space.cells[0] ? METRIC_META.comfortHours.label.toLowerCase() : 'comfort'} into
              midday overheating, and comfort hours fall again — visible as the colour cooling off
              at the top-right of the map once the envelope is strong.
            </p>
            <p className="text-ink-500">
              For a builder, the width of the plateau matters more than its peak: it is the
              tolerance available when the specified insulation is not what actually arrives on
              site.
            </p>
          </div>
        </Card>

        <Card>
          <CardHeader title="Recommended point" subtitle="Best comfort, then the largest resilience margin, then the least material." />
          <div className="px-5 py-3">
            <dl className="divide-y divide-hairline">
              <KeyValue label="Envelope insulation" value={`${space.best.insulationMm} mm`} />
              <KeyValue label="Opening ratio" value={`${space.best.openingPct}%`} />
              <KeyValue label="Comfort hours" value={`${space.best.comfortHours.toFixed(1)} h`} />
              <KeyValue label="Minimum indoor" value={`${space.best.minIndoor.toFixed(1)} °C`} />
              <KeyValue label="Maximum indoor" value={`${space.best.maxIndoor.toFixed(1)} °C`} />
              <KeyValue label="Daily loss" value={`${space.best.totalLossKWh.toFixed(1)} kWh`} />
            </dl>
          </div>
          <div className="border-t border-hairline px-5 py-4">
            <Button
              variant="primary"
              icon={Check}
              className="w-full"
              onClick={() => applyCell(space.best.insulationMm, space.best.openingPct)}
            >
              Load this point
            </Button>
            <Note className="mt-2.5">
              This sweep varies only two parameters. The Optimizer searches construction,
              orientation and thermal mass as well.
            </Note>
          </div>
        </Card>
      </div>
    </div>
  );
}
