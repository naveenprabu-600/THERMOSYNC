import { getRoofMaterial, getWallMaterial } from './materials';
import { facadeSolarTotals } from './solarResource';
import { coldPeriod, dominantPathway, lossPathways, overheatPeriod } from './thermalAnalysis';
import type { ClimateProfile, SimulationResult } from './types';

/**
 * The Engineering Insight Engine.
 *
 * A deterministic rule set over simulation output — not a language model, not
 * a statistical model. Every statement it makes is traceable to a number the
 * thermal simulation produced, and the `evidence` field carries that number so
 * a reviewer can check the reasoning rather than trust it.
 */

export type InsightTone = 'critical' | 'warning' | 'positive' | 'neutral';

export interface Insight {
  id: string;
  tone: InsightTone;
  title: string;
  body: string;
  /** The specific figure the rule fired on */
  evidence: string;
}

const one = (v: number) => v.toFixed(1);
const zero = (v: number) => Math.round(v).toString();

export function generateInsights(result: SimulationResult, climate: ClimateProfile): Insight[] {
  const insights: Insight[] = [];
  const { metrics, envelope, design } = result;
  const pathways = lossPathways(result);
  const dominant = dominantPathway(result);
  const cold = coldPeriod(result);
  const hot = overheatPeriod(result);
  const solar = facadeSolarTotals(climate);
  const wall = getWallMaterial(design.wallMaterialId);
  const roof = getRoofMaterial(design.roofMaterialId);
  const byKey = Object.fromEntries(pathways.map((p) => [p.key, p]));

  /* --- Dominant loss pathway ------------------------------------- */

  if (dominant.key === 'roof' && dominant.share > 22) {
    insights.push({
      id: 'roof-dominant',
      tone: 'critical',
      title: 'The roof is the dominant thermal bottleneck',
      body: `The roof accounts for the largest share of envelope loss at U ${envelope.uRoof.toFixed(2)} W/m²·K over ${one(envelope.roofArea)} m². It also has the clearest view of the cold night sky, so it holds the largest temperature difference of any surface after sunset. Raising roof insulation is the single highest-leverage change available on this design.`,
      evidence: `Roof: ${zero(dominant.share)}% of loss · ${one(dominant.energy)} kWh/day`,
    });
  } else if (dominant.key === 'walls' && dominant.share > 30) {
    insights.push({
      id: 'wall-dominant',
      tone: 'critical',
      title: 'Wall conduction dominates the heat balance',
      body: `${one(envelope.netWallArea)} m² of ${wall.name.toLowerCase()} at U ${envelope.uWall.toFixed(2)} W/m²·K is the largest loss area in the envelope. Because walls are the biggest single surface, their U-value scales almost the whole conductive loss — insulation applied here moves the result more than anywhere else.`,
      evidence: `Walls: ${zero(dominant.share)}% of loss · ${one(dominant.energy)} kWh/day`,
    });
  } else if (dominant.key === 'openings') {
    insights.push({
      id: 'openings-dominant',
      tone: 'warning',
      title: 'Openings are the leading heat-loss path',
      body: `${one(envelope.openingArea)} m² of glazing at U ${envelope.uOpening.toFixed(2)} W/m²·K now leads the loss breakdown. That is not automatically wrong — glazing is also the solar aperture — but it means the design is trading night-time loss for daytime gain, and the balance only pays off if the mass can hold the surplus.`,
      evidence: `Openings: ${zero(dominant.share)}% of loss · ${one(dominant.energy)} kWh/day`,
    });
  }

  /* --- Weakest element by U-value -------------------------------- */

  if (envelope.uRoof > envelope.uWall * 1.6) {
    insights.push({
      id: 'roof-weakest',
      tone: 'warning',
      title: 'Roof and wall performance are badly mismatched',
      body: `The roof (U ${envelope.uRoof.toFixed(2)}) is ${(envelope.uRoof / envelope.uWall).toFixed(1)}× more conductive than the walls (U ${envelope.uWall.toFixed(2)}). An envelope is only as good as its weakest element — insulating the walls further while the ${roof.name.toLowerCase()} stays as it is will return very little.`,
      evidence: `U_roof ${envelope.uRoof.toFixed(2)} vs U_wall ${envelope.uWall.toFixed(2)} W/m²·K`,
    });
  }

  /* --- Air leakage ----------------------------------------------- */

  const infiltration = byKey['infiltration'];
  if (infiltration && infiltration.share > 16) {
    insights.push({
      id: 'infiltration-high',
      tone: 'warning',
      title: 'Air leakage is carrying away usable heat',
      body: `At ${envelope.ach.toFixed(2)} air changes per hour, uncontrolled ventilation removes ${one(infiltration.energy)} kWh per day — ${zero(infiltration.share)}% of the total. Leakage scales with glazed area and with wind exposure (${climate.windSpeed.toFixed(1)} m/s here), and sealing is normally far cheaper than any insulation upgrade.`,
      evidence: `${envelope.ach.toFixed(2)} ACH · ${zero(infiltration.share)}% of loss`,
    });
  }

  /* --- Storage vs. gain ------------------------------------------ */

  if (design.thermalMass === 'Low' && metrics.solarGainKWh > 8 && metrics.indoorSwing > 7) {
    insights.push({
      id: 'gain-not-retained',
      tone: 'critical',
      title: 'Daytime solar gain is collected but not retained',
      body: `The shelter captures ${one(metrics.solarGainKWh)} kWh of solar energy a day, yet the indoor temperature swings ${one(metrics.indoorSwing)} K and only ${zero(metrics.nightRetentionPct)}% of the daily uplift survives to the coldest hour. With Low thermal mass there is nowhere to store the midday surplus, so it is lost within hours of sunset. Adding mass converts that same solar energy into night-time temperature.`,
      evidence: `${one(metrics.solarGainKWh)} kWh gain · ${one(metrics.indoorSwing)} K swing · τ ${one(envelope.timeConstant)} h`,
    });
  } else if (design.thermalMass === 'High' && metrics.indoorSwing < 4) {
    insights.push({
      id: 'mass-stabilised',
      tone: 'positive',
      title: 'Thermal mass is stabilising the interior',
      body: `Indoor temperature moves only ${one(metrics.indoorSwing)} K across the day against an outdoor swing of ${one(metrics.outdoorSwing)} K, and ${zero(metrics.nightRetentionPct)}% of the daily uplift is still present at the coldest hour. The stored solar energy is doing the overnight heating.`,
      evidence: `Indoor swing ${one(metrics.indoorSwing)} K vs outdoor ${one(metrics.outdoorSwing)} K`,
    });
  }

  /* --- Envelope response speed ----------------------------------- */

  if (envelope.timeConstant < 14) {
    insights.push({
      id: 'lightweight',
      tone: 'warning',
      title: 'The shelter responds too quickly to the outdoor cycle',
      body: `A time constant of ${one(envelope.timeConstant)} h means the interior substantially follows outdoor conditions within a single night. Thermal mass raises this figure; insulation raises it too, by lowering the envelope conductance of ${zero(envelope.uaTotal)} W/K that sits in its denominator.`,
      evidence: `τ = C/UA = ${one(envelope.timeConstant)} h`,
    });
  }

  /* --- Orientation ------------------------------------------------ */

  const bestFacade = solar.best;
  const chosen = solar.facades.find((f) => f.orientation === design.openingOrientation);
  if (chosen && bestFacade.orientation !== design.openingOrientation && chosen.daily > 0) {
    const uplift = ((bestFacade.daily - chosen.daily) / Math.max(0.01, chosen.daily)) * 100;
    insights.push({
      id: 'orientation-suboptimal',
      tone: 'warning',
      title: `A ${bestFacade.orientation.toLowerCase()}-facing aperture would collect far more energy`,
      body: `On this design day the ${bestFacade.orientation.toLowerCase()} façade receives ${bestFacade.daily.toFixed(2)} kWh/m² against ${chosen.daily.toFixed(2)} kWh/m² on the ${design.openingOrientation.toLowerCase()} façade the glazing currently occupies — ${zero(uplift)}% more, from the same sky, at zero material cost. At ${climate.latitude.toFixed(1)}°N the winter sun never leaves the southern half of the sky.`,
      evidence: `${bestFacade.orientation} ${bestFacade.daily.toFixed(2)} vs ${design.openingOrientation} ${chosen.daily.toFixed(2)} kWh/m²·day`,
    });
  } else if (bestFacade.orientation === design.openingOrientation) {
    insights.push({
      id: 'orientation-optimal',
      tone: 'positive',
      title: 'Glazing is on the strongest solar façade',
      body: `The ${design.openingOrientation.toLowerCase()} façade collects ${bestFacade.daily.toFixed(2)} kWh/m² on this design day — more than the roof at ${solar.roofDaily.toFixed(2)} kWh/m², because a low winter sun strikes a vertical surface much closer to normal incidence than a horizontal one.`,
      evidence: `${bestFacade.orientation} façade ${bestFacade.daily.toFixed(2)} kWh/m²·day`,
    });
  }

  /* --- Comfort outcome -------------------------------------------- */

  if (cold && cold.hours >= 20) {
    insights.push({
      id: 'cold-always',
      tone: 'critical',
      title: 'The shelter never reaches the habitability band',
      body: `Indoor temperature stays below ${result.comfortMin} °C for ${cold.hours} hours of the day, peaking at only ${one(metrics.minIndoor + metrics.indoorSwing)} °C. The envelope loses heat faster than the available solar resource can replace it — this needs an envelope change, not a tuning change.`,
      evidence: `${zero(metrics.coldDegreeHours)} K·h below the comfort floor`,
    });
  } else if (cold) {
    insights.push({
      id: 'cold-night',
      tone: 'critical',
      title: 'Comfort is lost after sunset, not during the day',
      body: `The interior falls below ${result.comfortMin} °C between ${cold.label}, reaching ${one(metrics.minIndoor)} °C at its worst while the outdoor minimum is ${one(metrics.minOutdoor)} °C. The daytime performance is not the problem — the retention of daytime heat is.`,
      evidence: `${cold.label} · ${cold.hours} h below ${result.comfortMin} °C`,
    });
  }

  if (hot && metrics.overheatDegreeHours > 3) {
    insights.push({
      id: 'overheating',
      tone: 'warning',
      title: 'Midday overheating is wasting collected energy',
      body: `Indoor temperature exceeds ${result.comfortMax} °C between ${hot.label}, peaking at ${one(metrics.maxIndoor)} °C. Heat above the comfort ceiling has to be vented, so it never reaches the night. More storage mass, or a slightly smaller aperture, converts that waste into overnight temperature instead.`,
      evidence: `${one(metrics.overheatDegreeHours)} K·h above ${result.comfortMax} °C`,
    });
  }

  if (metrics.comfortHours >= 20 && metrics.overheatDegreeHours < 3) {
    insights.push({
      id: 'comfort-achieved',
      tone: 'positive',
      title: 'The design holds the habitability band around the clock',
      body: `${one(metrics.comfortHours)} of 24 hours fall inside ${result.comfortMin}–${result.comfortMax} °C with no active heating, against an outdoor range of ${one(metrics.minOutdoor)} to ${one(metrics.maxOutdoor)} °C. The mean indoor–outdoor uplift is ${one(metrics.meanUplift)} K, delivered entirely by fabric and solar geometry.`,
      evidence: `${one(metrics.comfortHours)} h comfort · uplift ${one(metrics.meanUplift)} K`,
    });
  }

  /* --- Floor ------------------------------------------------------- */

  const ground = byKey['ground'];
  if (ground && ground.share > 12) {
    insights.push({
      id: 'ground-loss',
      tone: 'neutral',
      title: 'The floor slab is now a significant loss path',
      body: `With the walls and roof improved, ${zero(ground.share)}% of the remaining loss goes straight into the ground at U ${envelope.uFloor.toFixed(2)} W/m²·K. Sub-slab insulation is usually the cheapest remaining move once the above-ground envelope is resolved.`,
      evidence: `Floor: ${zero(ground.share)}% of loss · ${one(ground.energy)} kWh/day`,
    });
  }

  return insights;
}
