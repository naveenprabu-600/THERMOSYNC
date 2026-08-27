import { useEffect, useRef } from 'react';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { SimulationProvider, useSimulation, type PageId } from './state/SimulationContext';
import { Overview } from './pages/Overview';
import { DesignLab } from './pages/DesignLab';
import { Simulation } from './pages/Simulation';
import { ThermalAutopsy } from './pages/ThermalAutopsy';
import { Optimizer } from './pages/Optimizer';
import { WhatIfLab } from './pages/WhatIfLab';
import { DesignSpace } from './pages/DesignSpace';
import { DesignReport } from './pages/DesignReport';

const PAGES: Record<PageId, () => JSX.Element> = {
  overview: Overview,
  'design-lab': DesignLab,
  simulation: Simulation,
  autopsy: ThermalAutopsy,
  optimizer: Optimizer,
  'what-if': WhatIfLab,
  'design-space': DesignSpace,
  report: DesignReport,
};

function Shell() {
  const { page } = useSimulation();
  const main = useRef<HTMLElement>(null);
  const Page = PAGES[page];

  // Each page is a full context switch, so return the reader to the top.
  useEffect(() => {
    main.current?.scrollTo({ top: 0 });
  }, [page]);

  return (
    <div className="flex h-screen overflow-hidden bg-canvas">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <main ref={main} className="flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[1500px] px-6 py-6">
            <Page />
          </div>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <SimulationProvider>
      <Shell />
    </SimulationProvider>
  );
}
