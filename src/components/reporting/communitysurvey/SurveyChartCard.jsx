import React from 'react';
import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { cn } from '@/lib/utils';

const PALETTE = [
  'hsl(var(--accent))',
  'hsl(var(--primary))',
  'hsl(var(--highlight))',
  'hsl(var(--chart-3))',
  'hsl(var(--chart-5))',
  'hsl(var(--success))',
  'hsl(var(--muted-foreground))',
];

const MAX_BARS = 12;

// One question's distribution, drawn either as horizontal bars or as a pie with
// its own legend. Percentages are of respondents who answered.
export default function SurveyChartCard({ title, subtitle, data = [], variant = 'bar', note, className }) {
  const rows = (data || []).filter(item => item.count > 0);
  const shown = rows.slice(0, MAX_BARS);

  return (
    <div className={cn('rounded-xl border bg-card p-4 sm:p-5', className)}>
      <div>
        <h3 className="text-sm font-semibold leading-snug text-foreground">{title}</h3>
        {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
      </div>

      {shown.length === 0 ? (
        <p className="mt-6 rounded-lg bg-muted/50 px-3 py-6 text-center text-xs text-muted-foreground">
          No responses match these filters yet.
        </p>
      ) : variant === 'pie' ? (
        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="h-[190px] w-full sm:w-1/2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={shown}
                  dataKey="count"
                  nameKey="label"
                  innerRadius={45}
                  outerRadius={78}
                  paddingAngle={2}
                  strokeWidth={0}
                >
                  {shown.map((entry, index) => (
                    <Cell key={entry.value} fill={PALETTE[index % PALETTE.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value, name) => [`${value} responses`, name]}
                  contentStyle={{ fontSize: 12, borderRadius: 8 }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="w-full space-y-1.5 sm:w-1/2">
            {shown.map((item, index) => (
              <li key={item.value} className="flex items-center justify-between gap-2 text-xs">
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: PALETTE[index % PALETTE.length] }}
                  />
                  <span className="truncate text-foreground">{item.label}</span>
                </span>
                <span className="shrink-0 font-semibold text-foreground">
                  {item.count} <span className="font-normal text-muted-foreground">({item.pct}%)</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="mt-3" style={{ height: Math.max(170, shown.length * 32 + 20) }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={shown} layout="vertical" margin={{ top: 4, right: 34, bottom: 4, left: 0 }}>
              <XAxis type="number" hide />
              <YAxis
                type="category"
                dataKey="label"
                width={168}
                tick={{ fontSize: 11, fill: 'hsl(var(--foreground))' }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                formatter={(value) => [`${value} responses`, '']}
                contentStyle={{ fontSize: 12, borderRadius: 8 }}
              />
              <Bar dataKey="count" fill="hsl(var(--accent))" radius={[0, 6, 6, 0]} barSize={18}>
                <LabelList dataKey="count" position="right" fontSize={11} fill="hsl(var(--foreground))" />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {note && <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">{note}</p>}
    </div>
  );
}