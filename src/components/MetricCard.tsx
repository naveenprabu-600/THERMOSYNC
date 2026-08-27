import type { ComponentType, ReactNode } from 'react';
import type { LucideProps } from 'lucide-react';
import { deltaTone, signed } from './ui';

/**
 * A single figure with its unit and a line of context. When the story is one
 * number, the number is the chart — these tiles carry the headline results and
 * the charts carry the shape.
 */
export function MetricCard({
  label,
  value,
  unit,
  hint,
  icon: Icon,
  emphasis = false,
  delta,
  deltaHigherIsBetter = true,
  deltaUnit,
}: {
  label: string;
  value: string;
  unit?: string;
  hint?: string;
  icon?: ComponentType<LucideProps>;
  emphasis?: boolean;
  delta?: number;
  deltaHigherIsBetter?: boolean;
  deltaUnit?: string;
}) {
  return (
    <div
      className={`card px-4 py-3.5 ${emphasis ? 'border-teal-100 bg-teal-50/40' : ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="label-xs leading-snug">{label}</p>
        {Icon ? <Icon size={14} strokeWidth={1.8} className="shrink-0 text-ink-300" /> : null}
      </div>
      <p className="tabular mt-2 flex items-baseline gap-1 text-ink-900">
        <span className="text-2xl font-semibold leading-none tracking-tight">{value}</span>
        {unit ? <span className="text-xs font-medium text-ink-400">{unit}</span> : null}
      </p>
      {delta !== undefined ? (
        <p
          className={`tabular mt-1.5 text-2xs font-semibold ${deltaTone(delta, deltaHigherIsBetter)}`}
        >
          {signed(delta)} {deltaUnit ?? unit} vs baseline
        </p>
      ) : null}
      {hint ? <p className="mt-1.5 text-2xs leading-relaxed text-ink-400">{hint}</p> : null}
    </div>
  );
}

export function MetricGrid({
  children,
  columns = 5,
}: {
  children: ReactNode;
  columns?: 3 | 4 | 5;
}) {
  const cols = {
    3: 'sm:grid-cols-2 lg:grid-cols-3',
    4: 'sm:grid-cols-2 lg:grid-cols-4',
    5: 'sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5',
  }[columns];
  return <div className={`grid grid-cols-1 gap-3 ${cols}`}>{children}</div>;
}
