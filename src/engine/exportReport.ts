import { getRoofMaterial, getWallMaterial } from './materials';
import { dominantPathway, lossPathways } from './thermalAnalysis';
import { generateInsights } from './insights';
import type { ClimateProfile, SimulationResult } from './types';

/**
 * Standalone exports. The report is what leaves the building, so it has to
 * stand on its own without the application around it.
 */

const escape = (value: string): string =>
  value.replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string
  );

function row(label: string, value: string): string {
  return `<tr><th scope="row">${escape(label)}</th><td>${escape(value)}</td></tr>`;
}

export function buildReportHtml(
  result: SimulationResult,
  climate: ClimateProfile,
  optimized: SimulationResult | null
): string {
  const { design, envelope, metrics } = result;
  const wall = getWallMaterial(design.wallMaterialId);
  const roof = getRoofMaterial(design.roofMaterialId);
  const dominant = dominantPathway(result);
  const pathways = lossPathways(result);
  const insights = generateInsights(result, climate);
  const generated = new Date().toLocaleString();

  const optimizedSection = optimized
    ? `
    <h2>Optimised design</h2>
    <table>
      <thead><tr><th>Parameter</th><th>Current</th><th>Optimised</th></tr></thead>
      <tbody>
        <tr><td>Wall construction</td><td>${escape(wall.name)}</td><td>${escape(getWallMaterial(optimized.design.wallMaterialId).name)}</td></tr>
        <tr><td>Roof construction</td><td>${escape(roof.name)}</td><td>${escape(getRoofMaterial(optimized.design.roofMaterialId).name)}</td></tr>
        <tr><td>Wall insulation</td><td>${design.wallInsulationMm} mm</td><td>${optimized.design.wallInsulationMm} mm</td></tr>
        <tr><td>Roof insulation</td><td>${design.roofInsulationMm} mm</td><td>${optimized.design.roofInsulationMm} mm</td></tr>
        <tr><td>Opening ratio</td><td>${design.openingPct}%</td><td>${optimized.design.openingPct}%</td></tr>
        <tr><td>Aperture façade</td><td>${design.openingOrientation}</td><td>${optimized.design.openingOrientation}</td></tr>
        <tr><td>Orientation</td><td>${design.orientation}</td><td>${optimized.design.orientation}</td></tr>
        <tr><td>Thermal mass</td><td>${design.thermalMass}</td><td>${optimized.design.thermalMass}</td></tr>
        <tr class="hi"><td>Comfort hours</td><td>${metrics.comfortHours.toFixed(1)} h</td><td>${optimized.metrics.comfortHours.toFixed(1)} h</td></tr>
        <tr class="hi"><td>Minimum indoor</td><td>${metrics.minIndoor.toFixed(1)} °C</td><td>${optimized.metrics.minIndoor.toFixed(1)} °C</td></tr>
        <tr class="hi"><td>Maximum indoor</td><td>${metrics.maxIndoor.toFixed(1)} °C</td><td>${optimized.metrics.maxIndoor.toFixed(1)} °C</td></tr>
        <tr class="hi"><td>Envelope conductance</td><td>${envelope.uaTotal.toFixed(1)} W/K</td><td>${optimized.envelope.uaTotal.toFixed(1)} W/K</td></tr>
      </tbody>
    </table>`
    : '<h2>Optimised design</h2><p class="muted">No optimisation was run for this report.</p>';

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>ThermoSync Design Report — ${escape(climate.region)}</title>
<style>
  :root { color-scheme: light; }
  body { font-family: ui-sans-serif, system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
         background: #F5F4F0; color: #0E2033; margin: 0; padding: 32px; line-height: 1.55; }
  main { max-width: 860px; margin: 0 auto; background: #fff; border: 1px solid #E4E1D9;
         border-radius: 6px; padding: 36px 40px; }
  h1 { font-size: 22px; margin: 0 0 4px; letter-spacing: -0.01em; }
  h2 { font-size: 14px; margin: 30px 0 10px; padding-bottom: 6px; border-bottom: 1px solid #E4E1D9;
       text-transform: uppercase; letter-spacing: 0.09em; color: #5B7186; }
  p { font-size: 13px; }
  .lede { color: #5B7186; font-size: 13px; margin: 0 0 6px; }
  .muted { color: #8496A6; font-size: 12px; }
  table { width: 100%; border-collapse: collapse; font-size: 12.5px; margin-top: 4px; }
  th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid #EDEBE4; }
  thead th { font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.08em; color: #8496A6; }
  tbody th { font-weight: 500; color: #5B7186; width: 45%; }
  td { font-variant-numeric: tabular-nums; }
  tr.hi td { font-weight: 600; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 0 36px; }
  .kpi { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-top: 8px; }
  .kpi div { border: 1px solid #E4E1D9; border-radius: 4px; padding: 10px 12px; }
  .kpi span { display: block; font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; color: #8496A6; }
  .kpi strong { display: block; font-size: 18px; margin-top: 4px; font-variant-numeric: tabular-nums; }
  .insight { border: 1px solid #E4E1D9; border-radius: 4px; padding: 10px 12px; margin-bottom: 8px; }
  .insight h3 { font-size: 12.5px; margin: 0 0 4px; }
  .insight p { font-size: 12px; margin: 0; color: #26445E; }
  .insight .ev { font-size: 10.5px; color: #8496A6; margin-top: 6px; font-variant-numeric: tabular-nums; }
  footer { margin-top: 30px; padding-top: 12px; border-top: 1px solid #E4E1D9; font-size: 11px; color: #8496A6; }
  @media print { body { background: #fff; padding: 0; } main { border: 0; padding: 0; } }
</style>
</head>
<body>
<main>
  <h1>ThermoSync Design Report</h1>
  <p class="lede">Area-specific passive shelter thermal design · ${escape(climate.region)}</p>
  <p class="muted">Generated ${escape(generated)} · Prototype v1.0 · Simplified transient energy-balance model</p>

  <h2>Site and climate</h2>
  <div class="grid">
    <table><tbody>
      ${row('Location', climate.region)}
      ${row('Climate profile', climate.name)}
      ${row('Season', climate.season)}
      ${row('Latitude', `${climate.latitude.toFixed(2)}°N`)}
    </tbody></table>
    <table><tbody>
      ${row('Altitude', `${climate.altitude} m`)}
      ${row('Mean ambient', `${(climate.ambient.reduce((s, v) => s + v, 0) / 24).toFixed(1)} °C`)}
      ${row('Daily solar (horizontal)', `${(climate.solar.reduce((s, v) => s + v, 0) / 1000).toFixed(2)} kWh/m²`)}
      ${row('Wind speed', `${climate.windSpeed.toFixed(1)} m/s`)}
    </tbody></table>
  </div>

  <h2>Shelter specification</h2>
  <div class="grid">
    <table><tbody>
      ${row('Dimensions (L × W × H)', `${design.length} × ${design.width} × ${design.height} m`)}
      ${row('Floor area', `${envelope.floorArea.toFixed(1)} m²`)}
      ${row('Volume', `${envelope.volume.toFixed(1)} m³`)}
      ${row('Orientation (long façade)', design.orientation)}
      ${row('Wall construction', `${wall.name} (${(wall.thickness * 1000).toFixed(0)} mm)`)}
      ${row('Roof construction', `${roof.name} (${(roof.thickness * 1000).toFixed(0)} mm)`)}
    </tbody></table>
    <table><tbody>
      ${row('Wall insulation', `${design.wallInsulationMm} mm`)}
      ${row('Roof insulation', `${design.roofInsulationMm} mm`)}
      ${row('Opening ratio', `${design.openingPct}% (${envelope.openingArea.toFixed(2)} m²)`)}
      ${row('Aperture façade', design.openingOrientation)}
      ${row('Thermal mass', design.thermalMass)}
      ${row('Solar absorptivity', design.solarAbsorptivity.toFixed(2))}
    </tbody></table>
  </div>

  <h2>Envelope properties</h2>
  <div class="grid">
    <table><tbody>
      ${row('U wall', `${envelope.uWall.toFixed(2)} W/m²·K`)}
      ${row('U roof', `${envelope.uRoof.toFixed(2)} W/m²·K`)}
      ${row('U opening', `${envelope.uOpening.toFixed(2)} W/m²·K`)}
    </tbody></table>
    <table><tbody>
      ${row('U floor', `${envelope.uFloor.toFixed(2)} W/m²·K`)}
      ${row('UA total', `${envelope.uaTotal.toFixed(1)} W/K`)}
      ${row('Time constant', `${envelope.timeConstant.toFixed(1)} h`)}
    </tbody></table>
  </div>

  <h2>Simulation result</h2>
  <div class="kpi">
    <div><span>Comfort hours</span><strong>${metrics.comfortHours.toFixed(1)} h</strong></div>
    <div><span>Minimum indoor</span><strong>${metrics.minIndoor.toFixed(1)} °C</strong></div>
    <div><span>Maximum indoor</span><strong>${metrics.maxIndoor.toFixed(1)} °C</strong></div>
    <div><span>Solar collected</span><strong>${metrics.solarGainKWh.toFixed(1)} kWh</strong></div>
  </div>
  <p>Dominant heat loss: <strong>${escape(dominant.label)}</strong> at ${dominant.share.toFixed(0)}% of the ${metrics.totalLossKWh.toFixed(2)} kWh daily envelope loss. Night retention ${metrics.nightRetentionPct.toFixed(0)}%. Habitability band ${result.comfortMin}–${result.comfortMax} °C.</p>

  <h2>Heat-loss breakdown</h2>
  <table>
    <thead><tr><th>Pathway</th><th>Share</th><th>Energy</th><th>Detail</th></tr></thead>
    <tbody>
      ${pathways.map((p) => `<tr><td>${escape(p.label)}</td><td>${p.share.toFixed(0)}%</td><td>${p.energy.toFixed(2)} kWh</td><td>${escape(p.detail)}</td></tr>`).join('')}
    </tbody>
  </table>

  ${optimizedSection}

  <h2>Engineering insights</h2>
  ${insights
    .map(
      (i) =>
        `<div class="insight"><h3>${escape(i.title)}</h3><p>${escape(i.body)}</p><div class="ev">${escape(i.evidence)}</div></div>`
    )
    .join('')}

  <h2>Hourly results</h2>
  <table>
    <thead><tr><th>Hour</th><th>Outdoor °C</th><th>Indoor °C</th><th>GHI W/m²</th><th>Solar gain W</th><th>Total loss W</th></tr></thead>
    <tbody>
      ${result.hours
        .map(
          (h) =>
            `<tr><td>${String(h.hour).padStart(2, '0')}:00</td><td>${h.outdoor.toFixed(1)}</td><td>${h.indoor.toFixed(1)}</td><td>${Math.round(h.irradiance)}</td><td>${Math.round(h.solarGain)}</td><td>${Math.round(h.wallLoss + h.roofLoss + h.openingLoss + h.infiltrationLoss + h.groundLoss)}</td></tr>`
        )
        .join('')}
    </tbody>
  </table>

  <footer>
    Prototype thermal model — a lumped single-zone transient energy balance at a 5-minute step over
    a clear-sky design day. Not CFD and not a validated building-energy simulation. Figures are
    design-stage comparisons between options, not predicted temperatures for a specific building on
    a specific date.
  </footer>
</main>
</body>
</html>`;
}

/** Hourly results as CSV, for anyone who wants to check the numbers elsewhere. */
export function buildCsv(result: SimulationResult): string {
  const header = [
    'hour',
    'outdoor_C',
    'indoor_C',
    'ghi_Wm2',
    'facade_irradiance_Wm2',
    'solar_gain_W',
    'internal_gain_W',
    'wall_loss_W',
    'roof_loss_W',
    'opening_loss_W',
    'infiltration_loss_W',
    'ground_loss_W',
    'net_flux_W',
  ].join(',');

  const rows = result.hours.map((h) =>
    [
      h.hour,
      h.outdoor.toFixed(2),
      h.indoor.toFixed(2),
      Math.round(h.irradiance),
      Math.round(h.facadeIrradiance),
      Math.round(h.solarGain),
      Math.round(h.internalGain),
      Math.round(h.wallLoss),
      Math.round(h.roofLoss),
      Math.round(h.openingLoss),
      Math.round(h.infiltrationLoss),
      Math.round(h.groundLoss),
      Math.round(h.netFlux),
    ].join(',')
  );

  return [header, ...rows].join('\n');
}

/** Triggers a client-side download of a generated file. */
export function downloadFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  // Revoke on the next tick so the navigation has definitely started.
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
