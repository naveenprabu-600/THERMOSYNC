import { useId, type ReactNode } from 'react';

/* ------------------------------------------------------------------ */
/* Form controls                                                       */
/* ------------------------------------------------------------------ */

export function ControlGroup({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <p className="label-xs">{label}</p>
        {hint ? <span className="text-2xs text-ink-400">{hint}</span> : null}
      </div>
      {children}
    </div>
  );
}

export function SliderField({
  label,
  value,
  min,
  max,
  step,
  onChange,
  format,
  hint,
  marks,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
  hint?: string;
  marks?: string[];
}) {
  const id = useId();
  const display = format ? format(value) : String(value);
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="label-xs">
          {label}
        </label>
        <span className="tabular text-xs font-semibold text-ink-800">{display}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <div className="flex items-center justify-between text-2xs text-ink-400">
        {marks ? (
          marks.map((m) => <span key={m}>{m}</span>)
        ) : (
          <>
            <span>{format ? format(min) : min}</span>
            <span>{format ? format(max) : max}</span>
          </>
        )}
      </div>
      {hint ? <p className="text-2xs leading-relaxed text-ink-400">{hint}</p> : null}
    </div>
  );
}

export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
  hint,
  columns,
}: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
  hint?: string;
  columns?: number;
}) {
  const cols = columns ?? options.length;
  return (
    <div className="space-y-2">
      <p className="label-xs">{label}</p>
      <div
        role="radiogroup"
        aria-label={label}
        className="grid gap-1 rounded border border-hairline bg-canvas p-1"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      >
        {options.map((option) => {
          const active = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(option.value)}
              className={`rounded px-2 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'bg-surface text-ink-900 shadow-card ring-1 ring-hairline'
                  : 'text-ink-500 hover:text-ink-800'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
      {hint ? <p className="text-2xs leading-relaxed text-ink-400">{hint}</p> : null}
    </div>
  );
}

export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
  hint,
}: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string; sub?: string }>;
  onChange: (value: T) => void;
  hint?: string;
}) {
  const id = useId();
  const selected = options.find((o) => o.value === value);
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="label-xs block">
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value as T)}
          className="w-full appearance-none rounded border border-hairline bg-surface px-3 py-2 pr-8 text-xs font-medium text-ink-800 transition-colors hover:border-ink-300"
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <svg
          aria-hidden="true"
          viewBox="0 0 12 12"
          className="pointer-events-none absolute right-3 top-1/2 h-2.5 w-2.5 -translate-y-1/2 text-ink-400"
        >
          <path d="M2 4.5 6 8.5 10 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      {selected?.sub ? <p className="text-2xs leading-relaxed text-ink-400">{selected.sub}</p> : null}
      {hint ? <p className="text-2xs leading-relaxed text-ink-400">{hint}</p> : null}
    </div>
  );
}

/** Compass-style orientation picker — clearer than a dropdown for direction. */
export function OrientationPicker<T extends string>({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  hint?: string;
}) {
  const cell =
    'flex h-8 items-center justify-center rounded text-xs font-medium transition-colors';
  const styleFor = (dir: string) =>
    dir === value
      ? `${cell} bg-teal-600 text-white`
      : `${cell} bg-canvas text-ink-500 hover:text-ink-900 hover:bg-white ring-1 ring-hairline`;

  return (
    <div className="space-y-2">
      <p className="label-xs">{label}</p>
      <div
        role="radiogroup"
        aria-label={label}
        className="grid grid-cols-3 grid-rows-3 gap-1 rounded border border-hairline bg-surface p-1.5"
      >
        <span />
        <button type="button" role="radio" aria-checked={value === 'North'} className={styleFor('North')} onClick={() => onChange('North' as T)}>
          N
        </button>
        <span />
        <button type="button" role="radio" aria-checked={value === 'West'} className={styleFor('West')} onClick={() => onChange('West' as T)}>
          W
        </button>
        <span className="flex items-center justify-center text-2xs font-semibold text-ink-300">
          ✳
        </span>
        <button type="button" role="radio" aria-checked={value === 'East'} className={styleFor('East')} onClick={() => onChange('East' as T)}>
          E
        </button>
        <span />
        <button type="button" role="radio" aria-checked={value === 'South'} className={styleFor('South')} onClick={() => onChange('South' as T)}>
          S
        </button>
        <span />
      </div>
      {hint ? <p className="text-2xs leading-relaxed text-ink-400">{hint}</p> : null}
    </div>
  );
}

export function NumberStepper({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (value: number) => void;
}) {
  const id = useId();
  const clamp = (v: number) => Math.min(max, Math.max(min, Math.round(v / step) * step));
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="label-xs block">
        {label}
      </label>
      <div className="flex items-stretch overflow-hidden rounded border border-hairline bg-surface">
        <button
          type="button"
          aria-label={`Decrease ${label}`}
          onClick={() => onChange(clamp(value - step))}
          disabled={value <= min}
          className="w-7 shrink-0 border-r border-hairline text-xs text-ink-500 transition-colors hover:bg-canvas hover:text-ink-900 disabled:text-ink-300 disabled:hover:bg-surface"
        >
          −
        </button>
        <span id={id} className="tabular flex-1 py-1.5 text-center text-xs font-semibold text-ink-800">
          {value.toFixed(step < 1 ? 2 : 0).replace(/\.00$/, '')} {unit}
        </span>
        <button
          type="button"
          aria-label={`Increase ${label}`}
          onClick={() => onChange(clamp(value + step))}
          disabled={value >= max}
          className="w-7 shrink-0 border-l border-hairline text-xs text-ink-500 transition-colors hover:bg-canvas hover:text-ink-900 disabled:text-ink-300 disabled:hover:bg-surface"
        >
          +
        </button>
      </div>
    </div>
  );
}
