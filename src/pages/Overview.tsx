import {
  CloudSun,
  Compass,
  Gauge,
  PlayCircle,
  Stethoscope,
  Sun,
  Target,
  Timer,
} from 'lucide-react';
import { useSimulation } from '../state/SimulationContext';
import { dailySolarEnergy } from '../engine/climateData';
import { facadeSolarTotals } from '../engine/solarResource';
import { Badge, Button, Card, CtaButton, Note, SectionLabel } from '../components/ui';
import { useMemo } from 'react';

const STEPS = [
  {
    n: '01',
    title: 'Define the location',
    body: 'Load an hourly climate profile — ambient temperature, solar radiation, wind and ground temperature for the site.',
  },
  {
    n: '02',
    title: 'Configure the shelter',
    body: 'Geometry, orientation, wall and roof construction, insulation, openings, thermal mass and surface absorptivity.',
  },
  {
    n: '03',
    title: 'Simulate 24 hours',
    body: 'A transient energy balance resolves indoor temperature at five-minute steps until the daily cycle repeats.',
  },
  {
    n: '04',
    title: 'Diagnose the losses',
    body: 'The autopsy attributes every kilowatt-hour to a pathway and names the period where comfort is actually lost.',
  },
  {
    n: '05',
    title: 'Optimise the design',
    body: 'A deterministic search re-simulates candidate configurations and returns the buildable one that performs best.',
  },
];

