import { useMemo } from 'react';
import type { SimulationResult } from '../engine/types';
import { solarWindow } from '../engine/thermalAnalysis';

/**
 * Sectional schematic of the shelter.
 *
 * Every dimension on this drawing is derived from the design and from the
 * simulated hour: insulation layers thicken, the aperture resizes, the sun
 * tracks its computed arc, and the arrow weights are the actual loss shares
 * the energy balance produced. It is a view of the model, not an illustration
 * placed beside it.
 */

const W = 460;
const H = 300;

const GROUND_Y = 244;
const ROOF_TOP = 74;
const BODY_LEFT = 118;
const BODY_RIGHT = 342;

const mm = (v: number) => Math.max(0, v);

export function ShelterDiagram({
  result,
  hour,
  showFlows = true,
}: {
  result: SimulationResult;
  hour: number;
  showFlows?: boolean;
}) {
  const { design, envelope, metrics } = result;
  const h = Math.round(((hour % 24) + 24) % 24);
  const step = result.hours[h];
  const sun = useMemo(() => solarWindow(result.climate), [result.climate]);

  const daylight = h + 0.5 >= sun.sunrise && h + 0.5 <= sun.sunset;
  // Sun travels the arc from sunrise on the left to sunset on the right.
  const t = Math.max(0, Math.min(1, (h + 0.5 - sun.sunrise) / Math.max(0.5, sun.sunset - sun.sunrise)));
  const sunX = 54 + t * (W - 108);
  const sunY = 62 - Math.sin(Math.PI * t) * 40;

  // Layer thicknesses, scaled from millimetres to drawing units.
  const wallStruct = 12;
  const wallIns = mm(design.wallInsulationMm) * 0.055;
  const roofStruct = 10;
  const roofIns = mm(design.roofInsulationMm) * 0.055;

  const wallOuterLeft = BODY_LEFT - wallIns;
  const wallOuterRight = BODY_RIGHT + wallIns;
  const roofOuterTop = ROOF_TOP - roofIns;

  const innerLeft = BODY_LEFT + wallStruct;
  const innerRight = BODY_RIGHT - wallStruct;
  const innerTop = ROOF_TOP + roofStruct;

  // Aperture height scales with the opening ratio; it sits on the left wall,
  // which is labelled with the façade the glazing actually occupies.
  const wallInnerHeight = GROUND_Y - innerTop;
  const openingFrac = Math.min(0.62, envelope.openingArea / Math.max(1, envelope.grossWallArea) * 2.6);
  const winHeight = Math.max(8, wallInnerHeight * openingFrac);
  const winTop = innerTop + (wallInnerHeight - winHeight) * 0.42;

  // Floor slab depth stands in for the stored-heat capacity.
  const massDepth = { Low: 7, Medium: 12, High: 19 }[design.thermalMass];
  const massTint = { Low: '#E6E2D8', Medium: '#D8D2C2', High: '#C4BBA4' }[design.thermalMass];

  // Solar rays are driven by the computed irradiance on the glazed façade,
  // so a north-facing aperture stays dark even at noon.
  const facadeIrradiance = step.facadeIrradiance;
  const rayStrength = Math.min(1, facadeIrradiance / 700);
  const showRays = daylight && rayStrength > 0.04;

  const share = metrics.lossShare;
  const arrow = (value: number) => 1.1 + (value / 100) * 7;

  const indoorLabel = `${step.indoor.toFixed(1)} °C`;
  const outdoorLabel = `${step.outdoor.toFixed(1)} °C`;

  return (
    <figure className="w-full">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label={`Shelter section at ${String(h).padStart(2, '0')}:00. Indoor ${indoorLabel}, outdoor ${outdoorLabel}. ${design.openingOrientation}-facing aperture receiving ${Math.round(facadeIrradiance)} watts per square metre.`}
      >
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={daylight ? '#EAF1F8' : '#E4E7EC'} />
            <stop offset="100%" stopColor="#F7F6F2" />
          </linearGradient>
          <pattern id="groundHatch" width="7" height="7" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="7" stroke="#CFCBBF" strokeWidth="1" />
          </pattern>
          <pattern id="insHatch" width="5" height="5" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
            <rect width="5" height="5" fill="#F2EFE4" />
            <line x1="0" y1="0" x2="0" y2="5" stroke="#D9D2BC" strokeWidth="1.1" />
          </pattern>
          <marker id="arrowIn" markerWidth="7" markerHeight="7" refX="5.4" refY="3.5" orient="auto">
            <path d="M0 0.6 L6.2 3.5 L0 6.4 z" fill="#eb6834" />
          </marker>
          <marker id="arrowOut" markerWidth="7" markerHeight="7" refX="5.4" refY="3.5" orient="auto">
            <path d="M0 0.6 L6.2 3.5 L0 6.4 z" fill="#2a78d6" />
          </marker>
        </defs>

        <rect x="0" y="0" width={W} height={GROUND_Y} fill="url(#sky)" />

        {/* --- Sky ------------------------------------------------- */}
        {daylight ? (
          <g>
            <circle cx={sunX} cy={sunY} r="13" fill="#F2B441" />
            <circle cx={sunX} cy={sunY} r="19" fill="#F2B441" opacity="0.16" />
          </g>
        ) : (
          <g opacity="0.75">
            <path
              d="M0 0a11 11 0 1 0 12.4 15.6A13 13 0 0 1 0 0z"
              transform={`translate(${W - 62} 40)`}
              fill="#9FA9B4"
            />
            <circle cx={W - 104} cy={34} r="1.4" fill="#B6BEC7" />
            <circle cx={W - 86} cy={56} r="1.1" fill="#B6BEC7" />
            <circle cx={W - 32} cy={62} r="1.2" fill="#B6BEC7" />
          </g>
        )}

        {/* --- Ground ---------------------------------------------- */}
        <rect x="0" y={GROUND_Y} width={W} height={H - GROUND_Y} fill="#EFECE3" />
        <rect x="0" y={GROUND_Y} width={W} height={H - GROUND_Y} fill="url(#groundHatch)" opacity="0.55" />
        <line x1="0" y1={GROUND_Y} x2={W} y2={GROUND_Y} stroke="#B9B4A6" strokeWidth="1.4" />

        {/* --- Roof: insulation over structure ---------------------- */}
        {roofIns > 0.6 ? (
          <rect
            x={wallOuterLeft - 12}
            y={roofOuterTop}
            width={wallOuterRight - wallOuterLeft + 24}
            height={roofIns}
            fill="url(#insHatch)"
            stroke="#C9C2AC"
            strokeWidth="0.9"
          />
        ) : null}
        <rect
          x={wallOuterLeft - 12}
          y={ROOF_TOP}
          width={wallOuterRight - wallOuterLeft + 24}
          height={roofStruct}
          fill="#B9C2C9"
          stroke="#7E8A93"
          strokeWidth="1.1"
        />

        {/* --- Walls: insulation outboard of structure -------------- */}
        {wallIns > 0.6 ? (
          <>
            <rect x={wallOuterLeft} y={ROOF_TOP} width={wallIns} height={GROUND_Y - ROOF_TOP} fill="url(#insHatch)" stroke="#C9C2AC" strokeWidth="0.9" />
            <rect x={BODY_RIGHT} y={ROOF_TOP} width={wallIns} height={GROUND_Y - ROOF_TOP} fill="url(#insHatch)" stroke="#C9C2AC" strokeWidth="0.9" />
          </>
        ) : null}
        <rect x={BODY_LEFT} y={ROOF_TOP} width={wallStruct} height={GROUND_Y - ROOF_TOP} fill="#C6CDD2" stroke="#7E8A93" strokeWidth="1.1" />
        <rect x={innerRight} y={ROOF_TOP} width={wallStruct} height={GROUND_Y - ROOF_TOP} fill="#C6CDD2" stroke="#7E8A93" strokeWidth="1.1" />

        {/* --- Interior -------------------------------------------- */}
        <rect x={innerLeft} y={innerTop} width={innerRight - innerLeft} height={GROUND_Y - innerTop} fill="#FFFFFF" />

        {/* --- Thermal mass floor ----------------------------------- */}
        <rect
          x={innerLeft}
          y={GROUND_Y - massDepth}
          width={innerRight - innerLeft}
          height={massDepth}
          fill={massTint}
          stroke="#A9A08A"
          strokeWidth="1"
        />
        <text x={(innerLeft + innerRight) / 2} y={GROUND_Y - massDepth - 5} textAnchor="middle" fontSize="8.5" fill="#8496A6">
          {design.thermalMass} thermal mass
        </text>

        {/* --- Glazed aperture -------------------------------------- */}
        <rect
          x={BODY_LEFT - (wallIns > 0.6 ? wallIns : 0)}
          y={winTop}
          width={wallStruct + (wallIns > 0.6 ? wallIns : 0)}
          height={winHeight}
          fill="#DCEAF6"
          stroke="#6E93B4"
          strokeWidth="1.2"
        />
        <line x1={BODY_LEFT - (wallIns > 0.6 ? wallIns : 0)} y1={winTop + winHeight / 2} x2={BODY_LEFT + wallStruct} y2={winTop + winHeight / 2} stroke="#8FAECB" strokeWidth="0.9" />

        {/* --- Solar rays into the aperture -------------------------- */}
        {showRays ? (
          <g opacity={0.35 + rayStrength * 0.65}>
            {[0, 1, 2].map((i) => {
              const y = winTop + winHeight * (0.25 + i * 0.25);
              return (
                <line
                  key={i}
                  x1={Math.max(18, BODY_LEFT - 78)}
                  y1={y - 26}
                  x2={BODY_LEFT + wallStruct + 14}
                  y2={y}
                  stroke="#eb6834"
                  strokeWidth={1 + rayStrength * 1.6}
                  markerEnd="url(#arrowIn)"
                />
              );
            })}
          </g>
        ) : null}

        {/* --- Loss arrows ------------------------------------------ */}
        {showFlows ? (
          <g>
            {/* roof */}
            <line
              x1={(BODY_LEFT + BODY_RIGHT) / 2}
              y1={roofOuterTop - 4}
              x2={(BODY_LEFT + BODY_RIGHT) / 2}
              y2={roofOuterTop - 34}
              stroke="#2a78d6"
              strokeWidth={arrow(share.roof)}
              markerEnd="url(#arrowOut)"
              opacity="0.85"
            />
            <text x={(BODY_LEFT + BODY_RIGHT) / 2 + 8} y={roofOuterTop - 22} fontSize="9" fill="#2a78d6" fontWeight="600">
              {share.roof.toFixed(0)}%
            </text>

            {/* opposite wall */}
            <line
              x1={wallOuterRight + 4}
              y1={GROUND_Y - 78}
              x2={wallOuterRight + 40}
              y2={GROUND_Y - 78}
              stroke="#2a78d6"
              strokeWidth={arrow(share.walls)}
              markerEnd="url(#arrowOut)"
              opacity="0.85"
            />
            <text x={wallOuterRight + 44} y={GROUND_Y - 74} fontSize="9" fill="#2a78d6" fontWeight="600">
              {share.walls.toFixed(0)}%
            </text>

            {/* aperture */}
            <line
              x1={wallOuterLeft - 4}
              y1={winTop + winHeight + 20}
              x2={wallOuterLeft - 40}
              y2={winTop + winHeight + 20}
              stroke="#2a78d6"
              strokeWidth={arrow(share.openings + share.infiltration)}
              markerEnd="url(#arrowOut)"
              opacity="0.85"
            />
            <text x={wallOuterLeft - 44} y={winTop + winHeight + 24} textAnchor="end" fontSize="9" fill="#2a78d6" fontWeight="600">
              {(share.openings + share.infiltration).toFixed(0)}%
            </text>

            {/* ground */}
            <line
              x1={(innerLeft + innerRight) / 2}
              y1={GROUND_Y + 6}
              x2={(innerLeft + innerRight) / 2}
              y2={GROUND_Y + 30}
              stroke="#2a78d6"
              strokeWidth={arrow(share.ground)}
              markerEnd="url(#arrowOut)"
              opacity="0.7"
            />
            <text x={(innerLeft + innerRight) / 2 + 8} y={GROUND_Y + 26} fontSize="9" fill="#2a78d6" fontWeight="600">
              {share.ground.toFixed(0)}%
            </text>
          </g>
        ) : null}

        {/* --- Readouts --------------------------------------------- */}
        <g>
          <rect x={innerLeft + 14} y={innerTop + 16} width="92" height="38" rx="3" fill="#FFFFFF" stroke="#E4E1D9" />
          <text x={innerLeft + 60} y={innerTop + 30} textAnchor="middle" fontSize="8" fill="#8496A6" letterSpacing="0.6">
            INDOOR
          </text>
          <text x={innerLeft + 60} y={innerTop + 47} textAnchor="middle" fontSize="16" fontWeight="600" fill="#0E2033">
            {indoorLabel}
          </text>
        </g>
        <text x="14" y="22" fontSize="8.5" fill="#8496A6" letterSpacing="0.6">
          OUTDOOR
        </text>
        <text x="14" y="38" fontSize="14" fontWeight="600" fill="#26445E">
          {outdoorLabel}
        </text>

        {/* Façade labels */}
        <text x={wallOuterLeft - 6} y={ROOF_TOP - 8} textAnchor="end" fontSize="8.5" fill="#5B7186" fontWeight="600">
          {design.openingOrientation.toUpperCase()} — APERTURE
        </text>
        <text x={W - 14} y={GROUND_Y - 8} textAnchor="end" fontSize="8.5" fill="#A9B7C3">
          {Math.round(facadeIrradiance)} W/m² on façade
        </text>
      </svg>
    </figure>
  );
}

