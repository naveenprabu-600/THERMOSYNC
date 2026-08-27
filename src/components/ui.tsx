import type { ComponentType, ReactNode } from 'react';
import { ArrowRight, type LucideProps } from 'lucide-react';

/* ------------------------------------------------------------------ */
/* Layout primitives                                                   */
/* ------------------------------------------------------------------ */

export function Card({
  children,
  className = '',
  as: Tag = 'section',
}: {
  children: ReactNode;
  className?: string;
  as?: 'section' | 'div' | 'article';
}) {
  return <Tag className={`card ${className}`}>{children}</Tag>;
}

export function CardHeader({
  title,
  subtitle,
  action,
  icon: Icon,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
  icon?: ComponentType<LucideProps>;
}) {
  return (
    <header className="flex items-start justify-between gap-4 border-b border-hairline px-5 py-4">
      <div className="flex min-w-0 items-start gap-3">
        {Icon ? (
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded border border-hairline bg-canvas text-teal-600">
            <Icon size={15} strokeWidth={1.9} />
          </span>
        ) : null}
        <div className="min-w-0">
          <h2 className="text-sm font-semibold tracking-tight text-ink-900">{title}</h2>
          {subtitle ? <p className="mt-0.5 text-xs leading-relaxed text-ink-500">{subtitle}</p> : null}
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}

export function SectionLabel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <p className={`label-xs ${className}`}>{children}</p>;
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  action,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  action?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-5">
      <div className="max-w-2xl">
        <SectionLabel>{eyebrow}</SectionLabel>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink-900">{title}</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-ink-500">{subtitle}</p>
      </div>
      {action ? <div className="shrink-0 pb-0.5">{action}</div> : null}
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* Buttons & chips                                                     */
/* ------------------------------------------------------------------ */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'accent';

const BUTTON_STYLES: Record<ButtonVariant, string> = {
  primary:
    'bg-teal-600 text-white border-teal-600 hover:bg-teal-700 hover:border-teal-700 disabled:bg-ink-300 disabled:border-ink-300',
  accent:
    'bg-ember-500 text-white border-ember-500 hover:bg-ember-600 hover:border-ember-600 disabled:bg-ink-300 disabled:border-ink-300',
  secondary:
    'bg-surface text-ink-800 border-hairline hover:border-ink-300 hover:bg-canvas disabled:text-ink-300',
  ghost:
    'bg-transparent text-ink-700 border-transparent hover:bg-white hover:border-hairline disabled:text-ink-300',
};

export function Button({
  children,
  onClick,
  variant = 'secondary',
  icon: Icon,
  iconRight,
  disabled,
  className = '',
  type = 'button',
  title,
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: ButtonVariant;
  icon?: ComponentType<LucideProps>;
  iconRight?: boolean;
  disabled?: boolean;
  className?: string;
  type?: 'button' | 'submit';
  title?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`inline-flex items-center justify-center gap-2 rounded border px-3.5 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed ${BUTTON_STYLES[variant]} ${className}`}
    >
      {Icon && !iconRight ? <Icon size={14} strokeWidth={2.1} /> : null}
      {children}
      {Icon && iconRight ? <Icon size={14} strokeWidth={2.1} /> : null}
    </button>
  );
}

export function CtaButton({
  children,
  onClick,
  className = '',
}: {
  children: ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`group inline-flex items-center gap-2.5 rounded border border-teal-600 bg-teal-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-700 hover:border-teal-700 ${className}`}
    >
      {children}
      <ArrowRight
        size={16}
        strokeWidth={2.2}
        className="transition-transform group-hover:translate-x-0.5"
      />
    </button>
  );
}

export function Badge({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: ReactNode;
  tone?: 'neutral' | 'teal' | 'ember' | 'cobalt' | 'moss';
  className?: string;
}) {
  const tones = {
    neutral: 'bg-canvas text-ink-500 border-hairline',
    teal: 'bg-teal-50 text-teal-700 border-teal-100',
    ember: 'bg-ember-50 text-ember-600 border-ember-100',
    cobalt: 'bg-cobalt-50 text-cobalt-600 border-cobalt-100',
    moss: 'bg-teal-50 text-teal-700 border-teal-100',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-2xs font-semibold ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Data display                                                        */
/* ------------------------------------------------------------------ */

export function KeyValue({
  label,
  value,
  hint,
  className = '',
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  className?: string;
}) {
  return (
    <div className={`flex items-baseline justify-between gap-3 py-1.5 ${className}`}>
      <dt className="text-xs text-ink-500">{label}</dt>
      <dd className="tabular text-right text-xs font-semibold text-ink-800">
        {value}
        {hint ? <span className="ml-1.5 font-normal text-ink-400">{hint}</span> : null}
      </dd>
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
}: {
  icon: ComponentType<LucideProps>;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="card flex flex-col items-center justify-center px-8 py-16 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-full border border-hairline bg-canvas text-ink-400">
        <Icon size={19} strokeWidth={1.7} />
      </span>
      <h3 className="mt-4 text-sm font-semibold text-ink-900">{title}</h3>
      <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-ink-500">{body}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

/** A horizontal rule carrying a small technical caption. */
export function Note({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <p className={`text-2xs leading-relaxed text-ink-400 ${className}`}>{children}</p>
  );
}

/* ------------------------------------------------------------------ */
/* Formatting helpers used across pages                                */
/* ------------------------------------------------------------------ */

/** Signed value with an explicit sign and fixed decimals, e.g. "+3.2". */
export function signed(value: number, decimals = 1): string {
  const rounded = Number(value.toFixed(decimals));
  if (Object.is(rounded, -0) || rounded === 0) return `0${decimals > 0 ? `.${'0'.repeat(decimals)}` : ''}`;
  return `${rounded > 0 ? '+' : '−'}${Math.abs(rounded).toFixed(decimals)}`;
}

/** Tailwind text colour for a delta, given which direction is an improvement. */
export function deltaTone(delta: number, higherIsBetter: boolean, epsilon = 0.05): string {
  if (Math.abs(delta) < epsilon) return 'text-ink-400';
  const good = higherIsBetter ? delta > 0 : delta < 0;
  return good ? 'text-teal-700' : 'text-ember-600';
}

export const clockLabel = (hour: number) =>
  `${String(Math.floor(((hour % 24) + 24) % 24)).padStart(2, '0')}:00`;

export const decimalClock = (hour: number) => {
  const h = Math.floor(hour);
  const m = Math.round((hour - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};
