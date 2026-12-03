'use client';

import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ClipboardCheck, FileSpreadsheet, Layers, Upload } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/primitives';
import {
  EFFICIENCY_MAX_KG_PER_BRICK,
  EFFICIENCY_MIN_KG_PER_BRICK,
} from '@/lib/acrpf/ledgerMath';
import { AcrpfWorkbookImportModal } from './AcrpfWorkbookImportModal';
import { BrickLedgerSubTab } from './subtabs/BrickLedgerSubTab';
import { ClayRtpSubTab } from './subtabs/ClayRtpSubTab';
import { PhysicalAuditsSubTab } from './subtabs/PhysicalAuditsSubTab';

export function FacilityLedgersPanel({ readOnly = false }: { readOnly?: boolean }) {
  const [subTab, setSubTab] = useState('bricks');
  const [monthFilter, setMonthFilter] = useState('');
  const [tagFilter, setTagFilter] = useState<string>('NONE');
  const [searchQ, setSearchQ] = useState('');
  const [importOpen, setImportOpen] = useState(false);

  const brickQuery = useQuery({
    queryKey: ['acrpf-brick-logs', monthFilter, tagFilter, searchQ],
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (monthFilter) qs.set('month', monthFilter);
      if (tagFilter && tagFilter !== 'NONE') qs.set('downtimeTag', tagFilter);
      if (searchQ.trim()) qs.set('q', searchQ.trim());
      return (await fetch(`/api/acrpf/brick-logs?${qs.toString()}`)).json();
    },
  });

  const clayQuery = useQuery({
    queryKey: ['acrpf-clay-logs', monthFilter],
    enabled: subTab === 'clay' || subTab === 'bricks',
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (monthFilter) qs.set('month', monthFilter);
      return (await fetch(`/api/acrpf/clay-logs?${qs.toString()}`)).json();
    },
  });

  const auditsQuery = useQuery({
    queryKey: ['acrpf-physical-audits'],
    enabled: subTab === 'audits',
    queryFn: async () => (await fetch('/api/acrpf/audits')).json(),
  });

  const brickKpis = brickQuery.data?.kpis;
  const clayKpis = clayQuery.data?.kpis;
  const brickLogs = useMemo(() => brickQuery.data?.logs ?? [], [brickQuery.data]);
  const clayLogs = useMemo(() => clayQuery.data?.logs ?? [], [clayQuery.data]);
  const audits = useMemo(() => auditsQuery.data?.audits ?? [], [auditsQuery.data]);
  const auditsCount = auditsQuery.data?.audits?.length ?? brickKpis?.physicalAuditsCount ?? 0;

  const avgEfficiency = clayKpis?.avgKgPerBrick ?? 8.0;
  const efficiencyWarn =
    avgEfficiency < EFFICIENCY_MIN_KG_PER_BRICK || avgEfficiency > EFFICIENCY_MAX_KG_PER_BRICK;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-extrabold text-foreground">
            ACRPF Daily Production &amp; Clay Mass-Balance Ledgers
          </h2>
          <p className="text-xs text-muted-foreground">
            Server-computed running brick balances, cross-linked 8 kg/brick RTP mass-balance, physical inventory audits, and multi-sheet Excel import.
          </p>
        </div>
        {!readOnly && (
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => setImportOpen(true)}>
              <Upload className="h-3.5 w-3.5" /> Import ACRPF .xlsx
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => (window.location.href = '/api/reports/export/xlsx')}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" /> Export Clean .xlsx
            </Button>
          </div>
        )}
      </div>

      {/* Live Inventory KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        {[
          {
            label: 'Air-Dried Pool',
            value: brickKpis?.latestAirDried ?? '—',
            sub: `As of ${brickKpis?.latestDate ?? '—'}`,
            tone: 'text-[#1d6f82]',
          },
          {
            label: 'Usable Fired Stock',
            value: brickKpis?.latestFiredUsable ?? '—',
            sub: `${brickKpis?.totalLoadedToKiln ?? 0} cumulative fired`,
            tone: 'text-emerald-700 dark:text-emerald-400',
          },
          {
            label: 'Overall Brick Total',
            value: brickKpis?.latestOverallTotal ?? '—',
            sub: `${brickKpis?.totalDaysLogged ?? 0} journal days`,
            tone: 'text-[#132b3a] dark:text-white',
          },
          {
            label: 'Remaining RTP Mix',
            value: clayKpis ? `${clayKpis.latestRemainingRtpKg} kg` : '—',
            sub: `${clayKpis?.latestSoakedBalanceKg ?? 0} kg soaked queue`,
            tone: 'text-[#1d6f82]',
          },
          {
            label: 'Avg RTP / Brick',
            value: `${avgEfficiency} kg`,
            sub: efficiencyWarn ? 'Outside 7.0–9.5 kg!' : 'Target 8.0 kg/brick',
            tone: efficiencyWarn ? 'text-[#df583b]' : 'text-emerald-700 dark:text-emerald-400',
          },
          {
            label: 'Active Daily Target',
            value: `${brickKpis?.activeDailyTarget ?? 20} / day`,
            sub: `${brickKpis?.activeClayTargetKg ?? 250} kg clay target`,
            tone: 'text-[#132b3a] dark:text-white',
          },
        ].map((k) => (
          <Card key={k.label}>
            <CardContent className="p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                {k.label}
              </p>
              <p className={`mt-1 font-mono text-xl font-extrabold tabular-nums ${k.tone}`}>
                {k.value}
              </p>
              <p className="mt-0.5 text-[10px] text-muted-foreground truncate">{k.sub}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs value={subTab} onValueChange={setSubTab}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="bricks">
              <Layers className="mr-1.5 h-3.5 w-3.5" /> Daily Brick Inventory ({brickLogs.length})
            </TabsTrigger>
            <TabsTrigger value="clay">
              <FileSpreadsheet className="mr-1.5 h-3.5 w-3.5" /> Raw Clay &amp; RTP Mix ({clayLogs.length})
            </TabsTrigger>
            <TabsTrigger value="audits">
              <ClipboardCheck className="mr-1.5 h-3.5 w-3.5" /> Physical Audits ({auditsCount})
            </TabsTrigger>
          </TabsList>

          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="h-8 w-36 text-xs"
              aria-label="Filter by month"
            />
            {monthFilter && (
              <Button size="sm" variant="ghost" onClick={() => setMonthFilter('')}>
                All Months
              </Button>
            )}
          </div>
        </div>

        <TabsContent value="bricks" className="pt-2">
          <BrickLedgerSubTab
            readOnly={readOnly}
            logs={brickLogs}
            searchQ={searchQ}
            onSearchChange={setSearchQ}
            tagFilter={tagFilter}
            onTagFilterChange={setTagFilter}
            defaultTarget={brickKpis?.activeDailyTarget ?? 20}
          />
        </TabsContent>

        <TabsContent value="clay" className="pt-2">
          <ClayRtpSubTab
            readOnly={readOnly}
            logs={clayLogs}
            defaultClayTargetKg={brickKpis?.activeClayTargetKg ?? 250}
          />
        </TabsContent>

        <TabsContent value="audits" className="pt-2">
          <PhysicalAuditsSubTab readOnly={readOnly} audits={audits} />
        </TabsContent>
      </Tabs>

      <AcrpfWorkbookImportModal open={importOpen} onClose={() => setImportOpen(false)} />
    </div>
  );
}