/** Compact compass showing the shelter's long axis and its aperture. */
export function OrientationRose({
  orientation,
  openingOrientation,
  size = 92,
}: {
  orientation: string;
  openingOrientation: string;
  size?: number;
}) {
  const angle = { North: 0, East: 90, South: 180, West: 270 }[orientation] ?? 0;
  const apertureAngle = { North: 0, East: 90, South: 180, West: 270 }[openingOrientation] ?? 0;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} role="img" aria-label={`Long façade faces ${orientation}; aperture faces ${openingOrientation}`}>
      <circle cx="50" cy="50" r="34" fill="#FFFFFF" stroke="#E4E1D9" strokeWidth="1.2" />
      {['N', 'E', 'S', 'W'].map((d, i) => {
        const a = (i * 90 - 90) * (Math.PI / 180);
        return (
          <text
            key={d}
            x={50 + Math.cos(a) * 43}
            y={50 + Math.sin(a) * 43 + 3.4}
            textAnchor="middle"
            fontSize="9"
            fontWeight="600"
            fill={d === openingOrientation[0] ? '#CE6B2C' : '#A9B7C3'}
          >
            {d}
          </text>
        );
      })}
      {/* Building footprint, rotated so its long axis follows the orientation */}
      <g transform={`rotate(${angle} 50 50)`}>
        <rect x="34" y="41" width="32" height="18" rx="1.5" fill="#EAF1F6" stroke="#5B7186" strokeWidth="1.4" />
      </g>
      {/* Aperture marker */}
      <g transform={`rotate(${apertureAngle} 50 50)`}>
        <path d="M50 20 L46 27 L54 27 Z" fill="#CE6B2C" />
      </g>
    </svg>
  );
}
