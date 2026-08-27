import { Box, CloudSun, Layers, Loader2, MapPin, Play, RotateCcw, Sun } from 'lucide-react';
import { useSimulation } from '../state/SimulationContext';
import { CLIMATE_OPTIONS, dailySolarEnergy, meanAmbient } from '../engine/climateData';
import { GEOMETRY_LIMITS } from '../engine/designs';
import {
  ROOF_MATERIALS,
  THERMAL_MASS_NOTE,
  WALL_MATERIALS,
  getRoofMaterial,
  getWallMaterial,
} from '../engine/materials';
import type { Orientation, ThermalMassLevel } from '../engine/types';
import {
  ControlGroup,
  NumberStepper,
  OrientationPicker,
  SegmentedControl,
  SelectField,
  SliderField,
} from '../components/controls';
import { Badge, Button, Card, CardHeader, KeyValue, Note, PageHeader, SectionLabel } from '../components/ui';
import { ShelterDiagram, OrientationRose } from '../components/ShelterDiagram';
import { PlaybackBar, usePlayback } from '../components/Playback';

export function DesignLab() {
  const {
    design,
    climate,
    overrides,
    result,
    updateDesign,
    setClimateId,
    updateOverrides,
    resetClimate,
    resetDesign,
    runSimulation,
    isRunning,
  } = useSimulation();

  const playback = usePlayback(14);
  const wall = getWallMaterial(design.wallMaterialId);
  const roof = getRoofMaterial(design.roofMaterialId);
  const { envelope, metrics } = result;

  const isCustomClimate = design.climateId === 'custom';

  /** Any climate edit implicitly switches the profile to "custom". */
  const editClimate = (patch: Parameters<typeof updateOverrides>[0]) => {
    if (!isCustomClimate) setClimateId('custom');
    updateOverrides(patch);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Step 02 — Configure"
        title="Area-Specific Design Lab"
        subtitle="Configure the shelter and simulate its thermal behaviour. Every control below feeds the same energy-balance model that drives the rest of the application."
        action={
          <Button variant="ghost" icon={RotateCcw} onClick={resetDesign}>
            Reset design
          </Button>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
        {/* ============================ INPUTS ============================ */}
        <div className="space-y-4">
          {/* Location & climate */}
          <Card>
            <CardHeader icon={MapPin} title="Location & climate" subtitle="Hourly design-day profile for the site." />
            <div className="space-y-5 px-5 py-4">
              <SelectField
                label="Location"
                value={design.climateId}
                onChange={setClimateId}
                options={CLIMATE_OPTIONS.map((o) => ({ value: o.id, label: o.label, sub: o.sub }))}
              />

              <div className="grid grid-cols-2 gap-x-6 rounded border border-hairline bg-canvas px-3 py-2">
                <KeyValue label="Mean ambient" value={`${meanAmbient(climate).toFixed(1)} °C`} />
                <KeyValue label="Range" value={`${Math.min(...climate.ambient).toFixed(1)} … ${Math.max(...climate.ambient).toFixed(1)}`} />
                <KeyValue label="Daily solar" value={`${dailySolarEnergy(climate).toFixed(2)} kWh/m²`} />
                <KeyValue label="Sunshine" value={`${climate.sunshineHours.toFixed(1)} h`} />
              </div>

              <SliderField
                label="Ambient temperature shift"
                value={overrides.tempShift}
                min={-12}
                max={12}
                step={0.5}
                onChange={(v) => editClimate({ tempShift: v })}
                format={(v) => `${v > 0 ? '+' : ''}${v.toFixed(1)} K`}
              />
              <SliderField
                label="Diurnal swing"
                value={overrides.swingScale}
                min={0.4}
                max={1.6}
                step={0.05}
                onChange={(v) => editClimate({ swingScale: v })}
                format={(v) => `${(v * 100).toFixed(0)}%`}
              />
              <SliderField
                label="Solar radiation"
                value={overrides.solarScale}
                min={0.3}
                max={1.3}
                step={0.05}
                onChange={(v) => editClimate({ solarScale: v })}
                format={(v) => `${(v * 100).toFixed(0)}%`}
              />
              <SliderField
                label="Wind speed"
                value={overrides.windSpeed}
                min={0}
                max={12}
                step={0.5}
                onChange={(v) => editClimate({ windSpeed: v })}
                format={(v) => `${v.toFixed(1)} m/s`}
                hint="Drives the wind-exposure term in the infiltration rate."
              />

              <Button
                variant={isCustomClimate ? 'primary' : 'secondary'}
                icon={CloudSun}
                onClick={resetClimate}
                disabled={!isCustomClimate}
                className="w-full"
              >
                Use Ladakh Winter Profile
              </Button>
            </div>
          </Card>

          {/* Geometry */}
          <Card>
            <CardHeader icon={Box} title="Shelter geometry" subtitle="Internal dimensions and the direction the long façade faces." />
            <div className="space-y-5 px-5 py-4">
              <div className="grid grid-cols-3 gap-2">
                <NumberStepper
                  label="Length"
                  value={design.length}
                  {...GEOMETRY_LIMITS.length}
                  unit="m"
                  onChange={(v) => updateDesign({ length: v })}
                />
                <NumberStepper
                  label="Width"
                  value={design.width}
                  {...GEOMETRY_LIMITS.width}
                  unit="m"
                  onChange={(v) => updateDesign({ width: v })}
                />
                <NumberStepper
                  label="Height"
                  value={design.height}
                  {...GEOMETRY_LIMITS.height}
                  unit="m"
                  onChange={(v) => updateDesign({ height: v })}
                />
              </div>

              <div className="grid grid-cols-[1fr_auto] items-start gap-4">
                <OrientationPicker
                  label="Orientation (long façade)"
                  value={design.orientation}
                  onChange={(v: Orientation) => updateDesign({ orientation: v })}
                  hint="Sets which elevation carries the length × height area."
                />
                <div className="pt-6">
                  <OrientationRose
                    orientation={design.orientation}
                    openingOrientation={design.openingOrientation}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-x-6 rounded border border-hairline bg-canvas px-3 py-2">
                <KeyValue label="Floor area" value={`${envelope.floorArea.toFixed(1)} m²`} />
                <KeyValue label="Volume" value={`${envelope.volume.toFixed(1)} m³`} />
                <KeyValue label="Gross wall" value={`${envelope.grossWallArea.toFixed(1)} m²`} />
                <KeyValue label="Glazed" value={`${envelope.openingArea.toFixed(2)} m²`} />
              </div>
            </div>
          </Card>

          {/* Construction */}
          <Card>
            <CardHeader icon={Layers} title="Construction & fabric" subtitle="Material properties come from the built-in database and drive the U-values directly." />
            <div className="space-y-5 px-5 py-4">
              <div className="space-y-2">
                <SelectField
                  label="Wall material"
                  value={design.wallMaterialId}
                  onChange={(v) => updateDesign({ wallMaterialId: v })}
                  options={WALL_MATERIALS.map((m) => ({ value: m.id, label: m.name, sub: m.note }))}
                />
                <MaterialFacts
                  conductivity={wall.conductivity}
                  density={wall.density}
                  heatCapacity={wall.heatCapacity}
                  thickness={wall.thickness}
                  uValue={envelope.uWall}
                />
              </div>

              <SliderField
                label="Wall insulation"
                value={design.wallInsulationMm}
                {...GEOMETRY_LIMITS.wallInsulationMm}
                onChange={(v) => updateDesign({ wallInsulationMm: v })}
                format={(v) => `${v} mm`}
                hint={`Half of this thickness is also modelled beneath the floor slab (U ${envelope.uFloor.toFixed(2)} W/m²·K).`}
              />

              <div className="space-y-2">
                <SelectField
                  label="Roof material"
                  value={design.roofMaterialId}
                  onChange={(v) => updateDesign({ roofMaterialId: v })}
                  options={ROOF_MATERIALS.map((m) => ({ value: m.id, label: m.name, sub: m.note }))}
                />
                <MaterialFacts
                  conductivity={roof.conductivity}
                  density={roof.density}
                  heatCapacity={roof.heatCapacity}
                  thickness={roof.thickness}
                  uValue={envelope.uRoof}
                />
              </div>

              <SliderField
                label="Roof insulation"
                value={design.roofInsulationMm}
                {...GEOMETRY_LIMITS.roofInsulationMm}
                onChange={(v) => updateDesign({ roofInsulationMm: v })}
                format={(v) => `${v} mm`}
              />
            </div>
          </Card>

          {/* Openings, mass, absorptivity */}
          <Card>
            <CardHeader icon={Sun} title="Openings, storage & surface" subtitle="The three levers that decide how much solar energy is collected and how long it stays." />
            <div className="space-y-5 px-5 py-4">
              <SliderField
                label="Opening percentage"
                value={design.openingPct}
                {...GEOMETRY_LIMITS.openingPct}
                onChange={(v) => updateDesign({ openingPct: v })}
                format={(v) => `${v}%`}
                hint={`${envelope.openingArea.toFixed(2)} m² of glazing across the envelope. No single façade may exceed 50% glazed.`}
              />

              <OrientationPicker
                label="Opening / aperture façade"
                value={design.openingOrientation}
                onChange={(v: Orientation) => updateDesign({ openingOrientation: v })}
                hint="70% of the glazing goes on this façade; the rest is spread over the others."
              />

              <ControlGroup label="Thermal mass" hint={`τ ${envelope.timeConstant.toFixed(1)} h`}>
                <SegmentedControl
                  label="Thermal mass"
                  value={design.thermalMass}
                  onChange={(v: ThermalMassLevel) => updateDesign({ thermalMass: v })}
                  options={[
                    { value: 'Low', label: 'Low' },
                    { value: 'Medium', label: 'Medium' },
                    { value: 'High', label: 'High' },
                  ]}
                />
                <p className="text-2xs leading-relaxed text-ink-400">
                  {THERMAL_MASS_NOTE[design.thermalMass]}
                </p>
              </ControlGroup>

              <SliderField
                label="Solar absorptivity"
                value={design.solarAbsorptivity}
                {...GEOMETRY_LIMITS.solarAbsorptivity}
                onChange={(v) => updateDesign({ solarAbsorptivity: v })}
                format={(v) => `α ${v.toFixed(2)}`}
                hint={`Typical for ${wall.name.toLowerCase()}: α ${wall.absorptivity.toFixed(2)}. Higher values raise the sol-air temperature of the opaque envelope.`}
              />
            </div>
          </Card>

          <div className="sticky bottom-4 z-10">
            <Button
              variant="primary"
              icon={isRunning ? Loader2 : Play}
              onClick={() => runSimulation('simulation')}
              disabled={isRunning}
              className="w-full py-3 text-sm shadow-lift"
            >
              {isRunning ? 'Running thermal simulation…' : 'Run thermal simulation'}
            </Button>
          </div>
        </div>

        {/* ============================ PREVIEW ============================ */}
        <div className="space-y-4">
          <Card className="xl:sticky xl:top-4">
            <CardHeader
              title="Live shelter section"
              subtitle="The drawing is generated from the current design and the selected hour."
              action={
                <Badge tone={metrics.comfortHours >= 12 ? 'teal' : 'ember'}>
                  {metrics.comfortHours.toFixed(1)} h in band
                </Badge>
              }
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

          <Card>
            <CardHeader title="Current design summary" subtitle="Derived envelope properties, recomputed on every change." />
            <div className="grid gap-x-8 sm:grid-cols-2">
              <div className="px-5 py-3">
                <SectionLabel className="pb-1">Envelope</SectionLabel>
                <dl className="divide-y divide-hairline">
                  <KeyValue label="U wall" value={`${envelope.uWall.toFixed(2)} W/m²·K`} />
                  <KeyValue label="U roof" value={`${envelope.uRoof.toFixed(2)} W/m²·K`} />
                  <KeyValue label="U opening" value={`${envelope.uOpening.toFixed(2)} W/m²·K`} />
                  <KeyValue label="U floor" value={`${envelope.uFloor.toFixed(2)} W/m²·K`} />
                  <KeyValue label="UA total" value={`${envelope.uaTotal.toFixed(1)} W/K`} />
                </dl>
              </div>
              <div className="px-5 py-3">
                <SectionLabel className="pb-1">Response</SectionLabel>
                <dl className="divide-y divide-hairline">
                  <KeyValue label="Capacitance" value={`${(envelope.capacitance / 3.6e6).toFixed(2)} kWh/K`} />
                  <KeyValue label="Time constant" value={`${envelope.timeConstant.toFixed(1)} h`} />
                  <KeyValue label="Air changes" value={`${envelope.ach.toFixed(2)} /h`} />
                  <KeyValue label="Min indoor" value={`${metrics.minIndoor.toFixed(1)} °C`} />
                  <KeyValue label="Max indoor" value={`${metrics.maxIndoor.toFixed(1)} °C`} />
                </dl>
              </div>
            </div>
            <div className="border-t border-hairline px-5 py-3">
              <Note>
                Prototype thermal model — simplified energy-balance simulation. Values update live;
                the Run button commits this design to the analysis pages.
              </Note>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

function MaterialFacts({
  conductivity,
  density,
  heatCapacity,
  thickness,
  uValue,
}: {
  conductivity: number;
  density: number;
  heatCapacity: number;
  thickness: number;
  uValue: number;
}) {
  return (
    <dl className="grid grid-cols-2 gap-x-5 rounded border border-hairline bg-canvas px-3 py-1.5">
      <KeyValue label="λ" value={`${conductivity} W/m·K`} />
      <KeyValue label="ρ" value={`${density} kg/m³`} />
      <KeyValue label="c" value={`${heatCapacity} J/kg·K`} />
      <KeyValue label="Thickness" value={`${(thickness * 1000).toFixed(0)} mm`} />
      <div className="col-span-2 border-t border-hairline">
        <KeyValue label="Assembly U-value" value={`${uValue.toFixed(2)} W/m²·K`} />
      </div>
    </dl>
  );
}
