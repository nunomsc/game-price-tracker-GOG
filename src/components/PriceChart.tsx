/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { motion } from 'motion/react';
import { PriceHistory } from '../lib/supabaseSim';
import { compareDateStrings } from '../lib/indexedDbStorage';

interface PriceChartProps {
  histories: { gameName: string; points: PriceHistory[]; color: string }[];
  height?: number;
  language?: 'pt' | 'en';
}

// Parse YYYY-MM-DD as local midnight to avoid UTC-to-local day shifts
const parseLocalDate = (dateStr: string): Date => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  return new Date(dateStr);
};

const MONTH_NAMES_PT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const MONTH_NAMES_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const PriceChart: React.FC<PriceChartProps> = ({
  histories,
  height = 300,
  language = 'pt'
}) => {
  const [hoveredPoint, setHoveredPoint] = useState<{
    gameName: string;
    date: string;
    price: number;
    x: number;
    y: number;
  } | null>(null);

  const paddingLeft = 48;
  const paddingRight = 22;
  const paddingTop = 24;
  const paddingBottom = 38;
  const svgWidth = 540;

  const chartData = useMemo(() => {
    const nonEmptyHistories = histories.filter((h) => h.points && h.points.length > 0);
    if (nonEmptyHistories.length === 0) {
      return null;
    }

    let minTime = Infinity;
    let maxTime = -Infinity;
    let minDateObj: Date | null = null;
    let maxDateObj: Date | null = null;
    let maxPriceVal = 10;

    // Normalize and sort each history's points once
    const normalizedSeries = nonEmptyHistories.map((h) => {
      const sorted = [...h.points].sort((a, b) => compareDateStrings(a.date, b.date));
      const mapped = sorted.map((p) => {
        const d = parseLocalDate(p.date);
        const t = d.getTime();
        if (t < minTime) {
          minTime = t;
          minDateObj = d;
        }
        if (t > maxTime) {
          maxTime = t;
          maxDateObj = d;
        }
        if (p.price > maxPriceVal) {
          maxPriceVal = p.price;
        }
        return { date: p.date, price: p.price, time: t };
      });
      return {
        gameName: h.gameName,
        color: h.color,
        points: mapped
      };
    });

    if (!minDateObj || !maxDateObj) return null;

    const minPrice = 0;
    const maxPrice = maxPriceVal;
    const plotWidth = svgWidth - paddingLeft - paddingRight;
    const plotHeight = height - paddingTop - paddingBottom;
    const timeSpan = maxTime - minTime;

    const getX = (t: number) => {
      if (timeSpan <= 0) return paddingLeft + plotWidth / 2;
      return paddingLeft + ((t - minTime) / timeSpan) * plotWidth;
    };

    const monthNames = language === 'pt' ? MONTH_NAMES_PT : MONTH_NAMES_EN;
    const startYear = (minDateObj as Date).getFullYear();
    const startMonth = (minDateObj as Date).getMonth();
    const endYear = (maxDateObj as Date).getFullYear();
    const endMonth = (maxDateObj as Date).getMonth();
    const totalMonthsSpan = (endYear - startYear) * 12 + (endMonth - startMonth) + 1;
    const spansMultipleYears = startYear !== endYear;

    // Build clean non-overlapping X-axis labels organized by month
    const xLabels: { x: number; label: string }[] = [];
    const MIN_LABEL_GAP_PX = 46;

    if (timeSpan <= 0) {
      const d = minDateObj as Date;
      xLabels.push({
        x: paddingLeft + plotWidth / 2,
        label: `${d.getDate()} ${monthNames[d.getMonth()]}`
      });
    } else if (totalMonthsSpan === 1) {
      // All points fall inside a single month: show up to 5 evenly-spaced day ticks
      const maxTicks = 5;
      const seenLabels = new Set<string>();
      for (let i = 0; i < maxTicks; i++) {
        const t = minTime + (timeSpan * i) / (maxTicks - 1);
        const d = new Date(t);
        const label = `${d.getDate()} ${monthNames[d.getMonth()]}`;
        const x = getX(t);
        const prev = xLabels[xLabels.length - 1];
        if (!seenLabels.has(label) && (!prev || x - prev.x >= MIN_LABEL_GAP_PX)) {
          seenLabels.add(label);
          xLabels.push({ x, label });
        }
      }
    } else {
      // Multi-month span: organize X-axis ticks by month
      const maxLabelsFit = Math.max(2, Math.floor(plotWidth / MIN_LABEL_GAP_PX));
      const monthStep = Math.max(1, Math.ceil(totalMonthsSpan / maxLabelsFit));

      const formatMonthLabel = (year: number, monthIdx: number) => {
        const mName = monthNames[monthIdx];
        if (spansMultipleYears) {
          return `${mName} '${String(year).slice(-2)}`;
        }
        return mName;
      };

      // Candidate 1: start date's month if near start of month or step allows
      let cursorYear = startYear;
      let cursorMonth = startMonth;

      for (let mOffset = 0; mOffset < totalMonthsSpan; mOffset += monthStep) {
        const totalM = startMonth + mOffset;
        cursorYear = startYear + Math.floor(totalM / 12);
        cursorMonth = totalM % 12;

        const monthStart = new Date(cursorYear, cursorMonth, 1).getTime();
        // Clamp first month tick to minTime so it stays inside the plot area
        const tickTime = monthStart < minTime ? minTime : monthStart;
        if (tickTime > maxTime) continue;

        const x = getX(tickTime);
        const label = formatMonthLabel(cursorYear, cursorMonth);
        const prev = xLabels[xLabels.length - 1];

        if (!prev || x - prev.x >= MIN_LABEL_GAP_PX) {
          xLabels.push({ x, label });
        }
      }

      // Ensure the final month isn't cut off if it has room
      const lastMonthStart = new Date(endYear, endMonth, 1).getTime();
      if (lastMonthStart >= minTime && lastMonthStart <= maxTime) {
        const lastX = getX(lastMonthStart);
        const lastLabel = formatMonthLabel(endYear, endMonth);
        const prev = xLabels[xLabels.length - 1];
        if (!prev || (lastX - prev.x >= MIN_LABEL_GAP_PX && prev.label !== lastLabel)) {
          xLabels.push({ x: lastX, label: lastLabel });
        }
      }
    }

    const yGrid = [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
      const priceVal = minPrice + (maxPrice - minPrice) * ratio;
      const y = paddingTop + plotHeight * (1 - ratio);
      return { priceVal: priceVal.toFixed(2), y };
    });

    const series = normalizedSeries.map((s) => {
      const coordinates = s.points.map((pt) => {
        const x = getX(pt.time);
        const ratio = maxPrice > minPrice ? (pt.price - minPrice) / (maxPrice - minPrice) : 0.5;
        const y = paddingTop + plotHeight * (1 - ratio);
        return { x, y, price: pt.price, date: pt.date };
      });

      const pathD = coordinates
        .map((p, index) => `${index === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
        .join(' ');

      const areaD =
        coordinates.length > 1
          ? `${pathD} L ${coordinates[coordinates.length - 1].x} ${height - paddingBottom} L ${coordinates[0].x} ${height - paddingBottom} Z`
          : '';

      const baseRadius =
        coordinates.length > 45 ? 1.8 : coordinates.length > 20 ? 2.5 : 3.5;

      return {
        gameName: s.gameName,
        color: s.color,
        coordinates,
        pathD,
        areaD,
        baseRadius
      };
    });

    return { xLabels, yGrid, series };
  }, [histories, height, language]);

  if (!chartData) {
    return (
      <div
        className="flex items-center justify-center bg-slate-900/40 rounded-xl border border-slate-800"
        style={{ height }}
      >
        <p className="text-slate-400 text-sm font-sans">
          {language === 'pt' ? 'Nenhum dado de preço disponível.' : 'No price data available.'}
        </p>
      </div>
    );
  }

  return (
    <div className="relative w-full bg-slate-950/40 p-4 rounded-xl border border-slate-800/80">
      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${svgWidth} ${height}`} className="w-full min-w-[400px]" style={{ height }}>
          {/* Y Axis Grid Lines */}
          {chartData.yGrid.map((grid, index) => (
            <g key={index} className="opacity-40">
              <line
                x1={paddingLeft}
                y1={grid.y}
                x2={svgWidth - paddingRight}
                y2={grid.y}
                stroke="#334155"
                strokeWidth="0.5"
                strokeDasharray="4 4"
              />
              <text
                x={paddingLeft - 8}
                y={grid.y + 4}
                fill="#94a3b8"
                fontSize="9"
                fontFamily="var(--font-mono)"
                textAnchor="end"
              >
                {grid.priceVal}€
              </text>
            </g>
          ))}

          {/* X Axis Monthly Labels */}
          {chartData.xLabels.map((lbl, index) => (
            <g key={index} className="opacity-65">
              <line
                x1={lbl.x}
                y1={paddingTop}
                x2={lbl.x}
                y2={height - paddingBottom}
                stroke="#334155"
                strokeWidth="0.6"
                strokeDasharray="2 3"
              />
              <text
                x={lbl.x}
                y={height - paddingBottom + 18}
                fill="#94a3b8"
                fontSize="9.5"
                fontFamily="var(--font-sans)"
                textAnchor="middle"
              >
                {lbl.label}
              </text>
            </g>
          ))}

          {/* Plot Lines for each game history */}
          {chartData.series.map((s, hIndex) => (
            <g key={hIndex}>
              {s.areaD && (
                <motion.path
                  d={s.areaD}
                  fill={`url(#gradient-${hIndex})`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 0.15 }}
                  transition={{ duration: 0.4, delay: hIndex * 0.08 }}
                />
              )}

              {s.coordinates.length > 1 && (
                <motion.path
                  d={s.pathD}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="2.25"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.5, ease: 'easeOut', delay: hIndex * 0.06 }}
                />
              )}

              <defs>
                <linearGradient id={`gradient-${hIndex}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={s.color} stopOpacity="0.4" />
                  <stop offset="100%" stopColor={s.color} stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {s.coordinates.map((coord, pIndex) => {
                const isHovered =
                  hoveredPoint?.gameName === s.gameName && hoveredPoint?.date === coord.date;
                return (
                  <circle
                    key={pIndex}
                    cx={coord.x}
                    cy={coord.y}
                    r={isHovered ? '5' : String(s.baseRadius)}
                    fill={s.color}
                    stroke="#0b0f19"
                    strokeWidth={s.baseRadius < 2.5 ? '1' : '1.5'}
                    className="cursor-pointer transition-all duration-100"
                    onMouseEnter={() =>
                      setHoveredPoint({
                        gameName: s.gameName,
                        date: coord.date,
                        price: coord.price,
                        x: coord.x,
                        y: coord.y
                      })
                    }
                    onMouseLeave={() => setHoveredPoint(null)}
                  />
                );
              })}
            </g>
          ))}
        </svg>
      </div>

      {/* Floating Tooltip */}
      {hoveredPoint && (
        <div
          className="absolute z-20 pointer-events-none bg-slate-900 border border-slate-700/80 px-2.5 py-1.5 rounded-lg shadow-xl text-xs font-sans max-w-[210px]"
          style={{
            left: `${(hoveredPoint.x / svgWidth) * 100}%`,
            top: `${(hoveredPoint.y / height) * 100 - 15}%`,
            transform: 'translate(-50%, -100%)'
          }}
        >
          <div className="font-semibold text-slate-200 truncate">{hoveredPoint.gameName}</div>
          <div className="flex items-center justify-between gap-4 mt-0.5 text-slate-400">
            <span>
              {parseLocalDate(hoveredPoint.date).toLocaleDateString(
                language === 'pt' ? 'pt-PT' : 'en-US',
                { day: 'numeric', month: 'short', year: 'numeric' }
              )}
            </span>
            <span className="font-mono font-bold text-amber-400">
              {hoveredPoint.price.toFixed(2)} €
            </span>
          </div>
        </div>
      )}

      {/* Legends */}
      <div className="flex flex-wrap items-center justify-center gap-4 mt-2 px-2">
        {histories.map((h, index) => (
          <div key={index} className="flex items-center gap-1.5 text-xs text-slate-300">
            <span className="w-3 h-1.5 rounded-full" style={{ backgroundColor: h.color }} />
            <span className="truncate max-w-[120px]">{h.gameName}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
