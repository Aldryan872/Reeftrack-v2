'use client';

import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export interface AnalyticsChartsProps {
  mixPerformance: {
    batchCode: string;
    score: number;
    units: number;
    deployed: number;
    profile: string;
  }[];
  ecologicalTrend: {
    date: string;
    site: string;
    batchCode: string;
    coralRecruits: number;
    avgGrowthCm: number;
    biocolonizationPct: number;
  }[];
  ingredientPerformance?: {
    batchCode: string;
    clay: number;
    cement: number;
    pozzolan: number;
    fiber: number;
    avgBiocolonization: number;
    mixScore: number;
  }[];
  productionTimeline?: {
    month: string;
    batches: number;
    unitsProduced: number;
    unitsDeployed: number;
  }[];
}

export function AnalyticsCharts({
  mixPerformance,
  ecologicalTrend,
  ingredientPerformance = [],
  productionTimeline = [],
}: AnalyticsChartsProps) {
  return (
    <div className="space-y-5">
      {/* Row 1: Batch Score + Ecological Recruitment */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">
              Batch Rule-Engine Score &amp; Deployment Units
            </CardTitle>
            <CardDescription>
              Suitability score (0–100) compared against units deployed per production batch.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={mixPerformance} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#dce7ec" opacity={0.6} />
                  <XAxis dataKey="batchCode" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 8,
                      border: '1px solid #dce7ec',
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="score" name="Mix Score" fill="#1d6f82" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="deployed" name="Units Deployed" fill="#df583b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">
              Pujada Bay Coral Recruitment &amp; Biocolonization Trend
            </CardTitle>
            <CardDescription>
              Observed baby coral recruit counts and benthic biocolonization (%) across dive transects.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={ecologicalTrend} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="recruitsGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#1d6f82" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#1d6f82" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="bioGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#df583b" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#df583b" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#dce7ec" opacity={0.6} />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 8,
                      border: '1px solid #dce7ec',
                      fontSize: 12,
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Area
                    type="monotone"
                    dataKey="coralRecruits"
                    name="Coral Recruits"
                    stroke="#1d6f82"
                    strokeWidth={2}
                    fill="url(#recruitsGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="biocolonizationPct"
                    name="Biocolonization (%)"
                    stroke="#df583b"
                    strokeWidth={2}
                    fill="url(#bioGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Row 2: Paper-Specified Charts (Ingredient Performance, Coral Growth cm, Production Timeline) */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Ingredient Performance Comparison</CardTitle>
            <CardDescription>
              Clay, cement, pozzolan &amp; coir fiber ratios compared with post-deployment biocolonization (%).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={ingredientPerformance}
                  margin={{ top: 6, right: 8, left: -18, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#dce7ec" opacity={0.6} />
                  <XAxis dataKey="batchCode" tick={{ fontSize: 9 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={{ borderRadius: 8, fontSize: 11 }} />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  <Bar dataKey="clay" name="Clay %" stackId="mix" fill="#132b3a" />
                  <Bar dataKey="cement" name="Cement %" stackId="mix" fill="#5f95a3" />
                  <Bar dataKey="pozzolan" name="Pozzolan %" stackId="mix" fill="#1d6f82" />
                  <Bar dataKey="fiber" name="Coir %" stackId="mix" fill="#df583b" />
                  <Bar dataKey="avgBiocolonization" name="Bio %" fill="#10b981" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Coral Growth Measurement Curve (cm)</CardTitle>
            <CardDescription>
              Average coral polyp growth (cm) recorded across Pujada Bay GPS transects (Pre-Final Item #3).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={ecologicalTrend}
                  margin={{ top: 6, right: 12, left: -18, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#dce7ec" opacity={0.6} />
                  <XAxis dataKey="date" tick={{ fontSize: 9 }} />
                  <YAxis tick={{ fontSize: 10 }} unit="cm" />
                  <Tooltip contentStyle={{ borderRadius: 8, fontSize: 11 }} />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  <Line
                    type="monotone"
                    dataKey="avgGrowthCm"
                    name="Avg Coral Growth (cm)"
                    stroke="#df583b"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#132b3a' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Monthly Production Timeline</CardTitle>
            <CardDescription>
              Reef units produced vs. seabed units deployed by production month.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={productionTimeline}
                  margin={{ top: 6, right: 8, left: -18, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#dce7ec" opacity={0.6} />
                  <XAxis dataKey="month" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={{ borderRadius: 8, fontSize: 11 }} />
                  <Legend wrapperStyle={{ fontSize: 10 }} />
                  <Bar
                    dataKey="unitsProduced"
                    name="Units Produced"
                    fill="#5f95a3"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="unitsDeployed"
                    name="Units Deployed"
                    fill="#1d6f82"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
