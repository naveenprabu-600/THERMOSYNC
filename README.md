# THERMOSYNC

**Area-Specific Passive Shelter Thermal Design & Simulation Platform**

A design-stage tool for shelters that have to hold thermal comfort without active
heating. You describe the site and the shelter; ThermoSync simulates the 24-hour
indoor temperature, attributes every kilowatt-hour of heat loss to a pathway,
explains *why* the design underperforms, and searches for a better one.

Built for Smart India Hackathon 2026 — problem statement *"Software Based Model
Development for Design of Area Specific Shelter for Thermal Comfort Maintenance."*

---

## The problem it addresses

Shelters are routinely built to a generic specification rather than to the
atmosphere they stand in. Ladakh is the clearest case: the daytime solar resource
is exceptional (1 900–2 100 kWh/m²·yr, 300+ cloud-free days), but after sunset a
poorly matched shelter sheds that heat within hours through its roof, its walls,
its openings and its air leakage.

The gap is not measurement — it is **attribution and decision support**. A builder
needs to know which surface is losing the heat, when comfort is actually lost, and
which single change buys the most.

---

## Workflow

```
inputs → climate + shelter model → 24-hour simulation → thermal diagnosis
       → design optimisation → baseline vs optimised
```

| Page | What it does |
|---|---|
| **Overview** | The mechanism, the site's solar resource, and the method |
| **Design Lab** | Climate, geometry, orientation, construction, insulation, openings, mass, absorptivity |
| **Simulation** | 24-hour indoor/outdoor temperature, habitability band, heat-flow balance, playback |
| **Thermal Autopsy** | Dominant loss pathway, critical period, ranked recommendations, insight engine |
| **Optimizer** | Deterministic search over the design space; baseline against optimised |
| **What-If Lab** | Change one variable, see both curves and the KPI deltas |
| **Design Space** | 64-point insulation × opening sweep as a heatmap |
| **Design Report** | Full specification and results; print, HTML export, hourly CSV |

Every page reads from the **same** simulation engine and the same design state.
Nothing is hard-coded.

---

## The thermal model

A single-zone transient energy balance, integrated at a **5-minute step** over
**five daily cycles** so the reported day is at periodic steady state rather than
an artefact of the starting temperature.

**Heat balance**

```
C · dT_in/dt = Q_solar + Q_internal − Q_wall − Q_roof − Q_opening − Q_infiltration − Q_ground
```

- **Conduction** — `U · A · ΔT`, with `U = 1 / (Rsi + t/λ + t_ins/λ_ins + Rse)` per element
- **Solar, glazed** — irradiance on each façade × glazed area × SHGC × frame factor
- **Solar, opaque** — sol-air temperature, `α·I/h₀`, of which `U/h₀` reaches the interior
- **Infiltration** — `ACH · V · ρc_air/3600 · ΔT`, scaled by construction leakage, glazed area and wind
- **Ground** — floor slab against a fixed deep-ground temperature
- **Storage** — air plus the inner ~100 mm of every solid element (the diurnal penetration depth), scaled by the thermal-mass setting

**Solar geometry** is real, not a lookup: Cooper's declination, hour angle and
azimuth for the site's latitude and day of year; Erbs correlation to split global
horizontal irradiance into beam and diffuse; isotropic sky model for irradiance on
each vertical façade, including ground reflection off snow.

That is what makes orientation a genuine input. At Leh's 34.15°N in winter, the
model shows a **vertical south façade collecting 6.37 kWh/m²·day against 3.78 on
the horizontal roof and 1.37 on the north façade** — the physical reason a
south-facing aperture is the single highest-leverage change on most designs here.

### Scope and limits

A prototype design-stage model — **not CFD and not a validated building-energy
simulation**. One uniform indoor temperature, a clear-sky design day rather than a
weather year, no active heating, no occupant intervention (night shutters,
purge venting), 1-D conduction with a fixed storage depth. Treat outputs as
comparisons between design options, not as predicted temperatures for a specific
building on a specific date. The in-app **Model Assumptions** panel states every
constant.

