import * as d3 from 'd3';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Habit } from '../types/dailyflow';
import {
  ACCENT_COLORS,
  addDays,
  getHabitStats,
  getWeekStart,
  isHabitScheduledOnDate,
  parseDateString,
} from '../utils/dateUtils';

export interface WeeklyTrendPoint {
  weekIndex: number;
  label: string;
  rangeLabel: string;
  completed: number;
  target: number;
  rate: number;
}

export function getHabitWeeklyTrend(
  habit: Habit,
  todayStr: string,
  weeksCount = 6
): WeeklyTrendPoint[] {
  const completedSet = new Set(habit.completedDates);
  const currentWeekStart = getWeekStart(todayStr);

  return Array.from({ length: weeksCount }, (_, idx) => {
    const offsetWeeks = weeksCount - 1 - idx;
    const ws = addDays(currentWeekStart, -offsetWeeks * 7);
    const we = addDays(ws, 6);
    const startD = parseDateString(ws);
    const endD = parseDateString(we);

    let completed = 0;
    let scheduledDays = 0;

    for (let d = 0; d < 7; d++) {
      const dStr = addDays(ws, d);
      if (dStr > todayStr) continue;
      if (completedSet.has(dStr)) completed++;
      if (habit.frequency !== 'weekly' && isHabitScheduledOnDate(habit, dStr)) {
        scheduledDays++;
      }
    }

    let target = scheduledDays;
    if (habit.frequency === 'weekly') {
      target = Math.max(1, habit.weeklyTarget || 3);
    } else if (target === 0) {
      target = habit.frequency === 'daily' ? 7 : Math.max(1, habit.customDays.length);
    }

    const rate = Math.min(100, Math.round((completed / Math.max(1, target)) * 100));
    const shortStart = `${startD.getMonth() + 1}/${startD.getDate()}`;
    const shortEnd = `${endD.getMonth() + 1}/${endD.getDate()}`;

    return {
      weekIndex: idx,
      label: offsetWeeks === 0 ? 'This Wk' : `W-${offsetWeeks}`,
      rangeLabel: `${shortStart}–${shortEnd}`,
      completed,
      target,
      rate,
    };
  });
}

/**
 * Compact D3 4-week sparkbar + D3 arc success rate ring rendered inside each habit card.
 */
export function HabitCardD3Spark({
  habit,
  todayStr,
  successRate,
}: {
  habit: Habit;
  todayStr: string;
  successRate: number;
}) {
  const barsSvgRef = useRef<SVGSVGElement | null>(null);
  const ringSvgRef = useRef<SVGSVGElement | null>(null);

  const palette = ACCENT_COLORS[habit.color] || ACCENT_COLORS.blue;
  const weeklyData = useMemo(() => getHabitWeeklyTrend(habit, todayStr, 4), [habit, todayStr]);

  // D3 Weekly Sparkbars
  useEffect(() => {
    const svgEl = barsSvgRef.current;
    if (!svgEl) return;

    const width = 92;
    const height = 28;
    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const x = d3
      .scaleBand<string>()
      .domain(weeklyData.map((d) => d.label))
      .range([0, width])
      .padding(0.28);

    const y = d3.scaleLinear().domain([0, 100]).range([height - 2, 2]);

    // Baseline track
    svg
      .selectAll('rect.track')
      .data(weeklyData)
      .join('rect')
      .attr('class', 'track fill-slate-100 dark:fill-slate-800')
      .attr('x', (d) => x(d.label) ?? 0)
      .attr('y', 2)
      .attr('width', x.bandwidth())
      .attr('height', height - 4)
      .attr('rx', 3);

    // Value bars
    svg
      .selectAll('rect.bar')
      .data(weeklyData)
      .join('rect')
      .attr('class', 'bar')
      .attr('x', (d) => x(d.label) ?? 0)
      .attr('y', (d) => (d.rate > 0 ? y(d.rate) : height - 4))
      .attr('width', x.bandwidth())
      .attr('height', (d) => (d.rate > 0 ? Math.max(3, height - 2 - y(d.rate)) : 2))
      .attr('rx', 3)
      .attr('fill', (d) => (d.rate > 0 ? palette.hex : 'transparent'))
      .attr('opacity', (d) => (d.weekIndex === weeklyData.length - 1 ? 1 : 0.72))
      .append('title')
      .text((d) => `${d.label} (${d.rangeLabel}): ${d.completed}/${d.target} (${d.rate}%)`);
  }, [weeklyData, palette.hex]);

  // D3 Success Rate Radial Arc
  useEffect(() => {
    const svgEl = ringSvgRef.current;
    if (!svgEl) return;

    const size = 34;
    const radius = 14;
    const thickness = 3.5;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const g = svg.append('g').attr('transform', `translate(${size / 2}, ${size / 2})`);

    const trackArc = d3
      .arc<unknown>()
      .innerRadius(radius - thickness)
      .outerRadius(radius)
      .startAngle(0)
      .endAngle(Math.PI * 2);

    g.append('path')
      .attr('d', trackArc({}) || '')
      .attr('class', 'fill-slate-100 dark:fill-slate-800');

    const clamped = Math.max(0, Math.min(100, successRate));
    if (clamped > 0) {
      const valueArc = d3
        .arc<unknown>()
        .innerRadius(radius - thickness)
        .outerRadius(radius)
        .cornerRadius(thickness / 2)
        .startAngle(0)
        .endAngle((clamped / 100) * Math.PI * 2);

      g.append('path')
        .attr('d', valueArc({}) || '')
        .attr('fill', palette.hex);
    }
  }, [successRate, palette.hex]);

  return (
    <div className="mt-2.5 flex items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 whitespace-nowrap">
          4w trend
        </span>
        <svg
          ref={barsSvgRef}
          width={92}
          height={28}
          viewBox="0 0 92 28"
          className="shrink-0 overflow-visible"
          role="img"
          aria-label={`4-week completion trend for ${habit.name}`}
        />
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <div className="text-right">
          <div className="font-mono tabular-nums text-xs font-bold text-slate-900 dark:text-slate-100">
            {successRate}%
          </div>
          <div className="text-[10px] text-slate-400 dark:text-slate-500 leading-none">
            success
          </div>
        </div>
        <svg
          ref={ringSvgRef}
          width={34}
          height={34}
          viewBox="0 0 34 34"
          className="shrink-0"
          role="img"
          aria-label={`${successRate}% success rate for ${habit.name}`}
        />
      </div>
    </div>
  );
}

