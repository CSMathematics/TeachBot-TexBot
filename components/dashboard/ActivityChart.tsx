import React from 'react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';

export interface ActivityPoint {
  name: string;
  exams: number;
  worksheets: number;
}

/** Weekly activity chart. Code-split: recharts is only fetched when the Dashboard renders. */
const ActivityChart: React.FC<{ data: ActivityPoint[] }> = ({ data }) => (
  <ResponsiveContainer width="100%" height="100%">
    <AreaChart data={data}>
      <defs>
        <linearGradient id="colorExams" x1="0" y1="0" x2="0" y2="1">
          <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.2} />
          <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
        </linearGradient>
        <linearGradient id="colorWorksheets" x1="0" y1="0" x2="0" y2="1">
          <stop offset="5%" stopColor="hsl(var(--muted-foreground))" stopOpacity={0.12} />
          <stop offset="95%" stopColor="hsl(var(--muted-foreground))" stopOpacity={0} />
        </linearGradient>
      </defs>
      <XAxis
        dataKey="name"
        tickLine={false}
        axisLine={false}
        tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11, fontFamily: '"JetBrains Mono", monospace' }}
      />
      <YAxis
        allowDecimals={false}
        tickLine={false}
        axisLine={false}
        tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11, fontFamily: '"JetBrains Mono", monospace' }}
      />
      <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="hsl(var(--border))" />
      <Tooltip
        contentStyle={{
          borderRadius: '8px',
          border: '1px solid hsl(var(--border))',
          background: 'hsl(var(--card))',
          color: 'hsl(var(--card-foreground))',
          fontSize: '12px',
        }}
      />
      <Area
        name="Διαγωνίσματα"
        type="monotone"
        dataKey="exams"
        stroke="hsl(var(--primary))"
        strokeWidth={2}
        fillOpacity={1}
        fill="url(#colorExams)"
      />
      <Area
        name="Φυλλάδια"
        type="monotone"
        dataKey="worksheets"
        stroke="hsl(var(--muted-foreground))"
        strokeWidth={2}
        fillOpacity={1}
        fill="url(#colorWorksheets)"
      />
    </AreaChart>
  </ResponsiveContainer>
);

export default ActivityChart;
