import { useMemo } from 'react';
import { ArrowRight, Clock, Flame, Snowflake, Sun, Thermometer } from 'lucide-react';
import { useSimulation } from '../state/SimulationContext';
import { peakSolarHour, solarWindow } from '../engine/thermalAnalysis';
import {
  BandLegendItem,
  ChartLegend,
  DataTableToggle,
  HeatFlowChart,
  TemperatureChart,
  type TempSeries,
} from '../components/charts';
import { MetricCard, MetricGrid } from '../components/MetricCard';
import { ModelAssumptions } from '../components/ModelAssumptions';
import { RequireSimulation } from '../components/RequireSimulation';
import { ShelterDiagram } from '../components/ShelterDiagram';
import { PlaybackBar, usePlayback } from '../components/Playback';
import { Button, Card, CardHeader, Note, PageHeader } from '../components/ui';
import { CHART, SERIES } from '../theme';

export function Simulation() {
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Step 03 — Simulate"
        title="24-Hour Thermal Simulation"
        subtitle="Indoor temperature resolved against the outdoor design day, with the target habitability band and the daylight window marked."
      />
      <RequireSimulation>
        <SimulationBody />
      </RequireSimulation>
    </div>
  );
}

function SimulationBody() {
  const { result, climate, setPage } = useSimulation();
  const { metrics } = result;
  const playback = usePlayback(14);

  const sun = useMemo(() => solarWindow(climate), [climate]);
  const peakHour = useMemo(() => peakSolarHour(result), [result]);

  const data = useMemo(
    () =>
      result.hours.map((h) => ({
        hour: h.hour,
        outdoor: Number(h.outdoor.toFixed(2)),
        indoor: Number(h.indoor.toFixed(2)),
      })),
    [result]
  );

  const flowData = useMemo(
    () =>
      result.hours.map((h) => ({
        hour: h.hour,
        gain: Math.round(h.solarGain + h.internalGain),
        loss: Math.round(
          h.wallLoss + h.roofLoss + h.openingLoss + h.infiltrationLoss + h.groundLoss
        ),
      })),
    [result]
  );

  const series: TempSeries[] = [
    { key: 'outdoor', name: 'Outdoor air', color: SERIES.outdoor },
    { key: 'indoor', name: 'Indoor (current design)', color: SERIES.indoor },
  ];

  const tableRows = result.hours.map((h) => [
    `${String(h.hour).padStart(2, '0')}:00`,
    h.outdoor.toFixed(1),
    h.indoor.toFixed(1),
    Math.round(h.irradiance),
    Math.round(h.solarGain),
    Math.round(h.wallLoss + h.roofLoss + h.openingLoss + h.infiltrationLoss + h.groundLoss),
  ]);

  return (
    <div className="space-y-6">
      <MetricGrid columns={5}>
        <MetricCard
          label="Comfort hours"
          value={metrics.comfortHours.toFixed(1)}
          unit="h"
          icon={Clock}
          emphasis
          hint={`Inside ${result.comfortMin}–${result.comfortMax} °C, resolved to the 5-minute step`}
        />
        <MetricCard
          label="Minimum indoor"
          value={metrics.minIndoor.toFixed(1)}
          unit="°C"
          icon={Snowflake}
          hint={`Outdoor minimum ${metrics.minOutdoor.toFixed(1)} °C — an uplift of ${(metrics.minIndoor - metrics.minOutdoor).toFixed(1)} K`}
        />
        <MetricCard
          label="Maximum indoor"
          value={metrics.maxIndoor.toFixed(1)}
          unit="°C"
          icon={Flame}
          hint={`Indoor swing ${metrics.indoorSwing.toFixed(1)} K against ${metrics.outdoorSwing.toFixed(1)} K outdoors`}
        />
        <MetricCard
          label="Peak solar gain"
          value={(metrics.peakSolarGainW / 1000).toFixed(2)}
          unit="kW"
          icon={Sun}
          hint={`${metrics.solarGainKWh.toFixed(1)} kWh collected over the day, peaking at ${String(peakHour).padStart(2, '0')}:00`}
        />
        <MetricCard
          label="Night heat retention"
          value={metrics.nightRetentionPct.toFixed(0)}
          unit="%"
          icon={Thermometer}
          hint="Share of the day's peak uplift still present at the coldest hour"
        />
      </MetricGrid>

      <Card>
        <CardHeader
          title="Indoor and outdoor temperature over 24 hours"
          subtitle={`${climate.name} · ${climate.region}. Shaded hours are before sunrise and after sunset.`}
          action={
            <Button variant="ghost" icon={ArrowRight} iconRight onClick={() => setPage('autopsy')}>
              Diagnose
            </Button>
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
            height={330}
            markers={[
              { hour: Math.round(sun.sunset), label: 'Sunset' },
              { hour: peakHour, label: 'Peak solar gain' },
            ]}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 pb-4 pt-1">
          <ChartLegend
            series={series}
            extra={
              <>
                <BandLegendItem
                  label={`Habitability band ${result.comfortMin}–${result.comfortMax} °C`}
                  fill={CHART.comfortFill}
                  edge={CHART.comfortEdge}
                />
                <BandLegendItem label="Night" fill={CHART.nightFill} edge={CHART.grid} />
              </>
            }
          />
          <DataTableToggle
            columns={['Hour', 'Outdoor °C', 'Indoor °C', 'GHI W/m²', 'Gain W', 'Loss W']}
            rows={tableRows}
          />
        </div>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,460px)]">
        <Card>
          <CardHeader
            title="Heat gained against heat lost"
            subtitle="Instantaneous rates in watts. Where the two curves cross, the shelter stops charging and starts discharging."
          />
          <div className="px-2 pt-3">
            <HeatFlowChart data={flowData} sunrise={sun.sunrise} sunset={sun.sunset} height={190} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 pb-4 pt-1">
            <ChartLegend
              series={[
                { key: 'gain', name: 'Heat gained (solar + internal)', color: SERIES.indoor },
                { key: 'loss', name: 'Heat lost (envelope + air)', color: SERIES.outdoor },
              ]}
            />
            <Note>
              Total over the day — {metrics.solarGainKWh.toFixed(1)} kWh in,{' '}
              {metrics.totalLossKWh.toFixed(1)} kWh out.
            </Note>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="24-hour playback"
            subtitle="Scrub the day and watch the section respond."
          />
          <div className="px-3 pt-3">
            <ShelterDiagram result={result} hour={playback.hour} />
          </div>
          <div className="border-t border-hairline px-5 py-4">
            <PlaybackBar
              result={result}
              hour={playback.hour}
              onHour={playback.setHour}
              playing={playback.playing}
              onPlaying={playback.setPlaying}
            />
          </div>
        </Card>
      </div>

      <ModelAssumptions result={result} />
    </div>
  );
}
