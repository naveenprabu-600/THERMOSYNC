import type { ComponentType } from 'react';
import {
  Activity,
  FileText,
  Grid3x3,
  LayoutDashboard,
  type LucideProps,
  Ruler,
  Stethoscope,
  Target,
  Waypoints,
} from 'lucide-react';
import type { PageId } from '../state/SimulationContext';
import { useSimulation } from '../state/SimulationContext';

interface NavItem {
  id: PageId;
  label: string;
  icon: ComponentType<LucideProps>;
  group: string;
}

const NAV: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'Start' },
  { id: 'design-lab', label: 'Design Lab', icon: Ruler, group: 'Model' },
  { id: 'simulation', label: 'Simulation', icon: Activity, group: 'Model' },
  { id: 'autopsy', label: 'Thermal Autopsy', icon: Stethoscope, group: 'Diagnose' },
  { id: 'optimizer', label: 'Optimizer', icon: Target, group: 'Improve' },
  { id: 'what-if', label: 'What-If Lab', icon: Waypoints, group: 'Improve' },
  { id: 'design-space', label: 'Design Space', icon: Grid3x3, group: 'Improve' },
  { id: 'report', label: 'Design Report', icon: FileText, group: 'Deliver' },
];

export function Sidebar() {
  const { page, setPage, hasRun } = useSimulation();

  let lastGroup = '';

  return (
    <nav
      aria-label="Primary"
      className="no-print flex h-full w-56 shrink-0 flex-col border-r border-hairline bg-surface"
    >
      <div className="flex items-center gap-2.5 border-b border-hairline px-4 py-4">
        <Mark />
        <div className="min-w-0">
          <p className="text-sm font-semibold leading-none tracking-tight text-ink-900">
            ThermoSync
          </p>
          <p className="mt-1 text-2xs leading-none text-ink-400">Passive Shelter Intelligence</p>
        </div>
      </div>

      <ul className="flex-1 overflow-y-auto px-2.5 py-3">
        {NAV.map((item) => {
          const showGroup = item.group !== lastGroup;
          lastGroup = item.group;
          const active = page === item.id;
          const Icon = item.icon;
          const dimmed = !hasRun && item.id !== 'overview' && item.id !== 'design-lab';

          return (
            <li key={item.id}>
              {showGroup ? (
                <p className="label-xs px-2 pb-1.5 pt-3 first:pt-0">{item.group}</p>
              ) : null}
              <button
                type="button"
                onClick={() => setPage(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex w-full items-center gap-2.5 rounded px-2 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-teal-50 text-teal-700'
                    : `${dimmed ? 'text-ink-300' : 'text-ink-600'} hover:bg-canvas hover:text-ink-900`
                }`}
              >
                <Icon size={15} strokeWidth={active ? 2.2 : 1.8} className="shrink-0" />
                <span className="truncate">{item.label}</span>
                {active ? (
                  <span aria-hidden="true" className="ml-auto h-3.5 w-0.5 rounded-full bg-teal-600" />
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>

      <div className="border-t border-hairline px-4 py-3">
        <p className="text-2xs font-semibold text-ink-500">Prototype v1.0</p>
        <p className="mt-0.5 text-2xs leading-relaxed text-ink-300">
          Simplified energy-balance model
        </p>
      </div>
    </nav>
  );
}

export function Mark({ size = 30 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      aria-hidden="true"
      className="shrink-0 rounded"
    >
      <rect width="32" height="32" rx="7" fill="#0E6A73" />
      <path d="M8 21 16 9l8 12z" fill="none" stroke="#F5F4F0" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M12 21h8" stroke="#E08B4E" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
