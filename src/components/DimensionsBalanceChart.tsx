import React, {useMemo, useState} from 'react';
import {
  DimensionAnalyticsEntry,
  TrendBucket,
  formatDurationPersian,
} from '../lib/dimensionsAnalytics';
import {NumeralSystem, getDimensionIcon} from '../types';
import {formatDigits} from '../lib/jalali';
import {AppIcon} from '../lib/icons';

export type RadarMetricId = 'score' | 'time' | 'energy' | 'completion';
export type TrendMetricId = 'energy' | 'minutes' | 'completed';

interface RealBalanceRadarSvgProps {
  dimensions: DimensionAnalyticsEntry[];
  metric: RadarMetricId;
  showSubjective: boolean;
  pairedReviewLabel: string | null;
  num: NumeralSystem;
  onSelectDimension: (dimId: string) => void;
}

function getMetricValue(d: DimensionAnalyticsEntry, metric: RadarMetricId): number {
  if (metric === 'time') return d.timeSharePercent;
  if (metric === 'energy') return d.energySharePercent;
  if (metric === 'completion') return d.completionRate;
  return d.score;
}

function formatMetricShort(
  d: DimensionAnalyticsEntry,
  metric: RadarMetricId,
  num: NumeralSystem
): string {
  const v = getMetricValue(d, metric);
  if (metric === 'score') return formatDigits(`${v}`, num);
  return formatDigits(`${v}٪`, num);
}

/**
 * Interactive SVG balance chart inspired by Wheel of Life, driven by actual recorded performance.
 * Supports optional overlay with saved subjective Monthly Wheel of Life ratings.
 */