/**
 * Full D3 Analytics Panel in HabitsView:
 * - Left: D3 Area + Line Chart for the selected habit's 6-week completion trend
 * - Right: D3 Horizontal Bar Chart comparing individual habit success rates
 */
export function HabitsD3AnalyticsPanel({
  habits,
  todayStr,
}: {
  habits: Habit[];
  todayStr: string;
}) {
  const [selectedHabitId, setSelectedHabitId] = useState<string>(() => habits[0]?.id || '');
  const [hoveredWeek, setHoveredWeek] = useState<WeeklyTrendPoint | null>(null);

  const trendContainerRef = useRef<HTMLDivElement | null>(null);
  const trendSvgRef = useRef<SVGSVGElement | null>(null);
  const barContainerRef = useRef<HTMLDivElement | null>(null);
  const barSvgRef = useRef<SVGSVGElement | null>(null);

  const [trendWidth, setTrendWidth] = useState(480);
  const [barWidth, setBarWidth] = useState(420);

  const activeHabit = useMemo(() => {
    return habits.find((h) => h.id === selectedHabitId) || habits[0] || null;
  }, [habits, selectedHabitId]);

  useEffect(() => {
    if (habits.length > 0 && !habits.some((h) => h.id === selectedHabitId)) {
      setSelectedHabitId(habits[0].id);
    }
  }, [habits, selectedHabitId]);

  // Responsive width observers
  useEffect(() => {
    const observers: ResizeObserver[] = [];

    if (trendContainerRef.current) {
      const obs = new ResizeObserver((entries) => {
        const w = entries[0]?.contentRect.width;
        if (w && w > 120) setTrendWidth(Math.floor(w));
      });
      obs.observe(trendContainerRef.current);
      observers.push(obs);
    }

    if (barContainerRef.current) {
      const obs = new ResizeObserver((entries) => {
        const w = entries[0]?.contentRect.width;
        if (w && w > 120) setBarWidth(Math.floor(w));
      });
      obs.observe(barContainerRef.current);
      observers.push(obs);
    }

    return () => observers.forEach((o) => o.disconnect());
  }, []);

  const weeklyTrend = useMemo(() => {
    if (!activeHabit) return [];
    return getHabitWeeklyTrend(activeHabit, todayStr, 6);
  }, [activeHabit, todayStr]);

  const habitRates = useMemo(() => {
    return habits
      .map((h) => {
        const stats = getHabitStats(h, todayStr);
        const pal = ACCENT_COLORS[h.color] || ACCENT_COLORS.blue;
        return {
          id: h.id,
          name: h.name,
          shortName: h.name.length > 18 ? `${h.name.slice(0, 17)}…` : h.name,
          rate: stats.completionRate,
          streak: stats.currentStreak,
          unit: h.frequency === 'weekly' ? 'w' : 'd',
          hex: pal.hex,
        };
      })
      .sort((a, b) => b.rate - a.rate);
  }, [habits, todayStr]);

  // Render D3 Weekly Completion Trend Chart (Area + Line + Points + Axes)
  useEffect(() => {
    const svgEl = trendSvgRef.current;
    if (!svgEl || !activeHabit || weeklyTrend.length === 0) return;

    const palette = ACCENT_COLORS[activeHabit.color] || ACCENT_COLORS.blue;
    const height = 210;
    const margin = { top: 14, right: 16, bottom: 28, left: 36 };
    const innerW = Math.max(120, trendWidth - margin.left - margin.right);
    const innerH = height - margin.top - margin.bottom;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const defs = svg.append('defs');
    const gradId = `d3-trend-grad-${activeHabit.id}`;
    const grad = defs
      .append('linearGradient')
      .attr('id', gradId)
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '0%')
      .attr('y2', '100%');
    grad.append('stop').attr('offset', '0%').attr('stop-color', palette.hex).attr('stop-opacity', 0.28);
    grad.append('stop').attr('offset', '100%').attr('stop-color', palette.hex).attr('stop-opacity', 0.02);

    const g = svg.append('g').attr('transform', `translate(${margin.left}, ${margin.top})`);

    const x = d3
      .scalePoint<string>()
      .domain(weeklyTrend.map((d) => d.label))
      .range([0, innerW])
      .padding(0.25);

    const y = d3.scaleLinear().domain([0, 100]).range([innerH, 0]);

    // Horizontal gridlines
    const yTicks = [0, 25, 50, 75, 100];
    g.selectAll('line.grid')
      .data(yTicks)
      .join('line')
      .attr('class', 'grid stroke-slate-200 dark:stroke-slate-800')
      .attr('x1', 0)
      .attr('x2', innerW)
      .attr('y1', (d) => y(d))
      .attr('y2', (d) => y(d))
      .attr('stroke-dasharray', '3,3');

    // Y Axis
    const yAxis = d3
      .axisLeft(y)
      .tickValues(yTicks)
      .tickFormat((d) => `${d}%`)
      .tickSize(0);
    const yAxisGroup = g.append('g').call(yAxis);
    yAxisGroup.select('.domain').remove();
    yAxisGroup
      .selectAll('text')
      .attr('class', 'fill-slate-400 dark:fill-slate-500 font-mono')
      .style('font-size', '10px');

    // X Axis
    const xAxis = d3.axisBottom(x).tickSize(0).tickPadding(10);
    const xAxisGroup = g.append('g').attr('transform', `translate(0, ${innerH})`).call(xAxis);
    xAxisGroup.select('.domain').remove();
    xAxisGroup
      .selectAll('text')
      .attr('class', 'fill-slate-500 dark:fill-slate-400 font-mono')
      .style('font-size', '11px');

    // Area path
    const areaGen = d3
      .area<WeeklyTrendPoint>()
      .x((d) => x(d.label) ?? 0)
      .y0(innerH)
      .y1((d) => y(d.rate))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(weeklyTrend)
      .attr('fill', `url(#${gradId})`)
      .attr('d', areaGen);

    // Line path
    const lineGen = d3
      .line<WeeklyTrendPoint>()
      .x((d) => x(d.label) ?? 0)
      .y((d) => y(d.rate))
      .curve(d3.curveMonotoneX);

    g.append('path')
      .datum(weeklyTrend)
      .attr('fill', 'none')
      .attr('stroke', palette.hex)
      .attr('stroke-width', 2.5)
      .attr('d', lineGen);

    // Interactive Data Nodes
    g.selectAll('circle.node')
      .data(weeklyTrend)
      .join('circle')
      .attr('class', 'node cursor-pointer stroke-white dark:stroke-slate-900')
      .attr('cx', (d) => x(d.label) ?? 0)
      .attr('cy', (d) => y(d.rate))
      .attr('r', 4.5)
      .attr('stroke-width', 2)
      .attr('fill', palette.hex)
      .on('mouseenter', (_event, d) => setHoveredWeek(d))
      .on('mouseleave', () => setHoveredWeek(null))
      .on('click', (_event, d) => setHoveredWeek(d));
  }, [activeHabit, weeklyTrend, trendWidth]);

  // Render D3 Individual Habit Success Rates Horizontal Bar Chart
  useEffect(() => {
    const svgEl = barSvgRef.current;
    if (!svgEl || habitRates.length === 0) return;

    const rowHeight = 34;
    const margin = { top: 6, right: 44, bottom: 8, left: 118 };
    const height = Math.max(140, habitRates.length * rowHeight + margin.top + margin.bottom);
    const innerW = Math.max(100, barWidth - margin.left - margin.right);
    const innerH = height - margin.top - margin.bottom;

    const svg = d3.select(svgEl);
    svg.attr('height', height).attr('viewBox', `0 0 ${barWidth} ${height}`);
    svg.selectAll('*').remove();

    const g = svg.append('g').attr('transform', `translate(${margin.left}, ${margin.top})`);

    const y = d3
      .scaleBand<string>()
      .domain(habitRates.map((d) => d.id))
      .range([0, innerH])
      .padding(0.32);

    const x = d3.scaleLinear().domain([0, 100]).range([0, innerW]);

    // Track bars
    g.selectAll('rect.track')
      .data(habitRates)
      .join('rect')
      .attr('class', 'track fill-slate-100 dark:fill-slate-800 cursor-pointer')
      .attr('x', 0)
      .attr('y', (d) => y(d.id) ?? 0)
      .attr('width', innerW)
      .attr('height', y.bandwidth())
      .attr('rx', 5)
      .on('click', (_event, d) => {
        setSelectedHabitId(d.id);
        setHoveredWeek(null);
      });

    // Filled success bars
    g.selectAll('rect.fillbar')
      .data(habitRates)
      .join('rect')
      .attr('class', 'fillbar cursor-pointer')
      .attr('x', 0)
      .attr('y', (d) => y(d.id) ?? 0)
      .attr('width', (d) => Math.max(d.rate > 0 ? 6 : 0, x(d.rate)))
      .attr('height', y.bandwidth())
      .attr('rx', 5)
      .attr('fill', (d) => d.hex)
      .attr('opacity', (d) => (activeHabit?.id === d.id ? 1 : 0.72))
      .on('click', (_event, d) => {
        setSelectedHabitId(d.id);
        setHoveredWeek(null);
      });

    // Left habit name labels
    g.selectAll('text.name')
      .data(habitRates)
      .join('text')
      .attr('class', 'name cursor-pointer fill-slate-700 dark:fill-slate-300')
      .attr('x', -10)
      .attr('y', (d) => (y(d.id) ?? 0) + y.bandwidth() / 2)
      .attr('dy', '0.35em')
      .attr('text-anchor', 'end')
      .style('font-size', '11px')
      .style('font-weight', (d) => (activeHabit?.id === d.id ? '700' : '500'))
      .text((d) => d.shortName)
      .on('click', (_event, d) => {
        setSelectedHabitId(d.id);
        setHoveredWeek(null);
      });

    // Right percentage labels
    g.selectAll('text.pct')
      .data(habitRates)
      .join('text')
      .attr('class', 'pct fill-slate-700 dark:fill-slate-200 font-mono')
      .attr('x', innerW + 8)
      .attr('y', (d) => (y(d.id) ?? 0) + y.bandwidth() / 2)
      .attr('dy', '0.35em')
      .style('font-size', '11px')
      .style('font-weight', '600')
      .text((d) => `${d.rate}%`);
  }, [habitRates, barWidth, activeHabit?.id]);

  if (habits.length === 0 || !activeHabit) return null;

  const activeStats = getHabitStats(activeHabit, todayStr);
  const latestPoint = hoveredWeek || weeklyTrend[weeklyTrend.length - 1];

  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            Habit Trends &amp; Success Rates
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            6-week completion trend and 30-day success rate by habit
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="d3-habit-select" className="sr-only">
            Select habit for weekly trend
          </label>
          <select
            id="d3-habit-select"
            value={activeHabit.id}
            onChange={(e) => {
              setSelectedHabitId(e.target.value);
              setHoveredWeek(null);
            }}
            className="min-h-[40px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200"
          >
            {habits.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* D3 Weekly Trend Chart */}
        <div className="lg:col-span-7 space-y-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                {activeHabit.name} · Weekly Trend
              </h3>
              {latestPoint && (
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                  {latestPoint.label} ({latestPoint.rangeLabel}): {latestPoint.completed}/
                  {latestPoint.target} ({latestPoint.rate}%)
                </p>
              )}
            </div>
            <div className="font-mono tabular-nums text-xs font-semibold text-slate-600 dark:text-slate-300">
              {activeStats.completionRate}% overall · {activeStats.bestStreak}
              {activeHabit.frequency === 'weekly' ? 'w' : 'd'} best
            </div>
          </div>

          <div ref={trendContainerRef} className="w-full">
            <svg
              ref={trendSvgRef}
              width={trendWidth}
              height={210}
              viewBox={`0 0 ${trendWidth} 210`}
              className="w-full h-auto overflow-visible"
              role="img"
              aria-label={`Weekly completion trend chart for ${activeHabit.name}`}
            />
          </div>
        </div>

        {/* D3 Individual Habit Success Rates Bar Chart */}
        <div className="lg:col-span-5 space-y-2.5">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100">
              Individual Success Rates
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Tap any habit bar to inspect its weekly trend
            </p>
          </div>

          <div ref={barContainerRef} className="w-full">
            <svg
              ref={barSvgRef}
              width={barWidth}
              height={Math.max(140, habits.length * 34 + 14)}
              className="w-full h-auto overflow-visible"
              role="img"
              aria-label="Success rates comparison chart across individual habits"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
