import { CircuitBoard } from 'lucide-react';
import type { Insight } from '../engine/insights';
import { TONE_STYLES } from '../theme';
import { SectionLabel } from './ui';

export function InsightCard({ insight }: { insight: Insight }) {
  const tone = TONE_STYLES[insight.tone];
  return (
    <article className={`card print-block px-4 py-3.5 ${tone.ring}`}>
      <div className="flex items-center gap-2">
        <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
        <span className={`rounded px-1.5 py-0.5 text-2xs font-semibold uppercase tracking-label ${tone.chip}`}>
          {tone.label}
        </span>
      </div>
      <h3 className="mt-2 text-sm font-semibold leading-snug text-ink-900">{insight.title}</h3>
      <p className="mt-1.5 text-xs leading-relaxed text-ink-600">{insight.body}</p>
      <p className="tabular mt-2.5 border-t border-hairline pt-2 text-2xs text-ink-400">
        {insight.evidence}
      </p>
    </article>
  );
}

export function InsightHeader({ count }: { count: number }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        <span className="flex h-7 w-7 items-center justify-center rounded border border-hairline bg-canvas text-teal-600">
          <CircuitBoard size={15} strokeWidth={1.9} />
        </span>
        <div>
          <SectionLabel>ThermoSync Engineering Insight</SectionLabel>
          <p className="mt-0.5 text-xs text-ink-500">
            {count} finding{count === 1 ? '' : 's'} from a deterministic rule set over the
            simulation output — no external model, no generated numbers.
          </p>
        </div>
      </div>
    </div>
  );
}
