import type { FodmapLevel, FodmapProfile } from '../types/kalo';
import {
  evaluateFodmapProfile,
  FODMAP_LEVEL_LABELS,
} from '../lib/fodmapEngine';

export function FodmapBadge({
  level,
  compact = false,
  labelOverride,
}: {
  level: FodmapLevel;
  compact?: boolean;
  labelOverride?: string;
}) {
  const styles: Record<
    FodmapLevel,
    { bg: string; text: string; dot: string }
  > = {
    low: {
      bg: 'bg-sage-soft',
      text: 'text-sage',
      dot: 'bg-sage',
    },
    moderate: {
      bg: 'bg-amber-soft',
      text: 'text-amber',
      dot: 'bg-amber',
    },
    high: {
      bg: 'bg-rust-soft',
      text: 'text-rust',
      dot: 'bg-rust',
    },
  };

  const s = styles[level];
  const text = labelOverride ?? (compact && level === 'low' ? 'FODMAP OK' : FODMAP_LEVEL_LABELS[level]);

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-medium ${s.bg} ${s.text} ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      <span>{text}</span>
    </span>
  );
}

export function FodmapSixBars({
  profile,
  compact = false,
}: {
  profile: FodmapProfile | undefined;
  compact?: boolean;
}) {
  const evaluation = evaluateFodmapProfile(profile);

  return (
    <div className={`grid grid-cols-2 ${compact ? 'gap-2' : 'gap-2.5'}`}>
      {evaluation.subgroups.map((sg) => {
        const barColor =
          sg.level === 'low'
            ? 'bg-sage'
            : sg.level === 'moderate'
              ? 'bg-amber'
              : 'bg-rust';
        const textColor =
          sg.level === 'low'
            ? 'text-sage'
            : sg.level === 'moderate'
              ? 'text-amber'
              : 'text-rust';
        const clampedWidth = Math.min(100, Math.max(sg.percent > 0 ? 5 : 0, sg.percent));

        return (
          <div
            key={sg.subgroup}
            className="rounded-2xl bg-subtle/80 px-3 py-2 border border-line/60"
          >
            <div className="flex items-center justify-between gap-1 text-xs mb-1.5">
              <span className="font-medium text-ink truncate">{sg.label}</span>
              <span className={`num font-semibold ${textColor}`}>
                {sg.percent}%
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-track overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                style={{ width: `${clampedWidth}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
