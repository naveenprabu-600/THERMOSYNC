/**
 * Model behaviour checks.
 *
 * The thermal engine has to react the way physics does, not merely produce
 * numbers. These assertions pin the directional behaviour the design is
 * supposed to exhibit, so a change to the engine that quietly inverts one of
 * them fails loudly instead of silently producing plausible nonsense.
 *
 *   npm run verify:model
 */
import { LEH_WINTER } from '../src/engine/climateData';
import { LADAKH_DEMO_DESIGN } from '../src/engine/designs';
import { simulateShelter } from '../src/engine/simulateShelter';
import { optimizeDesign } from '../src/engine/optimizer';
import { sweepDesignSpace } from '../src/engine/designSpace';
import { facadeSolarTotals } from '../src/engine/solarResource';
import { buildRecommendations } from '../src/engine/thermalAnalysis';
import { generateInsights } from '../src/engine/insights';
import type { ShelterDesign } from '../src/engine/types';

let failures = 0;
let checks = 0;

function check(description: string, condition: boolean, detail = '') {
  checks++;
  if (condition) {
    console.log(`  PASS  ${description}${detail ? `  (${detail})` : ''}`);
  } else {
    failures++;
    console.error(`  FAIL  ${description}${detail ? `  (${detail})` : ''}`);
  }
}

function section(title: string) {
  console.log(`\n${title}`);
}

const base = LADAKH_DEMO_DESIGN;
const run = (patch: Partial<ShelterDesign>) => simulateShelter({ ...base, ...patch }, LEH_WINTER);
const metrics = (patch: Partial<ShelterDesign>) => run(patch).metrics;

/* ---------------------------------------------------------------- */

section('Numerical sanity');
{
  const r = run({});
  const finite = r.hours.every(
    (h) =>
      Number.isFinite(h.indoor) &&
      Number.isFinite(h.outdoor) &&
      Number.isFinite(h.solarGain) &&
      Number.isFinite(h.netFlux)
  );
  check('every hourly value is finite — no NaN anywhere in the series', finite);
  check(
    'indoor temperature stays within physically plausible bounds',
    r.hours.every((h) => h.indoor > -40 && h.indoor < 80),
    `${r.metrics.minIndoor.toFixed(1)}…${r.metrics.maxIndoor.toFixed(1)} °C`
  );
  const shareSum =
    r.metrics.lossShare.walls +
    r.metrics.lossShare.roof +
    r.metrics.lossShare.openings +
    r.metrics.lossShare.infiltration +
    r.metrics.lossShare.ground;
  check('loss shares sum to 100%', Math.abs(shareSum - 100) < 0.01, `${shareSum.toFixed(3)}%`);
  check(
    'the reported cycle is periodic — the state returns to where it started',
    Math.abs(r.hours[0].indoor - r.hours[23].indoor) < 2.5,
    `${r.hours[0].indoor.toFixed(2)} vs ${r.hours[23].indoor.toFixed(2)} °C`
  );
}

section('Insulation increases → heat loss falls, minimum temperature rises');
{
  let previousUA = Infinity;
  let previousMin = -Infinity;
  let monotoneUA = true;
  let monotoneMin = true;
  for (const mm of [0, 30, 60, 90, 120, 150]) {
    const r = run({ wallInsulationMm: mm, roofInsulationMm: mm });
    if (r.envelope.uaTotal > previousUA + 1e-6) monotoneUA = false;
    if (r.metrics.minIndoor < previousMin - 1e-6) monotoneMin = false;
    previousUA = r.envelope.uaTotal;
    previousMin = r.metrics.minIndoor;
  }
  check('envelope conductance falls monotonically with insulation', monotoneUA);
  check('minimum indoor temperature rises monotonically with insulation', monotoneMin);

  const lo = run({ wallInsulationMm: 0, roofInsulationMm: 0 });
  const hi = run({ wallInsulationMm: 150, roofInsulationMm: 150 });
  check(
    'night-time response becomes more stable with insulation',
    hi.envelope.timeConstant > lo.envelope.timeConstant,
    `τ ${lo.envelope.timeConstant.toFixed(1)} → ${hi.envelope.timeConstant.toFixed(1)} h`
  );
}