---

## Engineering Insight Engine

A deterministic rule set over simulation output — no external AI, no generated
numbers. Every finding carries the figure it fired on, so it can be checked rather
than trusted:

> **The roof is the dominant thermal bottleneck** — the roof accounts for the
> largest share of envelope loss at U 1.77 W/m²·K over 12.0 m²…
> *Evidence: Roof: 25% of loss · 5.16 kWh/day*

Recommendations are **re-simulated before being shown**, so "+8.1 h comfort" is a
model prediction, not an estimate.

---

## Optimizer

Deterministic coordinate descent over eight variables — wall and roof
construction, wall and roof insulation, opening ratio, aperture façade, shelter
orientation and thermal mass. Each candidate is scored by running the full
24-hour simulation (~147 simulations in ~200 ms).

```
score = comfort hours
      + 0.40 × resilience margin      (min indoor above the comfort floor, capped)
      − 0.25 × overheating degree-hours
      − 0.02 × cold degree-hours
      − 0.35 × relative cost above baseline
```

Comfort hours saturate at 24, so past that the score resolves on the **margin the
coldest hour holds** — optimising for what the shelter has left when the design day
turns out colder than assumed. Glazing is never taken below 4% of wall area, since
a shelter still needs daylight and ventilation.

On the Ladakh demo scenario: **4.3 → 24.0 comfort hours, minimum indoor
3.1 → 18.0 °C, envelope conductance 92.0 → 44.2 W/K**, at a 46% higher material
index.

---

## Running it

```bash
npm install
npm run dev      # http://localhost:5173
```

No backend, no database, no authentication, no API keys. All computation is
client-side and deterministic — the same inputs always give the same output.

```bash
npm run build          # production build
npm run typecheck      # tsc --noEmit
npm run verify:model   # 32 model-behaviour assertions
```

### Model verification

`npm run verify:model` pins the directional behaviour the engine must exhibit, so
a change that quietly inverts one fails loudly instead of producing plausible
nonsense:

- insulation ↑ → conductance ↓, minimum temperature ↑, time constant ↑
- openings ↑ → conductance ↑, air changes ↑, daily loss ↑ (and solar gain ↑ — the aperture is a two-way valve)
- thermal mass ↑ → indoor swing ↓, night retention ↑
- absorptivity ↑ → solar gain ↑; conductivity ↑ → U-value ↑
- south is the strongest façade at this latitude in winter; north the weakest
- the optimiser is deterministic, improves comfort, and lowers conductance
- no NaN anywhere; loss shares sum to 100%; the cycle is periodic

---

## Stack

React 18 · TypeScript · Vite · Tailwind CSS · Recharts · Lucide.

Chart series use a categorical palette validated for colour-vision deficiency
(worst all-pairs ΔE 9.2 deutan / 24.0 normal on a light surface); the design-space
heatmap uses a single-hue sequential ramp. Every chart carries a legend and a data
table view.

## Layout

```
src/
  engine/          pure, deterministic, no React
    types.ts             domain types
    materials.ts         material database + U-value calculation
    climateData.ts       Ladakh design day + custom-climate derivation
    solar.ts             solar position, Erbs split, surface irradiance
    solarResource.ts     per-façade daily solar integration
    simulateShelter.ts   envelope properties + the energy balance
    thermalAnalysis.ts   loss pathways, critical period, recommendations
    insights.ts          the rule-based insight engine
    optimizer.ts         coordinate-descent design search
    designSpace.ts       the 2-D parameter sweep
    whatIf.ts            single-variable comparison
    exportReport.ts      standalone HTML + CSV export
  components/      presentation only
  pages/           the eight screens
  state/           design state + memoised simulation
```

The thermal calculation is completely separate from the UI: `src/engine` imports
no React and touches no I/O, which is why the same functions serve the screens,
the optimiser, the exports and the verification harness.

---

*Prototype v1.0*
