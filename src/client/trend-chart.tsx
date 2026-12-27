import { useEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent, RefObject } from 'react';
import type { AngelicaTrendPoint } from './api.js';
import { formatDayLabel, formatNumber, formatValueWithUnit } from './format.js';

interface TrendChartProps {
  points: AngelicaTrendPoint[];
  unit: string;
  loading?: boolean;
  error?: string | null;
  emptyText?: string;
  countLabel?: string;
}

function useContainerWidth(initial = 640): { ref: RefObject<HTMLDivElement>; width: number } {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(initial);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const update = (): void => {
      const next = Math.floor(element.getBoundingClientRect().width);
      if (next > 0) setWidth(Math.max(280, next));
    };
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return { ref, width };
}

function niceTicks(min: number, max: number, count = 4): number[] {
  if (count < 2) return [min];
  const step = (max - min) / (count - 1);
  return Array.from({ length: count }, (_, index) => min + step * index);
}

export function TrendChart({
  points,
  unit,
  loading = false,
  error = null,
  emptyText = '这个时间窗内还没有观测数据。',
  countLabel = '条观测',
}: TrendChartProps) {
  const { ref, width } = useContainerWidth();
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  useEffect(() => {
    if (hoverIndex !== null && hoverIndex >= points.length) setHoverIndex(null);
  }, [hoverIndex, points.length]);

  const geometry = useMemo(() => {
    const height = 248;
    const padding = { top: 16, right: 18, bottom: 30, left: 52 };
    const plotWidth = Math.max(40, width - padding.left - padding.right);
    const plotHeight = Math.max(60, height - padding.top - padding.bottom);
    const values = points.map((point) => point.value).filter((value) => Number.isFinite(value));
    let min = values.length > 0 ? Math.min(...values) : 0;
    let max = values.length > 0 ? Math.max(...values) : 1;
    if (min === max) {
      const pad = Math.max(Math.abs(max) * 0.05, 1);
      min -= pad;
      max += pad;
    } else {
      const pad = (max - min) * 0.12;
      min -= pad;
      max += pad;
    }
    const xFor = (index: number): number =>
      padding.left + (points.length <= 1 ? plotWidth / 2 : (index / (points.length - 1)) * plotWidth);
    const yFor = (value: number): number =>
      padding.top + plotHeight - ((value - min) / (max - min)) * plotHeight;
    const ticks = niceTicks(min, max, 4);
    const labelIndexes =
      points.length <= 1
        ? points.length === 1
          ? [0]
          : []
        : points.length <= 4
          ? points.map((_, index) => index)
          : [0, Math.floor((points.length - 1) / 2), points.length - 1];
    return { width, height, padding, plotWidth, plotHeight, xFor, yFor, ticks, labelIndexes };
  }, [points, width]);

  const activeIndex = hoverIndex !== null && hoverIndex >= 0 && hoverIndex < points.length ? hoverIndex : null;
  const activePoint = activeIndex === null ? null : points[activeIndex];

  const handleMove = (event: ReactMouseEvent<SVGSVGElement>): void => {
    if (points.length === 0) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const relativeX = event.clientX - bounds.left;
    const normalized = (relativeX - geometry.padding.left) / geometry.plotWidth;
    const clamped = Math.min(1, Math.max(0, normalized));
    const index = points.length === 1 ? 0 : Math.round(clamped * (points.length - 1));
    setHoverIndex(index);
  };

  if (error && !loading) {
    return (
      <div className="ag-chart-state ag-chart-state--error" role="status">
        <span>趋势暂时无法读取：{error}</span>
      </div>
    );
  }

  if (loading && points.length === 0) {
    return (
      <div className="ag-chart-state" role="status" aria-live="polite">
        <span className="ag-spinner" aria-hidden="true" />
        <span>正在整理趋势数据</span>
      </div>
    );
  }

  if (points.length === 0) {
    return (
      <div className="ag-chart-state" role="status">
        <span>{emptyText}</span>
      </div>
    );
  }

  const linePath = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${geometry.xFor(index).toFixed(2)} ${geometry.yFor(point.value).toFixed(2)}`)
    .join(' ');

  const tooltipLeft =
    activeIndex === null
      ? 0
      : Math.min(
          Math.max(72, geometry.xFor(activeIndex)),
          Math.max(72, geometry.width - 72),
        );
  const tooltipTop = activeIndex === null ? 0 : Math.max(48, geometry.yFor(points[activeIndex].value) - 14);

  return (
    <div
      ref={ref}
      className="ag-trend-chart"
      data-loading={loading ? 'true' : 'false'}
      data-points={points.length}
    >
      <div className="ag-chart-meta">
        <span>单位：{unit || '—'}</span>
        <span>{loading ? '更新中' : `最近 ${points.length} 个数据点`}</span>
      </div>
      <svg
        width={width}
        height={geometry.height}
        viewBox={`0 0 ${width} ${geometry.height}`}
        role="img"
        aria-label={`观测趋势图，共 ${points.length} 个数据点`}
        onMouseMove={handleMove}
        onMouseLeave={() => setHoverIndex(null)}
      >
        <line
          x1={geometry.padding.left}
          y1={geometry.padding.top + geometry.plotHeight}
          x2={geometry.padding.left + geometry.plotWidth}
          y2={geometry.padding.top + geometry.plotHeight}
          className="ag-chart-axis-line"
        />
        <line
          x1={geometry.padding.left}
          y1={geometry.padding.top}
          x2={geometry.padding.left}
          y2={geometry.padding.top + geometry.plotHeight}
          className="ag-chart-axis-line"
        />
        {geometry.ticks.map((tick) => (
          <g key={`y-${tick}`}>
            <line
              x1={geometry.padding.left - 5}
              x2={geometry.padding.left}
              y1={geometry.yFor(tick)}
              y2={geometry.yFor(tick)}
              className="ag-chart-tick-line"
            />
            <text
              x={geometry.padding.left - 10}
              y={geometry.yFor(tick) + 4}
              textAnchor="end"
              className="ag-chart-axis-label"
            >
              {formatNumber(tick, 1)}
            </text>
          </g>
        ))}
        {geometry.labelIndexes.map((index) => (
          <g key={`x-${index}`}>
            <line
              x1={geometry.xFor(index)}
              x2={geometry.xFor(index)}
              y1={geometry.padding.top + geometry.plotHeight}
              y2={geometry.padding.top + geometry.plotHeight + 5}
              className="ag-chart-tick-line"
            />
            <text
              x={geometry.xFor(index)}
              y={geometry.height - 9}
              textAnchor="middle"
              className="ag-chart-axis-label"
            >
              {formatDayLabel(points[index].day)}
            </text>
          </g>
        ))}
        <path d={linePath} className="ag-chart-line" />
        {points.length === 1 ? (
          <circle
            cx={geometry.xFor(0)}
            cy={geometry.yFor(points[0].value)}
            r={4}
            className="ag-chart-point"
          />
        ) : null}
        {activeIndex !== null && activePoint ? (
          <g>
            <line
              x1={geometry.xFor(activeIndex)}
              x2={geometry.xFor(activeIndex)}
              y1={geometry.padding.top}
              y2={geometry.padding.top + geometry.plotHeight}
              className="ag-chart-cursor-line"
            />
            <circle
              cx={geometry.xFor(activeIndex)}
              cy={geometry.yFor(activePoint.value)}
              r={5}
              className="ag-chart-point ag-chart-point--active"
            />
          </g>
        ) : null}
      </svg>
      {activeIndex !== null && activePoint ? (
        <div
          className="ag-chart-tooltip"
          role="status"
          style={{ left: tooltipLeft, top: tooltipTop }}
        >
          <span className="ag-chart-tooltip-day">{activePoint.day}</span>
          <strong>{formatValueWithUnit(activePoint.value, unit)}</strong>
          <span className="ag-chart-tooltip-meta">来自 {activePoint.n} {countLabel}</span>
        </div>
      ) : null}
    </div>
  );
}