section('Openings increase → envelope conductance and air leakage rise');
{
  let previousUA = -Infinity;
  let previousAch = -Infinity;
  let monotone = true;
  for (const pct of [0, 6, 12, 18, 24, 30]) {
    const r = run({ openingPct: pct });
    if (r.envelope.uaTotal < previousUA - 1e-6 || r.envelope.ach < previousAch - 1e-6) {
      monotone = false;
    }
    previousUA = r.envelope.uaTotal;
    previousAch = r.envelope.ach;
  }
  check('conductance and air-change rate both rise with opening area', monotone);

  const small = metrics({ openingPct: 6 });
  const large = metrics({ openingPct: 30 });
  check(
    'daily envelope loss rises with opening area',
    large.totalLossKWh > small.totalLossKWh,
    `${small.totalLossKWh.toFixed(1)} → ${large.totalLossKWh.toFixed(1)} kWh`
  );
  check(
    'solar collection also rises with opening area — the aperture is a two-way valve',
    large.solarGainKWh > small.solarGainKWh,
    `${small.solarGainKWh.toFixed(1)} → ${large.solarGainKWh.toFixed(1)} kWh`
  );
}

section('Thermal mass increases → swings flatten, heat is held longer');
{
  const low = metrics({ thermalMass: 'Low' });
  const medium = metrics({ thermalMass: 'Medium' });
  const high = metrics({ thermalMass: 'High' });
  check(
    'indoor swing narrows as mass increases',
    low.indoorSwing > medium.indoorSwing && medium.indoorSwing > high.indoorSwing,
    `${low.indoorSwing.toFixed(1)} → ${medium.indoorSwing.toFixed(1)} → ${high.indoorSwing.toFixed(1)} K`
  );
  check(
    'night retention improves as mass increases',
    high.nightRetentionPct > low.nightRetentionPct,
    `${low.nightRetentionPct.toFixed(0)}% → ${high.nightRetentionPct.toFixed(0)}%`
  );
}

section('Solar absorptivity increases → solar gain rises');
{
  const dark = metrics({ solarAbsorptivity: 0.95 });
  const light = metrics({ solarAbsorptivity: 0.2 });
  check(
    'higher absorptivity collects more energy',
    dark.solarGainKWh > light.solarGainKWh,
    `${light.solarGainKWh.toFixed(1)} → ${dark.solarGainKWh.toFixed(1)} kWh`
  );
}

section('Material conductivity increases → conductive loss rises');
{
  const insulated = run({ wallMaterialId: 'insulated-composite', wallInsulationMm: 0 });
  const stone = run({ wallMaterialId: 'stone', wallInsulationMm: 0 });
  check(
    'a more conductive wall material raises the wall U-value',
    stone.envelope.uWall > insulated.envelope.uWall,
    `U ${insulated.envelope.uWall.toFixed(2)} → ${stone.envelope.uWall.toFixed(2)} W/m²·K`
  );
  const metalRoof = run({ roofMaterialId: 'roof-metal', roofInsulationMm: 0 });
  const insRoof = run({ roofMaterialId: 'roof-insulated', roofInsulationMm: 0 });
  check(
    'an uninsulated metal deck is the most conductive roof option',
    metalRoof.envelope.uRoof > insRoof.envelope.uRoof,
    `U ${insRoof.envelope.uRoof.toFixed(2)} → ${metalRoof.envelope.uRoof.toFixed(2)} W/m²·K`
  );
}

