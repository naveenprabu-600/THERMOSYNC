/**
 * Chart tokens.
 *
 * Series hues are the first three slots of a categorical palette validated for
 * colour-vision deficiency (worst all-pairs ΔE 9.2 deutan, 24.0 normal on a
 * light surface). They are assigned by entity and never by rank, so a series
 * keeps its colour wherever it appears in the application.
 */

export const SERIES = {
  /** Outdoor dry-bulb temperature */
  outdoor: '#2a78d6',
  /** Indoor temperature of the design currently loaded */
  indoor: '#eb6834',
  /** Indoor temperature of the optimised design */
  optimized: '#1baf7a',
} as const;

export const CHART = {
  grid: '#E4E1D9',
  axis: '#C7C3B8',
  axisText: '#8496A6',
  /** Region annotation for the target habitability band — a status tint,
   *  legitimate here because the colour genuinely means "good". */
  comfortFill: '#E7F1E9',
  comfortEdge: '#BFD6C5',
  /** Region annotation for the hours before sunrise and after sunset */
  nightFill: '#EBEEF2',
  annotation: '#A9B7C3',
  annotationText: '#5B7186',
  surface: '#FFFFFF',
} as const;

/**
 * Sequential ramp for magnitude encoding (the design-space heatmap).
 * One hue, light to dark — never a rainbow.
 */
export const SEQUENTIAL_BLUE = [
  '#cde2fb',
  '#b7d3f6',
  '#9ec5f4',
  '#86b6ef',
  '#6da7ec',
  '#5598e7',
  '#3987e5',
  '#2a78d6',
  '#256abf',
  '#1c5cab',
  '#184f95',
  '#104281',
  '#0d366b',
] as const;

/** Neutral used for de-emphasised bars in an emphasis chart. */
export const MUTED_MARK = '#C9CEC8';

export const TONE_STYLES = {
  critical: {
    ring: 'border-ember-100',
    dot: 'bg-ember-500',
    chip: 'bg-ember-50 text-ember-600',
    label: 'Critical',
  },
  warning: {
    ring: 'border-hairline',
    dot: 'bg-cobalt-400',
    chip: 'bg-cobalt-50 text-cobalt-600',
    label: 'Advisory',
  },
  positive: {
    ring: 'border-teal-100',
    dot: 'bg-teal-500',
    chip: 'bg-teal-50 text-teal-700',
    label: 'Confirmed',
  },
  neutral: {
    ring: 'border-hairline',
    dot: 'bg-ink-300',
    chip: 'bg-canvas text-ink-500',
    label: 'Note',
  },
} as const;

/** Interpolates a value onto the sequential ramp. */
export function rampColor(value: number, min: number, max: number): string {
  if (!Number.isFinite(value) || max - min < 1e-9) return SEQUENTIAL_BLUE[0];
  const t = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const index = Math.round(t * (SEQUENTIAL_BLUE.length - 1));
  return SEQUENTIAL_BLUE[index];
}

/** Ink that stays legible on a given ramp step. */
export function rampInk(value: number, min: number, max: number): string {
  if (!Number.isFinite(value) || max - min < 1e-9) return '#0E2033';
  const t = Math.max(0, Math.min(1, (value - min) / (max - min)));
  return t > 0.55 ? '#FFFFFF' : '#0E2033';
}