export function Overview() {
  const { climate, setPage, loadDemo, isRunning } = useSimulation();
  const solar = useMemo(() => facadeSolarTotals(climate), [climate]);

  const metrics = [
    {
      label: 'Solar resource',
      value: climate.annualSolarResource,
      icon: Sun,
      hint: `${dailySolarEnergy(climate).toFixed(2)} kWh/m² on the horizontal for this design day`,
    },
    {
      label: 'Average sunshine',
      value: `${climate.sunshineHours.toFixed(1)} h/day`,
      icon: CloudSun,
      hint: 'Long clear-sky duration at 3 500 m',
    },
    {
      label: 'Cloud-free days',
      value: climate.cloudFreeDays,
      icon: Timer,
      hint: 'Per year — a solar resource worth designing around',
    },
    {
      label: 'Design mode',
      value: 'Passive / solar thermal',
      icon: Gauge,
      hint: 'No active heating assumed anywhere in the model',
    },
  ];

  return (
    <div className="space-y-8">
      {/* --- Hero ------------------------------------------------- */}
      <section className="grid gap-6 lg:grid-cols-[1.05fr_1fr] lg:items-center">
        <div>
          <Badge tone="teal">
            <span className="h-1.5 w-1.5 rounded-full bg-teal-500" />
            Smart India Hackathon 2026 · Prototype
          </Badge>
          <h1 className="mt-4 text-4xl font-semibold leading-[1.05] tracking-tight text-ink-900">
            ThermoSync
          </h1>
          <p className="mt-3 max-w-xl text-lg leading-snug text-ink-700">
            Design the shelter for the climate — not the climate for the shelter.
          </p>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-ink-500">
            An area-specific passive thermal design and simulation platform for predicting indoor
            comfort and optimising shelter geometry, materials, openings, orientation and thermal
            mass.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <CtaButton onClick={() => setPage('design-lab')}>Start Design Simulation</CtaButton>
            <Button variant="secondary" icon={PlayCircle} onClick={loadDemo} disabled={isRunning}>
              Load Ladakh Demo
            </Button>
          </div>

          <p className="mt-5 max-w-xl text-xs leading-relaxed text-ink-400">
            Shelters are too often built to a generic specification rather than to the atmosphere
            they stand in. In Ladakh the daytime solar resource is exceptional, yet after sunset a
            poorly matched shelter sheds that heat within hours through its roof, its walls, its
            openings and its air leakage.
          </p>
        </div>

        <Card className="overflow-hidden">
          <HeroScene />
          <div className="border-t border-hairline px-5 py-3.5">
            <SectionLabel>The mechanism this platform models</SectionLabel>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-500">
              Solar radiation enters through the aperture during the day and charges the thermal
              mass. After sunset the same envelope decides how fast that stored energy escapes.
              Comfort is won or lost in the gap between the two.
            </p>
          </div>
        </Card>
      </section>

      {/* --- Site metrics ----------------------------------------- */}
      <section>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map((m) => (
            <Card key={m.label} className="px-4 py-4">
              <div className="flex items-start justify-between gap-2">
                <SectionLabel>{m.label}</SectionLabel>
                <m.icon size={15} strokeWidth={1.8} className="shrink-0 text-ink-300" />
              </div>
              <p className="tabular mt-2.5 text-lg font-semibold leading-tight tracking-tight text-ink-900">
                {m.value}
              </p>
              <p className="mt-1.5 text-2xs leading-relaxed text-ink-400">{m.hint}</p>
            </Card>
          ))}
        </div>
        <Note className="mt-3">
          Site figures for {climate.region} at {climate.altitude.toLocaleString()} m,{' '}
          {climate.latitude.toFixed(2)}°N. The design day used throughout the application is a{' '}
          {climate.season.toLowerCase()} profile.
        </Note>
      </section>

      {/* --- How it works ----------------------------------------- */}
      <section>
        <div className="border-b border-hairline pb-4">
          <SectionLabel>Method</SectionLabel>
          <h2 className="mt-1.5 text-lg font-semibold tracking-tight text-ink-900">
            How ThermoSync works
          </h2>
        </div>
        <ol className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {STEPS.map((s) => (
            <li key={s.n}>
              <Card className="h-full px-4 py-4">
                <span className="tabular text-xs font-semibold text-teal-600">{s.n}</span>
                <h3 className="mt-2 text-sm font-semibold leading-snug text-ink-900">{s.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-500">{s.body}</p>
              </Card>
            </li>
          ))}
        </ol>
      </section>

      {/* --- Why orientation matters here -------------------------- */}
      <section className="grid gap-3 lg:grid-cols-3">
        <Card className="px-5 py-4 lg:col-span-2">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded border border-hairline bg-canvas text-teal-600">
              <Compass size={15} strokeWidth={1.9} />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-ink-900">
                Why an area-specific model produces a different answer
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-500">
                At {climate.latitude.toFixed(1)}°N the winter sun stays low in the southern sky. On
                this design day a vertical south façade receives{' '}
                <strong className="font-semibold text-ink-800">
                  {solar.best.daily.toFixed(2)} kWh/m²
                </strong>{' '}
                — more than the roof at {solar.roofDaily.toFixed(2)} kWh/m², and{' '}
                <strong className="font-semibold text-ink-800">
                  {(solar.facades[0].daily / Math.max(0.01, solar.facades[3].daily)).toFixed(1)}×
                </strong>{' '}
                what the north façade sees. A generic shelter specification cannot capture that;
                a solar-geometry model applied to the actual site can.
              </p>
              <div className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5 sm:grid-cols-4">
                {solar.facades.map((f) => (
                  <div key={f.orientation} className="flex items-baseline justify-between gap-2 border-t border-hairline pt-1.5">
                    <span className="text-2xs text-ink-500">{f.orientation}</span>
                    <span className="tabular text-xs font-semibold text-ink-800">
                      {f.daily.toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
              <Note className="mt-2">Daily incident solar energy per m² of vertical façade.</Note>
            </div>
          </div>
        </Card>

        <Card className="px-5 py-4">
          <SectionLabel>Go straight to</SectionLabel>
          <ul className="mt-3 space-y-2">
            {[
              { id: 'autopsy' as const, label: 'Thermal Autopsy', icon: Stethoscope, body: 'Why comfort is being lost' },
              { id: 'optimizer' as const, label: 'Passive Design Optimizer', icon: Target, body: 'Baseline against optimised' },
            ].map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setPage(item.id)}
                  className="flex w-full items-center gap-3 rounded border border-hairline bg-canvas px-3 py-2.5 text-left transition-colors hover:border-teal-400 hover:bg-teal-50"
                >
                  <item.icon size={15} strokeWidth={1.9} className="shrink-0 text-teal-600" />
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-ink-900">{item.label}</span>
                    <span className="block text-2xs text-ink-500">{item.body}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Note className="mt-3">
            Both pages need a simulation first — either page will offer to run one.
          </Note>
        </Card>
      </section>
    </div>
  );
}

/**
 * Hero illustration: the same shelter under day and night conditions, showing
 * gain entering through the aperture, storage in the mass, and loss through
 * the envelope after sunset.
 */
function HeroScene() {
  return (
    <svg viewBox="0 0 520 290" className="w-full" role="img" aria-label="A shelter collecting solar heat by day through a south aperture, storing it in thermal mass, and losing it through roof, walls and openings at night.">
      <defs>
        <linearGradient id="heroSky" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#EAF2FA" />
          <stop offset="52%" stopColor="#F3F1EA" />
          <stop offset="100%" stopColor="#E3E6EC" />
        </linearGradient>
        <pattern id="heroGround" width="7" height="7" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
          <line x1="0" y1="0" x2="0" y2="7" stroke="#CFCBBF" strokeWidth="1" />
        </pattern>
        <marker id="heroIn" markerWidth="7" markerHeight="7" refX="5.4" refY="3.5" orient="auto">
          <path d="M0 0.6 L6.2 3.5 L0 6.4 z" fill="#eb6834" />
        </marker>
        <marker id="heroOut" markerWidth="7" markerHeight="7" refX="5.4" refY="3.5" orient="auto">
          <path d="M0 0.6 L6.2 3.5 L0 6.4 z" fill="#2a78d6" />
        </marker>
      </defs>

      <rect width="520" height="238" fill="url(#heroSky)" />

      {/* Sun arc */}
      <path d="M56 148 Q 260 24 464 148" fill="none" stroke="#D8D3C6" strokeWidth="1.2" strokeDasharray="3 5" />
      <circle cx="150" cy="74" r="14" fill="#F2B441" />
      <circle cx="150" cy="74" r="21" fill="#F2B441" opacity="0.16" />
      <path d="M0 0a10 10 0 1 0 11.3 14.2A11.8 11.8 0 0 1 0 0z" transform="translate(424 66)" fill="#9FA9B4" />

      <text x="150" y="42" textAnchor="middle" fontSize="9" fontWeight="600" fill="#A9814A" letterSpacing="0.7">
        DAY
      </text>
      <text x="430" y="42" textAnchor="middle" fontSize="9" fontWeight="600" fill="#8A93A0" letterSpacing="0.7">
        NIGHT
      </text>

      {/* Ground */}
      <rect x="0" y="238" width="520" height="52" fill="#EFECE3" />
      <rect x="0" y="238" width="520" height="52" fill="url(#heroGround)" opacity="0.5" />
      <line x1="0" y1="238" x2="520" y2="238" stroke="#B9B4A6" strokeWidth="1.4" />

      {/* Shelter */}
      <rect x="196" y="126" width="132" height="112" fill="#FFFFFF" stroke="#7E8A93" strokeWidth="1.4" />
      <rect x="186" y="114" width="152" height="14" fill="#B9C2C9" stroke="#7E8A93" strokeWidth="1.2" />
      <rect x="186" y="104" width="152" height="10" fill="#F2EFE4" stroke="#C9C2AC" strokeWidth="1" />
      <text x="262" y="99" textAnchor="middle" fontSize="8" fill="#8496A6" letterSpacing="0.5">
        INSULATED ROOF
      </text>

      {/* Aperture */}
      <rect x="190" y="150" width="10" height="54" fill="#DCEAF6" stroke="#6E93B4" strokeWidth="1.3" />
      <text x="184" y="146" textAnchor="end" fontSize="8" fill="#5B7186" fontWeight="600">
        SOUTH APERTURE
      </text>

      {/* Thermal mass */}
      <rect x="200" y="220" width="124" height="18" fill="#C4BBA4" stroke="#A9A08A" strokeWidth="1" />
      <text x="262" y="215" textAnchor="middle" fontSize="8" fill="#8496A6" letterSpacing="0.5">
        THERMAL MASS — STORES DAYTIME GAIN
      </text>

      {/* Solar gain in */}
      {[0, 1, 2].map((i) => (
        <line
          key={i}
          x1={112 + i * 6}
          y1={104 + i * 22}
          x2={206}
          y2={158 + i * 18}
          stroke="#eb6834"
          strokeWidth="2"
          markerEnd="url(#heroIn)"
        />
      ))}
      <text x="118" y="196" fontSize="9" fill="#CE6B2C" fontWeight="600">
        Solar gain in
      </text>

      {/* Losses out */}
      <line x1="262" y1="100" x2="262" y2="66" stroke="#2a78d6" strokeWidth="3.4" markerEnd="url(#heroOut)" />
      <line x1="332" y1="160" x2="380" y2="160" stroke="#2a78d6" strokeWidth="2.6" markerEnd="url(#heroOut)" />
      <line x1="332" y1="196" x2="380" y2="196" stroke="#2a78d6" strokeWidth="1.8" markerEnd="url(#heroOut)" />
      <text x="386" y="164" fontSize="9" fill="#2a78d6" fontWeight="600">
        Heat lost
      </text>
      <text x="386" y="200" fontSize="9" fill="#2a78d6" fontWeight="600">
        after sunset
      </text>

      {/* Ground loss */}
      <line x1="262" y1="244" x2="262" y2="272" stroke="#2a78d6" strokeWidth="1.6" markerEnd="url(#heroOut)" opacity="0.7" />
    </svg>
  );
}