export const RealBalanceRadarSvg: React.FC<RealBalanceRadarSvgProps> = ({
  dimensions,
  metric,
  showSubjective,
  pairedReviewLabel,
  num,
  onSelectDimension,
}) => {
  // Exclude uncategorized from the radar ring unless there are fewer than 3 real dimensions
  const chartDims = useMemo(() => {
    const real = dimensions.filter((d) => !d.isUncategorized);
    return real.length >= 2 ? real : dimensions;
  }, [dimensions]);

  const count = chartDims.length;

  const isShareMetric = metric === 'time' || metric === 'energy';
  const maxRaw = useMemo(
    () => Math.max(0, ...chartDims.map((d) => getMetricValue(d, metric))),
    [chartDims, metric]
  );

  // Normalize radius scale for share metrics so small equal shares (e.g. 14% each) remain legible
  const scaleMax = useMemo(() => {
    if (showSubjective || !isShareMetric) return 100;
    if (maxRaw <= 25) return 30;
    if (maxRaw <= 45) return 50;
    if (maxRaw <= 70) return 75;
    return 100;
  }, [showSubjective, isShareMetric, maxRaw]);

  const hasAnySubjective = useMemo(
    () => showSubjective && chartDims.some((d) => d.subjectivePercent !== null),
    [showSubjective, chartDims]
  );

  if (count === 0) {
    return (
      <div className="py-8 text-center text-xs text-[var(--text-muted)]">
        هنوز بُعدی برای نمایش وجود ندارد.
      </div>
    );
  }

  // Fallback to clean radial/horizontal comparison bars when fewer than 3 dimensions
  if (count < 3) {
    return (
      <div className="space-y-3 py-2">
        {chartDims.map((d) => {
          const val = getMetricValue(d, metric);
          const pct = Math.min(100, Math.round((val / Math.max(1, scaleMax)) * 100));
          return (
            <button
              key={d.dimension.id}
              type="button"
              onClick={() => onSelectDimension(d.dimension.id)}
              className="w-full text-right space-y-1.5 cursor-pointer group"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-extrabold text-[var(--text-primary)] group-hover:text-[var(--accent)] truncate">
                  {d.dimension.label}
                </span>
                <span className="font-black tabular-nums" style={{color: d.dimension.color}}>
                  {formatMetricShort(d, metric, num)}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[var(--border-subtle)] overflow-hidden relative">
                <div
                  className="h-full rounded-full"
                  style={{width: `${pct}%`, backgroundColor: d.dimension.color}}
                />
                {hasAnySubjective && d.subjectivePercent !== null && (
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-amber-500"
                    style={{right: `${Math.min(99, d.subjectivePercent)}%`}}
                    title={formatDigits(`چرخ ذهنی: ${d.subjectiveScore}/۱۰`, num)}
                  />
                )}
              </div>
            </button>
          );
        })}
      </div>
    );
  }

  const vw = 376;
  const vh = 308;
  const cx = vw / 2;
  const cy = vh / 2 + 2;
  const maxR = 82;
  const rings = [0.25, 0.5, 0.75, 1];
  const angleFor = (idx: number) => -Math.PI / 2 + (idx * 2 * Math.PI) / count;

  const actualPoints = chartDims
    .map((d, i) => {
      const val = getMetricValue(d, metric);
      const ratio = Math.max(0.04, Math.min(1, val / Math.max(1, scaleMax)));
      const r = val > 0 ? Math.max(5, ratio * maxR) : 2.5;
      const a = angleFor(i);
      return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
    })
    .join(' ');

  const subjectivePoints = hasAnySubjective
    ? chartDims
        .map((d, i) => {
          const sp = d.subjectivePercent ?? 0;
          const r = sp > 0 ? Math.max(4, (sp / 100) * maxR) : 2;
          const a = angleFor(i);
          return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
        })
        .join(' ')
    : '';

  return (
    <div className="space-y-2">
      <svg
        viewBox={`0 0 ${vw} ${vh}`}
        className="w-full max-w-[360px] mx-auto overflow-visible select-none"
        role="img"
        aria-label="نمودار تعادل واقعی ابعاد زندگی"
      >
        {/* Concentric rings */}
        {rings.map((ratio) => {
          const r = ratio * maxR;
          const tickVal = Math.round(scaleMax * ratio);
          return (
            <g key={ratio}>
              <circle
                cx={cx}
                cy={cy}
                r={r}
                fill="none"
                stroke="var(--border-subtle)"
                strokeDasharray={ratio === 1 ? undefined : '2.5 2.5'}
                strokeWidth={ratio === 1 ? 1.2 : 0.85}
              />
              {(ratio === 0.5 || ratio === 1) && (
                <text
                  x={cx}
                  y={cy - r - 2.5}
                  textAnchor="middle"
                  fontSize="7.5"
                  fontWeight="700"
                  fill="var(--text-muted)"
                >
                  {isShareMetric && !showSubjective
                    ? formatDigits(`${tickVal}٪`, num)
                    : formatDigits(tickVal, num)}
                </text>
              )}
            </g>
          );
        })}

        {/* Colored translucent sector wedges */}
        {chartDims.map((d, i) => {
          const val = getMetricValue(d, metric);
          if (val <= 0) return null;
          const halfStep = Math.PI / count;
          const a1 = angleFor(i) - halfStep;
          const a2 = angleFor(i) + halfStep;
          const r = Math.max(6, Math.min(1, val / Math.max(1, scaleMax)) * maxR);
          const x1 = cx + r * Math.cos(a1);
          const y1 = cy + r * Math.sin(a1);
          const x2 = cx + r * Math.cos(a2);
          const y2 = cy + r * Math.sin(a2);
          return (
            <path
              key={`wedge_${d.dimension.id}`}
              d={`M ${cx} ${cy} L ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r.toFixed(1)} ${r.toFixed(
                1
              )} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)} Z`}
              fill={d.dimension.color}
              fillOpacity={0.14}
              className="cursor-pointer"
              onClick={() => onSelectDimension(d.dimension.id)}
            />
          );
        })}

        {/* Radial spokes */}
        {chartDims.map((d, i) => {
          const a = angleFor(i);
          return (
            <line
              key={`spoke_${d.dimension.id}`}
              x1={cx}
              y1={cy}
              x2={(cx + maxR * Math.cos(a)).toFixed(1)}
              y2={(cy + maxR * Math.sin(a)).toFixed(1)}
              stroke="var(--border-strong)"
              strokeOpacity={0.45}
              strokeWidth={0.95}
            />
          );
        })}

        {/* Optional Subjective Wheel of Life overlay polygon */}
        {hasAnySubjective && (
          <polygon
            points={subjectivePoints}
            fill="#f59e0b"
            fillOpacity={0.11}
            stroke="#f59e0b"
            strokeWidth={1.8}
            strokeDasharray="4.5 3"
            strokeLinejoin="round"
          />
        )}

        {/* Actual performance polygon */}
        <polygon
          points={actualPoints}
          fill="var(--accent)"
          fillOpacity={0.2}
          stroke="var(--accent)"
          strokeWidth={2.2}
          strokeLinejoin="round"
        />

        {/* Vertices & Interactive Labels */}
        {chartDims.map((d, i) => {
          const a = angleFor(i);
          const cosA = Math.cos(a);
          const sinA = Math.sin(a);
          const val = getMetricValue(d, metric);
          const r = val > 0 ? Math.max(5, Math.min(1, val / Math.max(1, scaleMax)) * maxR) : 2.5;
          const px = cx + r * cosA;
          const py = cy + r * sinA;

          const labelR = maxR + (Math.abs(sinA) > 0.85 ? 24 : 36);
          const lx = cx + labelR * cosA;
          const ly = cy + labelR * sinA;

          const rawLabel = d.dimension.label;
          const shortLabel = rawLabel.length > 15 ? `${rawLabel.slice(0, 14)}…` : rawLabel;

          const subjR =
            hasAnySubjective && d.subjectivePercent !== null
              ? Math.max(4, (d.subjectivePercent / 100) * maxR)
              : null;

          return (
            <g
              key={`node_${d.dimension.id}`}
              onClick={() => onSelectDimension(d.dimension.id)}
              className="cursor-pointer"
            >
              {subjR !== null && (
                <circle
                  cx={(cx + subjR * cosA).toFixed(1)}
                  cy={(cy + subjR * sinA).toFixed(1)}
                  r={3.2}
                  fill="#f59e0b"
                  stroke="var(--bg-surface)"
                  strokeWidth={1.2}
                />
              )}
              <circle
                cx={px.toFixed(1)}
                cy={py.toFixed(1)}
                r={val > 0 ? 4.4 : 2.8}
                fill={d.dimension.color}
                stroke="var(--bg-surface)"
                strokeWidth={1.6}
              />
              <text
                x={lx.toFixed(1)}
                y={(ly - 3).toFixed(1)}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="9.5"
                fontWeight="800"
                fill="var(--text-primary)"
              >
                {shortLabel}
              </text>
              <text
                x={lx.toFixed(1)}
                y={(ly + 8.5).toFixed(1)}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="8.2"
                fontWeight="900"
                fill={d.dimension.color}
              >
                {formatMetricShort(d, metric, num)}
                {hasAnySubjective && d.subjectiveScore !== null
                  ? formatDigits(` · ذهنی ${d.subjectiveScore}/۱۰`, num)
                  : ''}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Legend */}
      <div className="flex items-center justify-center flex-wrap gap-x-4 gap-y-1 text-[10.5px] font-bold text-[var(--text-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <span className="inline-block w-3 h-0.5 rounded-full bg-[var(--accent)]" />
          <span>عملکرد واقعی</span>
        </span>
        {hasAnySubjective && (
          <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-300">
            <span className="inline-block w-3 h-0 border-t-2 border-dashed border-amber-500" />
            <span>چرخ زندگی ذهنی ({pairedReviewLabel ?? 'ماهانه'})</span>
          </span>
        )}
        <span className="opacity-80">· روی هر بُعد بزن برای بررسی دقیق</span>
      </div>
    </div>
  );
};

interface TrendAreaBarSvgProps {
  buckets: TrendBucket[];
  metric: TrendMetricId;
  accentColor: string;
  num: NumeralSystem;
}

/**
 * Interactive daily/weekly trend chart for a dimension or goal.
 */
export const TrendAreaBarSvg: React.FC<TrendAreaBarSvgProps> = ({
  buckets,
  metric,
  accentColor,
  num,
}) => {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const values = useMemo(
    () =>
      buckets.map((b) =>
        metric === 'minutes' ? b.minutes : metric === 'completed' ? b.completedCount : b.energy
      ),
    [buckets, metric]
  );

  const maxVal = useMemo(() => Math.max(0, ...values), [values]);
  const avgVal = useMemo(() => {
    if (values.length === 0) return 0;
    const sum = values.reduce((a, b) => a + b, 0);
    return sum / values.length;
  }, [values]);

  if (buckets.length === 0 || maxVal <= 0) {
    return (
      <div className="py-7 text-center text-xs text-[var(--text-muted)]">
        در این بازه هنوز فعالیتی برای رسم روند ثبت نشده است.
      </div>
    );
  }

  const safeSelected =
    selectedIndex !== null && selectedIndex >= 0 && selectedIndex < buckets.length
      ? selectedIndex
      : null;
  const activeBucket = safeSelected !== null ? buckets[safeSelected] : null;

  const vw = 340;
  const vh = 128;
  const padTop = 12;
  const padBottom = 22;
  const padX = 18;
  const plotW = vw - padX * 2;
  const plotH = vh - padTop - padBottom;
  const n = buckets.length;
  const step = plotW / n;
  const barW = Math.max(3, Math.min(22, step * 0.66));

  const avgY = padTop + plotH - (avgVal / maxVal) * plotH;

  // Sparse label indices to prevent text overlap
  const labelIndices = new Set<number>([0, n - 1]);
  if (n >= 5) labelIndices.add(Math.floor((n - 1) / 2));
  if (n >= 9) {
    labelIndices.add(Math.floor((n - 1) * 0.25));
    labelIndices.add(Math.floor((n - 1) * 0.75));
  }

  const formatBucketValue = (val: number) => {
    if (metric === 'minutes') return formatDurationPersian(val, num, true);
    if (metric === 'completed') return formatDigits(`${val} مورد`, num);
    return formatDigits(`${Math.round(val)} انرژی`, num);
  };

  return (
    <div className="space-y-2">
      {/* Interactive selection or average readout */}
      <div className="flex items-center justify-between gap-2 text-[11px] min-h-[20px]">
        {activeBucket ? (
          <>
            <span className="font-extrabold text-[var(--text-primary)] tabular-nums">
              {activeBucket.label}
            </span>
            <span className="font-bold text-[var(--text-secondary)] tabular-nums">
              {formatDigits(`${activeBucket.energy} انرژی`, num)}
              {' · '}
              {formatDurationPersian(activeBucket.minutes, num, true)}
              {' · '}
              {formatDigits(`${activeBucket.completedCount} تکمیل`, num)}
            </span>
          </>
        ) : (
          <>
            <span className="text-[var(--text-muted)]">
              میانگین دوره: <strong className="text-[var(--text-primary)] tabular-nums">{formatBucketValue(Math.round(avgVal))}</strong>
            </span>
            <span className="text-[var(--text-muted)] tabular-nums">
              بیشینه: <strong className="text-[var(--text-primary)]">{formatBucketValue(maxVal)}</strong>
            </span>
          </>
        )}
      </div>

      <svg
        viewBox={`0 0 ${vw} ${vh}`}
        className="w-full h-[132px] overflow-visible select-none"
        role="img"
        aria-label="نمودار روند زمانی"
      >
        {/* Subtle gridlines */}
        {[0, 0.5, 1].map((g) => {
          const y = padTop + plotH * (1 - g);
          return (
            <line
              key={g}
              x1={padX}
              y1={y.toFixed(1)}
              x2={vw - padX}
              y2={y.toFixed(1)}
              stroke="var(--border-subtle)"
              strokeWidth={g === 0 ? 1 : 0.75}
              strokeDasharray={g === 0 ? undefined : '2.5 2.5'}
            />
          );
        })}

        {/* Average dashed line */}
        {avgVal > 0 && (
          <line
            x1={padX}
            y1={avgY.toFixed(1)}
            x2={vw - padX}
            y2={avgY.toFixed(1)}
            stroke={accentColor}
            strokeOpacity={0.55}
            strokeWidth={1.1}
            strokeDasharray="3.5 3"
          />
        )}

        {/* Bars (left = oldest, right = newest for intuitive chronological reading) */}
        {buckets.map((b, idx) => {
          const val = values[idx];
          const h = val > 0 ? Math.max(3, (val / maxVal) * plotH) : 1.5;
          const x = padX + idx * step + (step - barW) / 2;
          const y = padTop + plotH - h;
          const isSelected = safeSelected === idx;
          return (
            <g
              key={b.key}
              className="cursor-pointer"
              onClick={() => setSelectedIndex((prev) => (prev === idx ? null : idx))}
            >
              {/* Invisible generous tap strip */}
              <rect
                x={(padX + idx * step).toFixed(1)}
                y={padTop}
                width={step.toFixed(1)}
                height={plotH}
                fill="transparent"
              />
              <rect
                x={x.toFixed(1)}
                y={y.toFixed(1)}
                width={barW.toFixed(1)}
                height={h.toFixed(1)}
                rx={Math.min(4, barW / 2)}
                fill={val > 0 ? accentColor : 'var(--border-subtle)'}
                fillOpacity={
                  val === 0 ? 0.45 : isSelected ? 1 : safeSelected !== null ? 0.42 : 0.82
                }
              />
              {labelIndices.has(idx) && (
                <text
                  x={(padX + idx * step + step / 2).toFixed(1)}
                  y={vh - 6}
                  textAnchor="middle"
                  fontSize="8"
                  fontWeight="700"
                  fill="var(--text-muted)"
                >
                  {b.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};

interface TimeEnergyDistributionBarProps {
  dimensions: DimensionAnalyticsEntry[];
  mode: 'energy' | 'time';
  num: NumeralSystem;
  onSelectDimension: (dimId: string) => void;
}

/**
 * Stacked share bar + ranked rows showing actual allocation of time or energy across dimensions.
 */
export const TimeEnergyDistributionBar: React.FC<TimeEnergyDistributionBarProps> = ({
  dimensions,
  mode,
  num,
  onSelectDimension,
}) => {
  const rows = useMemo(() => {
    return [...dimensions]
      .filter((d) => (mode === 'energy' ? d.energyPoints > 0 : d.effectiveMinutes > 0))
      .sort((a, b) =>
        mode === 'energy'
          ? b.energyPoints - a.energyPoints
          : b.effectiveMinutes - a.effectiveMinutes
      );
  }, [dimensions, mode]);

  if (rows.length === 0) {
    return (
      <div className="py-5 text-center text-xs text-[var(--text-muted)]">
        {mode === 'energy'
          ? 'هنوز انرژی/تلاشی متصل به اهداف در این بازه ثبت نشده است.'
          : 'هنوز زمان تمرکز، ورزش یا بازه ساعتی متصل به اهداف در این بازه ثبت نشده است.'}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Stacked horizontal bar */}
      <div className="h-3.5 w-full rounded-full bg-[var(--border-subtle)] overflow-hidden flex gap-[1.5px]">
        {rows.map((d) => {
          const share = mode === 'energy' ? d.energySharePercent : d.timeSharePercent;
          if (share <= 0) return null;
          return (
            <button
              key={d.dimension.id}
              type="button"
              onClick={() => onSelectDimension(d.dimension.id)}
              title={`${d.dimension.label}: ${formatDigits(`${share}٪`, num)}`}
              aria-label={`${d.dimension.label}: ${formatDigits(`${share}٪`, num)}`}
              className="h-full cursor-pointer transition-opacity hover:opacity-85"
              style={{
                width: `${share}%`,
                minWidth: '4px',
                backgroundColor: d.dimension.color,
              }}
            />
          );
        })}
      </div>

      {/* Hairline-divided ranked legend rows */}
      <div className="divide-y divide-[var(--border-subtle)]">
        {rows.map((d) => {
          const share = mode === 'energy' ? d.energySharePercent : d.timeSharePercent;
          const primaryVal =
            mode === 'energy'
              ? formatDigits(`${d.energyPoints} امتیاز`, num)
              : formatDurationPersian(d.effectiveMinutes, num, true);
          const secondaryVal =
            mode === 'energy'
              ? formatDurationPersian(d.effectiveMinutes, num, true)
              : formatDigits(`${d.energyPoints} انرژی`, num);

          return (
            <button
              key={d.dimension.id}
              type="button"
              onClick={() => onSelectDimension(d.dimension.id)}
              className="w-full py-2 flex items-center justify-between gap-2.5 text-right cursor-pointer hover:bg-[var(--bg-surface)]/40 rounded-lg px-1 transition-colors"
            >
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <AppIcon
                  name={getDimensionIcon(d.dimension)}
                  className="h-3.5 w-3.5 shrink-0"
                  style={{color: d.dimension.color}}
                />
                <span className="text-xs font-extrabold text-[var(--text-primary)] truncate">
                  {d.dimension.label}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] shrink-0 tabular-nums">
                <span className="text-[var(--text-muted)] hidden xs:inline">
                  {secondaryVal}
                </span>
                <span className="font-bold text-[var(--text-secondary)]">{primaryVal}</span>
                <span
                  className="font-black w-9 text-left"
                  style={{color: d.dimension.color}}
                >
                  {formatDigits(`${share}٪`, num)}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