section('Orientation changes → solar exposure follows the solar geometry');
{
  const solar = facadeSolarTotals(LEH_WINTER);
  check(
    'the south façade is the strongest collector at this latitude in winter',
    solar.best.orientation === 'South',
    solar.facades.map((f) => `${f.orientation} ${f.daily.toFixed(2)}`).join(', ')
  );
  check(
    'a vertical south façade out-collects the horizontal roof in winter',
    solar.facades[0].daily > solar.roofDaily,
    `${solar.facades[0].daily.toFixed(2)} vs roof ${solar.roofDaily.toFixed(2)} kWh/m²`
  );
  check(
    'north is the weakest façade',
    solar.facades[solar.facades.length - 1].orientation === 'North'
  );

  const south = metrics({ openingOrientation: 'South' });
  const north = metrics({ openingOrientation: 'North' });
  check(
    'moving the aperture south raises collected solar energy',
    south.solarGainKWh > north.solarGainKWh,
    `${north.solarGainKWh.toFixed(1)} → ${south.solarGainKWh.toFixed(1)} kWh`
  );
}

section('Analysis layer');
{
  const r = run({});
  const recommendations = buildRecommendations(r, LEH_WINTER, 4);
  check('recommendations are produced for a failing design', recommendations.length > 0);
  check(
    'recommendations are ranked by predicted comfort gain',
    recommendations.every(
      (rec, i) => i === 0 || rec.deltaComfortHours <= recommendations[i - 1].deltaComfortHours + 1e-9
    )
  );
  const applied = simulateShelter({ ...base, ...recommendations[0].patch }, LEH_WINTER);
  check(
    'the top recommendation delivers the improvement it predicts',
    Math.abs(
      applied.metrics.comfortHours - r.metrics.comfortHours - recommendations[0].deltaComfortHours
    ) < 1e-6
  );

  const insights = generateInsights(r, LEH_WINTER);
  check('the insight engine fires on a failing design', insights.length > 0, `${insights.length} findings`);
}

section('Optimizer');
{
  const outcome = optimizeDesign(base, LEH_WINTER);
  check(
    'the optimised design scores at least as well as the baseline',
    outcome.optimizedScore >= outcome.baselineScore,
    `${outcome.baselineScore.toFixed(2)} → ${outcome.optimizedScore.toFixed(2)}`
  );
  check(
    'the optimised design improves comfort hours',
    outcome.optimized.metrics.comfortHours > outcome.baseline.metrics.comfortHours,
    `${outcome.baseline.metrics.comfortHours.toFixed(1)} → ${outcome.optimized.metrics.comfortHours.toFixed(1)} h`
  );
  check(
    'the optimised design lowers envelope conductance',
    outcome.optimized.envelope.uaTotal < outcome.baseline.envelope.uaTotal,
    `${outcome.baseline.envelope.uaTotal.toFixed(1)} → ${outcome.optimized.envelope.uaTotal.toFixed(1)} W/K`
  );
  check(
    'the search reports the conventional description of the chosen geometry',
    outcome.optimized.design.orientation !== 'North' ||
      outcome.optimized.design.openingOrientation !== 'South',
    `orientation ${outcome.optimized.design.orientation}`
  );
  check('the search is deterministic', (() => {
    const again = optimizeDesign(base, LEH_WINTER);
    return JSON.stringify(again.optimized.design) === JSON.stringify(outcome.optimized.design);
  })());
  check(
    'the search stays interactive',
    outcome.elapsedMs < 2000,
    `${outcome.evaluated} simulations in ${outcome.elapsedMs} ms`
  );
}

section('Design space');
{
  const space = sweepDesignSpace(base, LEH_WINTER);
  check('every grid cell produced a finite result', space.cells.every((c) => Number.isFinite(c.comfortHours)));
  check(
    'the recommended point is at least as good as the current design',
    space.best.comfortHours >= (space.cells.find((c) => c.isCurrent)?.comfortHours ?? 0)
  );
  check('a feasible region is identified', space.feasible >= 1, `${space.feasible} of ${space.evaluated} cells`);
}

/* ---------------------------------------------------------------- */

console.log(
  `\n${failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`} — ${checks - failures}/${checks}\n`
);
process.exit(failures === 0 ? 0 : 1);
