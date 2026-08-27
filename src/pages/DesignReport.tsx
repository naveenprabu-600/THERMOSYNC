import { useMemo } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import { useSimulation } from '../state/SimulationContext';
import { getRoofMaterial, getWallMaterial } from '../engine/materials';
import { dominantPathway, lossPathways, solarWindow } from '../engine/thermalAnalysis';
import { generateInsights } from '../engine/insights';
import { buildCsv, buildReportHtml, downloadFile } from '../engine/exportReport';
import {
  BandLegendItem,
  ChartLegend,
  LossBreakdown,
  TemperatureChart,
  type TempSeries,
} from '../components/charts';
import { InsightCard } from '../components/InsightCard';
import { ModelAssumptions } from '../components/ModelAssumptions';
import { RequireSimulation } from '../components/RequireSimulation';
import { OrientationRose } from '../components/ShelterDiagram';
import { Button, Card, CardHeader, KeyValue, Note, PageHeader, SectionLabel } from '../components/ui';
import { CHART, SERIES } from '../theme';

export function DesignReport() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Step 08 — Deliver"
        title="Design Report"
        subtitle="The full specification, the simulated result, the diagnosis and the optimised alternative, in a form that can leave the room."
      />
      <RequireSimulation>
        <ReportBody />
      </RequireSimulation>
    </div>
  );
}

