import { CircleCheck, Loader2, MapPin, Mountain, PlayCircle } from 'lucide-react';
import { useSimulation } from '../state/SimulationContext';
import { Button } from './ui';

export function TopBar() {
  const { climate, hasRun, isRunning, isOptimizing, loadDemo } = useSimulation();

  const status = isRunning
    ? { label: 'Simulating…', tone: 'busy' as const }
    : isOptimizing
      ? { label: 'Searching designs…', tone: 'busy' as const }
      : hasRun
        ? { label: 'Simulation complete', tone: 'ready' as const }
        : { label: 'Simulation ready', tone: 'idle' as const };

  return (
    <header className="no-print flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-hairline bg-surface px-6 py-3">
      <div className="flex items-baseline gap-2.5">
        <p className="text-sm font-semibold tracking-tight text-ink-900">THERMOSYNC</p>
        <span className="hidden text-xs text-ink-400 sm:inline">Passive Shelter Intelligence</span>
      </div>

      <div className="ml-auto flex flex-wrap items-center gap-2.5">
        <span className="inline-flex items-center gap-1.5 rounded border border-hairline bg-canvas px-2.5 py-1 text-2xs font-semibold text-ink-600">
          <MapPin size={12} strokeWidth={2} className="text-teal-600" />
          {climate.region}
        </span>
        <span className="hidden items-center gap-1.5 rounded border border-hairline bg-canvas px-2.5 py-1 text-2xs font-semibold text-ink-600 md:inline-flex">
          <Mountain size={12} strokeWidth={2} className="text-ink-400" />
          {climate.altitude.toLocaleString()} m · {climate.season}
        </span>

        <span
          className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-2xs font-semibold ${
            status.tone === 'busy'
              ? 'border-cobalt-100 bg-cobalt-50 text-cobalt-600'
              : status.tone === 'ready'
                ? 'border-teal-100 bg-teal-50 text-teal-700'
                : 'border-hairline bg-canvas text-ink-500'
          }`}
        >
          {status.tone === 'busy' ? (
            <Loader2 size={12} strokeWidth={2.4} className="animate-spin" />
          ) : (
            <CircleCheck size={12} strokeWidth={2.2} />
          )}
          {status.label}
        </span>

        <Button variant="secondary" icon={PlayCircle} onClick={loadDemo} disabled={isRunning}>
          Load Ladakh Demo
        </Button>
      </div>
    </header>
  );
}
