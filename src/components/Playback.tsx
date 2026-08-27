import { useEffect, useRef, useState } from 'react';
import { Pause, Play, Sun, Sunrise, Sunset, Thermometer } from 'lucide-react';
import type { SimulationResult } from '../engine/types';
import { solarWindow } from '../engine/thermalAnalysis';
import { clockLabel, decimalClock } from './ui';

/** 24-hour scrubber driving the shelter schematic. */
export function usePlayback(initial = 14) {
  const [hour, setHour] = useState(initial);
  const [playing, setPlaying] = useState(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (!playing) return;
    timer.current = window.setInterval(() => setHour((h) => (h + 1) % 24), 620);
    return () => {
      if (timer.current !== null) window.clearInterval(timer.current);
    };
  }, [playing]);

  return { hour, setHour, playing, setPlaying };
}

export function PlaybackBar({
  result,
  hour,
  onHour,
  playing,
  onPlaying,
}: {
  result: SimulationResult;
  hour: number;
  onHour: (hour: number) => void;
  playing: boolean;
  onPlaying: (playing: boolean) => void;
}) {
  const step = result.hours[Math.round(((hour % 24) + 24) % 24)];
  const sun = solarWindow(result.climate);
  const daylight = hour + 0.5 >= sun.sunrise && hour + 0.5 <= sun.sunset;
  const inBand = step.indoor >= result.comfortMin && step.indoor <= result.comfortMax;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => onPlaying(!playing)}
          aria-label={playing ? 'Pause 24-hour playback' : 'Play 24-hour playback'}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-hairline bg-surface text-teal-700 transition-colors hover:border-teal-400 hover:bg-teal-50"
        >
          {playing ? <Pause size={14} strokeWidth={2.2} /> : <Play size={14} strokeWidth={2.2} />}
        </button>
        <span className="tabular w-14 shrink-0 text-sm font-semibold text-ink-900">
          {clockLabel(hour)}
        </span>
        <input
          type="range"
          min={0}
          max={23}
          step={1}
          value={hour}
          aria-label="Hour of day"
          onChange={(e) => {
            onPlaying(false);
            onHour(Number(e.target.value));
          }}
        />
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-2xs text-ink-500">
        <span className="inline-flex items-center gap-1.5">
          {daylight ? (
            <Sun size={12} strokeWidth={2} className="text-ember-500" />
          ) : (
            <Thermometer size={12} strokeWidth={2} className="text-cobalt-500" />
          )}
          {daylight ? 'Daylight — solar gain active' : 'Night — envelope losing heat'}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Sunrise size={12} strokeWidth={2} className="text-ink-300" />
          {decimalClock(sun.sunrise)}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Sunset size={12} strokeWidth={2} className="text-ink-300" />
          {decimalClock(sun.sunset)}
        </span>
        <span className="tabular ml-auto">
          Solar on façade{' '}
          <strong className="font-semibold text-ink-800">
            {Math.round(step.facadeIrradiance)} W/m²
          </strong>
        </span>
        <span
          className={`tabular rounded border px-2 py-0.5 font-semibold ${
            inBand
              ? 'border-teal-100 bg-teal-50 text-teal-700'
              : 'border-ember-100 bg-ember-50 text-ember-600'
          }`}
        >
          {inBand ? 'Within band' : 'Outside band'} · {step.indoor.toFixed(1)} °C
        </span>
      </div>
    </div>
  );
}