function ReportBody() {
  const { result, climate, optimization, optimizedApplied } = useSimulation();
  const { design, envelope, metrics } = result;

  const wall = getWallMaterial(design.wallMaterialId);
  const roof = getRoofMaterial(design.roofMaterialId);
  const dominant = useMemo(() => dominantPathway(result), [result]);
  const pathways = useMemo(() => lossPathways(result), [result]);
  const insights = useMemo(() => generateInsights(result, climate), [result, climate]);
  const sun = useMemo(() => solarWindow(climate), [climate]);

  const optimized = optimization?.optimized ?? null;

  const data = useMemo(
    () =>
      result.hours.map((h, i) => ({
        hour: h.hour,
        outdoor: Number(h.outdoor.toFixed(2)),
        indoor: Number(h.indoor.toFixed(2)),
        ...(optimized && !optimizedApplied
          ? { optimized: Number(optimized.hours[i].indoor.toFixed(2)) }
          : {}),
      })),
    [result, optimized, optimizedApplied]
  );

  const series: TempSeries[] = [
    { key: 'outdoor', name: 'Outdoor air', color: SERIES.outdoor, subdued: true },
    { key: 'indoor', name: 'Indoor (specified design)', color: SERIES.indoor },
    ...(optimized && !optimizedApplied
      ? [{ key: 'optimized', name: 'ThermoSync optimised', color: SERIES.optimized }]
      : []),
  ];

  const stamp = new Date().toISOString().slice(0, 10);

  return (
    <div className="print-root space-y-5">
      {/* --- Actions --------------------------------------------- */}
      <div className="no-print flex flex-wrap items-center gap-2">
        <Button variant="primary" icon={Printer} onClick={() => window.print()}>
          Print report
        </Button>
        <Button
          variant="secondary"
          icon={Download}
          onClick={() =>
            downloadFile(
              `thermosync-design-report-${stamp}.html`,
              buildReportHtml(result, climate, optimized),
              'text/html'
            )
          }
        >
          Download report
        </Button>
        <Button
          variant="ghost"
          icon={FileSpreadsheet}
          onClick={() =>
            downloadFile(`thermosync-hourly-${stamp}.csv`, buildCsv(result), 'text/csv')
          }
        >
          Export hourly CSV
        </Button>
        <Note className="ml-auto">
          Print uses the browser's own PDF export. The downloaded report is a standalone HTML file.
        </Note>
      </div>

      {/* --- Masthead -------------------------------------------- */}
      <Card className="print-block">
        <div className="flex flex-wrap items-start justify-between gap-4 px-6 py-5">
          <div>
            <SectionLabel>ThermoSync Design Report</SectionLabel>
            <h2 className="mt-2 text-xl font-semibold tracking-tight text-ink-900">
              Passive shelter, {climate.region}
            </h2>
            <p className="mt-1 text-xs text-ink-500">
              {climate.name} · {climate.season} · {climate.latitude.toFixed(2)}°N at{' '}
              {climate.altitude.toLocaleString()} m
            </p>
            <p className="mt-0.5 text-2xs text-ink-400">
              Generated {new Date().toLocaleDateString()} · Prototype v1.0 · Simplified transient
              energy-balance model
            </p>
          </div>
          <OrientationRose
            orientation={design.orientation}
            openingOrientation={design.openingOrientation}
            size={84}
          />
        </div>
      </Card>

      {/* --- Specification --------------------------------------- */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="print-block">
          <CardHeader title="Shelter specification" />
          <div className="px-5 py-3">
            <dl className="divide-y divide-hairline">
              <KeyValue
                label="Dimensions (L × W × H)"
                value={`${design.length} × ${design.width} × ${design.height} m`}
              />
              <KeyValue label="Floor area" value={`${envelope.floorArea.toFixed(1)} m²`} />
              <KeyValue label="Volume" value={`${envelope.volume.toFixed(1)} m³`} />
              <KeyValue label="Orientation (long façade)" value={design.orientation} />
              <KeyValue label="Wall construction" value={wall.name} hint={`${(wall.thickness * 1000).toFixed(0)} mm`} />
              <KeyValue label="Roof construction" value={roof.name} hint={`${(roof.thickness * 1000).toFixed(0)} mm`} />
              <KeyValue label="Wall insulation" value={`${design.wallInsulationMm} mm`} />
              <KeyValue label="Roof insulation" value={`${design.roofInsulationMm} mm`} />
              <KeyValue
                label="Opening ratio"
                value={`${design.openingPct}%`}
                hint={`${envelope.openingArea.toFixed(2)} m²`}
              />
              <KeyValue label="Aperture façade" value={design.openingOrientation} />
              <KeyValue label="Thermal mass" value={design.thermalMass} />
              <KeyValue label="Solar absorptivity" value={`α ${design.solarAbsorptivity.toFixed(2)}`} />
            </dl>
          </div>
        </Card>

        <Card className="print-block">
          <CardHeader title="Simulated result" />
          <div className="px-5 py-3">
            <dl className="divide-y divide-hairline">
              <KeyValue
                label="Comfort hours"
                value={`${metrics.comfortHours.toFixed(1)} h / 24 h`}
                hint={`band ${result.comfortMin}–${result.comfortMax} °C`}
              />
              <KeyValue label="Minimum indoor temperature" value={`${metrics.minIndoor.toFixed(1)} °C`} />
              <KeyValue label="Maximum indoor temperature" value={`${metrics.maxIndoor.toFixed(1)} °C`} />
              <KeyValue label="Mean indoor temperature" value={`${metrics.meanIndoor.toFixed(1)} °C`} />
              <KeyValue
                label="Mean indoor–outdoor uplift"
                value={`${metrics.meanUplift.toFixed(1)} K`}
              />
              <KeyValue label="Estimated solar gain" value={`${metrics.solarGainKWh.toFixed(2)} kWh/day`} />
              <KeyValue label="Daily envelope loss" value={`${metrics.totalLossKWh.toFixed(2)} kWh/day`} />
              <KeyValue label="Envelope conductance" value={`${envelope.uaTotal.toFixed(1)} W/K`} />
              <KeyValue label="Time constant" value={`${envelope.timeConstant.toFixed(1)} h`} />
              <KeyValue label="Night retention" value={`${metrics.nightRetentionPct.toFixed(0)}%`} />
              <KeyValue
                label="Dominant heat loss"
                value={dominant.label}
                hint={`${dominant.share.toFixed(0)}%`}
              />
              <KeyValue label="Daylight window" value={`${sun.dayLength.toFixed(1)} h`} />
            </dl>
          </div>
        </Card>
      </div>

      {/* --- Chart ----------------------------------------------- */}
      <Card className="print-block">
        <CardHeader
          title="24-hour thermal response"
          subtitle={
            optimized && !optimizedApplied
              ? 'Specified design against the optimised alternative.'
              : 'Specified design on the site design day.'
          }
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
            markers={[{ hour: Math.round(sun.sunset), label: 'Sunset' }]}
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

      {/* --- Breakdown + optimised ------------------------------- */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="print-block">
          <CardHeader title="Heat-loss breakdown" />
          <div className="px-5 py-4">
            <LossBreakdown pathways={pathways} />
          </div>
        </Card>

        <Card className="print-block">
          <CardHeader
            title="Optimised design"
            subtitle={
              optimized
                ? optimizedApplied
                  ? 'This report already describes the optimised configuration.'
                  : 'Result of the deterministic design search.'
                : undefined
            }
          />
          {optimized ? (
            <div className="px-5 py-3">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr>
                    <th scope="col" className="label-xs pb-2">Parameter</th>
                    <th scope="col" className="label-xs pb-2 text-right">Specified</th>
                    <th scope="col" className="label-xs pb-2 text-right">Optimised</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ['Wall construction', wall.name, getWallMaterial(optimized.design.wallMaterialId).name],
                    ['Roof construction', roof.name, getRoofMaterial(optimized.design.roofMaterialId).name],
                    ['Wall insulation', `${design.wallInsulationMm} mm`, `${optimized.design.wallInsulationMm} mm`],
                    ['Roof insulation', `${design.roofInsulationMm} mm`, `${optimized.design.roofInsulationMm} mm`],
                    ['Opening ratio', `${design.openingPct}%`, `${optimized.design.openingPct}%`],
                    ['Aperture façade', design.openingOrientation, optimized.design.openingOrientation],
                    ['Orientation', design.orientation, optimized.design.orientation],
                    ['Thermal mass', design.thermalMass, optimized.design.thermalMass],
                    ['Comfort hours', `${metrics.comfortHours.toFixed(1)} h`, `${optimized.metrics.comfortHours.toFixed(1)} h`],
                    ['Minimum indoor', `${metrics.minIndoor.toFixed(1)} °C`, `${optimized.metrics.minIndoor.toFixed(1)} °C`],
                    ['Envelope conductance', `${envelope.uaTotal.toFixed(1)} W/K`, `${optimized.envelope.uaTotal.toFixed(1)} W/K`],
                  ].map(([label, before, after]) => (
                    <tr key={label} className="border-t border-hairline">
                      <td className="py-1.5 text-xs text-ink-500">{label}</td>
                      <td className="tabular py-1.5 text-right text-xs text-ink-500">{before}</td>
                      <td
                        className={`tabular py-1.5 text-right text-xs font-semibold ${
                          before === after ? 'text-ink-400' : 'text-teal-700'
                        }`}
                      >
                        {after}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="px-5 py-6">
              <p className="text-xs leading-relaxed text-ink-500">
                No optimisation has been run for this design. Open the Optimizer to generate an
                optimised alternative; it will then appear in this report and in the exported file.
              </p>
            </div>
          )}
        </Card>
      </div>

      {/* --- Insights -------------------------------------------- */}
      <section className="space-y-3">
        <SectionLabel>Engineering findings</SectionLabel>
        <div className="grid gap-3 md:grid-cols-2">
          {insights.map((insight) => (
            <InsightCard key={insight.id} insight={insight} />
          ))}
        </div>
      </section>

      <div className="print-page-break">
        <ModelAssumptions result={result} />
      </div>
    </div>
  );
}
