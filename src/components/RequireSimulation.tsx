import type { ReactNode } from 'react';
import { Loader2, Play, Waves } from 'lucide-react';
import { useSimulation } from '../state/SimulationContext';
import { Button, EmptyState } from './ui';

/**
 * Gate for the analysis pages. Nothing downstream shows numbers until the user
 * has actually run the model once — a chart that appears before anyone asked
 * for it invites the assumption that it was hard-coded.
 */
export function RequireSimulation({ children }: { children: ReactNode }) {
  const { hasRun, isRunning, runSimulation, setPage } = useSimulation();

  if (isRunning) {
    return (
      <div className="card flex flex-col items-center justify-center px-8 py-20 text-center">
        <Loader2 size={22} strokeWidth={2} className="animate-spin text-teal-600" />
        <p className="mt-4 text-sm font-semibold text-ink-900">Integrating the energy balance…</p>
        <p className="mt-1.5 text-xs text-ink-500">
          Five-minute steps over five daily cycles to periodic steady state.
        </p>
      </div>
    );
  }

  if (!hasRun) {
    return (
      <EmptyState
        icon={Waves}
        title="No simulation has been run yet"
        body="Configure the shelter in the Design Lab, or run the current design straight away. Every page in the application reads from the same simulation result."
        action={
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button variant="primary" icon={Play} onClick={() => runSimulation('simulation')}>
              Run thermal simulation
            </Button>
            <Button variant="secondary" onClick={() => setPage('design-lab')}>
              Open Design Lab
            </Button>
          </div>
        }
      />
    );
  }

  return <>{children}</>;
}
