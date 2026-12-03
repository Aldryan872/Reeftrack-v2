'use client';

import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export interface AcrpfAnalyticsPayload {
  stockTimeline: {
    date: string;
    printed: number;
    target: number;
    deficit: number;
    airDried: number;
    firedUsable: number;
    overallTotal: number;
    loadedToKiln: number;
  }[];
  monthlyProduction: {
    month: string;
    printed: number;
    target: number;
    kilnLoaded: number;
    deployed: number;
    cracked: number;
  }[];
  kilnComparison: {
    kiln: string;
    kilnType: string;
    runs: number;
    loaded: number;
    good: number;
    hairline: number;
    major: number;
    overBurnt: number;
    accidental: number;
    yieldPct: number;
    crackRatePct: number;
  }[];
  downtimePareto: {
    tag: string;
    label: string;
    incidents: number;
    cumulativePct: number;
  }[];
  rtpSeries: {
    date: string;
    soakedKg: number;
    preparedRtpKg: number;
    usedRtpKg: number;
    remainingRtpKg: number;
    kgPerBrick: number | null;
    targetKgPerBrick: number;
  }[];
}

export function AcrpfOpsCharts({ data }: { data?: AcrpfAnalyticsPayload }) {
  if (!data) {
    return (
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="h-72 animate-pulse rounded-xl bg-muted/60" />
        ))}
      </div>
    );
  }

  // Sample every 2nd point on dense stock timeline if > 80 rows for crisp rendering
  const stockPoints =
    data.stockTimeline.length > 80
      ? data.stockTimeline.filter((_, idx) => idx % 2 === 0 || idx === data.stockTimeline.length - 1)
      : data.stockTimeline;

  const rtpEffPoints = data.rtpSeries.filter((r) => r.usedRtpKg > 0 || r.remainingRtpKg > 0);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {/* Chart 1: Monthly Production vs Target & Kiln Load */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-sm">Monthly Brick Output vs. Target &amp; Kiln Load</CardTitle>
            <Badge variant="teal">Oct 2025 – Jun 2026</Badge>
          </div>
          <CardDescription>
            Tracks newly printed bricks against scheduled target and total fired kiln loads per month.
          </CardDescription>
        </CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data.monthlyProduction}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2ecee" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="printed" name="Printed Bricks" fill="#1d6f82" radius={[4, 4, 0, 0]} />
              <Bar dataKey="kilnLoaded" name="Fired in Kilns" fill="#df583b" radius={[4, 4, 0, 0]} />
              <Line
                type="monotone"
                dataKey="target"
                name="Scheduled Target"
                stroke="#132b3a"
                strokeWidth={2}
                strokeDasharray="4 3"
                dot={{ r: 3 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Chart 2: Cumulative Inventory Trajectory (Air-Dried vs Usable Fired) */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-sm">Cumulative Stock Trajectory (Air-Dried vs. Fired)</CardTitle>
            <Badge variant="emerald">Live Running Balances</Badge>
          </div>
          <CardDescription>
            Visualizes greenware build-up and China Kiln surge converting air-dried stock into usable fired reefs.
          </CardDescription>
        </CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={stockPoints}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2ecee" />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} minTickGap={24} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Area
                type="monotone"
                dataKey="firedUsable"
                name="Usable Fired Stock"
                stackId="1"
                stroke="#1d6f82"
                fill="#1d6f82"
                fillOpacity={0.35}
              />
              <Area
                type="monotone"
                dataKey="airDried"
                name="Air-Dried Pool"
                stackId="1"
                stroke="#5f95a3"
                fill="#5f95a3"
                fillOpacity={0.28}
              />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Chart 3: Kiln Yield & Defect Comparison (Reyes vs China) */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-sm">Kiln Yield &amp; Defect Breakdown: Reyes vs. China Kiln</CardTitle>
            <Badge variant="coral">1,040 °C / 13 hr Curve</Badge>
          </div>
          <CardDescription>
            Compares good fired yield against hairline cracks, major cracks, over-burnt, and accidental breakage.
          </CardDescription>
        </CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.kilnComparison}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2ecee" />
              <XAxis dataKey="kiln" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar dataKey="good" name="Good Usable" stackId="k" fill="#1d6f82" />
              <Bar dataKey="hairline" name="Hairline Cracks" stackId="k" fill="#f59e0b" />
              <Bar dataKey="major" name="Major Cracks" stackId="k" fill="#df583b" />
              <Bar dataKey="overBurnt" name="Over-Burnt" stackId="k" fill="#7c2d12" />
              <Bar dataKey="accidental" name="Accidental Dmg" stackId="k" fill="#64748b" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Chart 4: Downtime & Defect Root-Cause Pareto */}
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-sm">Facility Downtime &amp; Defect Root-Cause Pareto</CardTitle>
            <Badge variant="amber">Operational Bottlenecks</Badge>
          </div>
          <CardDescription>
            Ranked frequency of stoppages &amp; quality issues (weather, WFH/holidays, pin/motor faults, hauling).
          </CardDescription>
        </CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={data.downtimePareto.slice(0, 8)}
              layout="vertical"
              margin={{ left: 12, right: 16 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2ecee" />
              <XAxis type="number" tick={{ fontSize: 11 }} />
              <YAxis
                type="category"
                dataKey="label"
                width={150}
                tick={{ fontSize: 10 }}
              />
              <Tooltip />
              <Bar dataKey="incidents" name="Logged Days" fill="#df583b" radius={[0, 4, 4, 0]} />
            </ComposedChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Chart 5 (Full-Width): RTP Clay Mass-Balance & kg/brick Efficiency */}
      <Card className="lg:col-span-2">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-sm">
              RTP Clay Mass-Balance &amp; Consumption Efficiency (kg / Brick vs. 8.0 kg Standard)
            </CardTitle>
            <Badge variant="teal">67 : 3.9 : 3.9 : 25.2</Badge>
          </div>
          <CardDescription>
            Tracks daily Prepared vs. Used Ready-to-Print clay (kg) alongside remaining shop-floor RTP buffer and 8.0 kg/brick benchmark.
          </CardDescription>
        </CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={rtpEffPoints}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2ecee" />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} minTickGap={18} />
              <YAxis yAxisId="kg" tick={{ fontSize: 11 }} />
              <YAxis yAxisId="eff" orientation="right" domain={[0, 14]} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar yAxisId="kg" dataKey="preparedRtpKg" name="Prepared RTP (kg)" fill="#5f95a3" />
              <Bar yAxisId="kg" dataKey="usedRtpKg" name="Used RTP (kg)" fill="#1d6f82" />
              <Line
                yAxisId="kg"
                type="monotone"
                dataKey="remainingRtpKg"
                name="Remaining RTP Buffer (kg)"
                stroke="#132b3a"
                strokeWidth={2}
                dot={false}
              />
              <ReferenceLine
                yAxisId="eff"
                y={8}
                stroke="#df583b"
                strokeDasharray="4 4"
                label={{ value: '8.0 kg/brick', position: 'insideTopRight', fontSize: 10, fill: '#df583b' }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
