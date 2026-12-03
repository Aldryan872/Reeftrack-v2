'use client';

import React, { useMemo, useState } from 'react';
import {
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  QrCode,
  Search,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import type { BatchStatus } from '@prisma/client';
import { MixtureOptimizerPanel } from '@/components/features/MixtureOptimizerPanel';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Label } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/primitives';
import { exportReefTrackPdf } from '@/lib/pdf-export';
import { BATCH_STATUS_META } from '@/lib/utils';

export interface FacultyBatchItem {
  id: string;
  batchCode: string;
  title: string;
  profileKey: string;
  mixSummaryText: string;
  latestMixScore: number;
  latestSuitability: string;
  status: BatchStatus;
  totalUnits: number;
  deployedUnits: number;
  deployments: { siteName: string }[];
}

export function FacultyBatchesTab({
  subTab,
  onSubTabChange,
  batches,
  deployments,
  searchQ,
  onSearchChange,
  preparedBy,
  onOpenImport,
  onInspectBatch,
  onOpenQr,
}: {
  subTab: string;
  onSubTabChange: (t: string) => void;
  batches: FacultyBatchItem[];
  deployments: {
    siteName: string;
    municipality: string;
    latitude: number;
    longitude: number;
    unitsDeployed: number;
    deploymentDate: string;
    batch: { batchCode: string };
  }[];
  searchQ: string;
  onSearchChange: (q: string) => void;
  preparedBy: string;
  onOpenImport: () => void;
  onInspectBatch: (code: string) => void;
  onOpenQr: (code: string) => void;
}) {
  const [reportProfileFilter, setReportProfileFilter] = useState('');
  const [reportStatusFilter, setReportStatusFilter] = useState('');
  const [reportFrom, setReportFrom] = useState('');
  const [reportTo, setReportTo] = useState('');

  const xlsxFilterQueryString = useMemo(() => {
    const p = new URLSearchParams();
    if (reportProfileFilter) p.set('profile', reportProfileFilter);
    if (reportStatusFilter) p.set('status', reportStatusFilter);
    if (reportFrom) p.set('from', reportFrom);
    if (reportTo) p.set('to', reportTo);
    const qs = p.toString();
    return qs ? `?${qs}` : '';
  }, [reportProfileFilter, reportStatusFilter, reportFrom, reportTo]);

  const handleExportPdf = () => {
    const filteredBatches = batches.filter((b) => {
      if (reportProfileFilter && b.profileKey !== reportProfileFilter) return false;
      if (reportStatusFilter && b.status !== reportStatusFilter) return false;
      return true;
    });
    exportReefTrackPdf({
      reportTitle: 'Faculty / Researcher Production & Monitoring Summary',
      preparedBy,
      roleLabel: 'Faculty / Researcher',
      batches: filteredBatches,
      deployments,
    });
    toast.success('Branded DOrSU PDF Report generated!');
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-gradient-to-r from-[#132b3a] to-[#1d6f82] p-5 text-white">
        <h1 className="font-display text-xl font-extrabold">
          Faculty Batch Management &amp; Mixture Optimizer
        </h1>
        <p className="mt-0.5 text-xs text-[#cde7ee]">
          Create, evaluate, validate, generate QR labels, and manage revision histories across all ACRPF reef batches.
        </p>
      </div>

      <Tabs value={subTab} onValueChange={onSubTabChange}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="batches">Batches ({batches.length})</TabsTrigger>
            <TabsTrigger value="optimizer">Optimizer &amp; New Batch</TabsTrigger>
            <TabsTrigger value="reports">Reports &amp; Exports</TabsTrigger>
          </TabsList>

          {subTab === 'batches' && (
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-64">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search RT-CHINA-2026, Bobon..."
                  value={searchQ}
                  onChange={(e) => onSearchChange(e.target.value)}
                  className="h-9 pl-8 text-xs"
                />
              </div>
              <Button size="sm" variant="outline" onClick={onOpenImport}>
                <Upload className="h-3.5 w-3.5" /> Import Logbook
              </Button>
            </div>
          )}
        </div>

        <TabsContent value="batches">
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-muted/40 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-3 py-3">Batch</th>
                    <th className="px-3 py-3">Mixture &amp; Profile</th>
                    <th className="px-3 py-3 text-right">Score</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3">Units / Sites</th>
                    <th className="px-3 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {batches.map((b) => (
                    <tr key={b.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-3 py-2.5">
                        <div className="font-mono font-bold text-[#1d6f82] whitespace-nowrap">
                          {b.batchCode}
                        </div>
                        <div className="text-[11px] text-muted-foreground max-w-[185px] truncate">
                          {b.title}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge variant="outline" className="mb-1 text-[10px]">
                          {b.profileKey === 'TERRACOTTA_KILN'
                            ? 'ACRPF Terracotta RTP'
                            : 'Stabilized Clay (Ref)'}
                        </Badge>
                        <div className="font-mono text-[11px] text-muted-foreground max-w-[230px] truncate">
                          {b.mixSummaryText}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-extrabold tabular-nums whitespace-nowrap">
                        {b.latestMixScore}/100
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <Badge variant={BATCH_STATUS_META[b.status]?.tone ?? 'teal'}>
                          {BATCH_STATUS_META[b.status]?.label ?? b.status}
                        </Badge>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-[11px]">
                        <div className="whitespace-nowrap">
                          {b.deployedUnits}/{b.totalUnits} units
                        </div>
                        <div className="text-muted-foreground truncate max-w-[145px]">
                          {b.deployments[0]?.siteName || 'ACRPF Facility Yard'}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex gap-1.5">
                          <Button
                            size="sm"
                            variant="soft"
                            className="h-7 px-2.5 text-[11px]"
                            onClick={() => onInspectBatch(b.batchCode)}
                          >
                            Inspect
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 px-2"
                            onClick={() => onOpenQr(b.batchCode)}
                            aria-label={`Open QR for ${b.batchCode}`}
                          >
                            <QrCode className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="optimizer">
          <MixtureOptimizerPanel
            allowCreateBatch
            onBatchCreated={(code) => {
              onSubTabChange('batches');
              onOpenQr(code);
            }}
          />
        </TabsContent>

        <TabsContent value="reports" className="space-y-4">
          <Card>
            <CardContent className="p-4 grid grid-cols-1 gap-3 sm:grid-cols-4 text-xs">
              <div className="space-y-1">
                <Label>Profile Filter</Label>
                <select
                  value={reportProfileFilter}
                  onChange={(e) => setReportProfileFilter(e.target.value)}
                  className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
                >
                  <option value="">All Profiles</option>
                  <option value="TERRACOTTA_KILN">ACRPF Terracotta RTP</option>
                  <option value="STABILIZED_CLAY">Stabilized Clay (Ref)</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label>Batch Status</Label>
                <select
                  value={reportStatusFilter}
                  onChange={(e) => setReportStatusFilter(e.target.value)}
                  className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs"
                >
                  <option value="">All Statuses</option>
                  <option value="VALIDATED_READY">Validated &amp; Ready</option>
                  <option value="PARTIALLY_DEPLOYED">Partially Deployed</option>
                  <option value="FULLY_DEPLOYED">Fully Deployed</option>
                  <option value="CURING">Curing / Firing</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label>From Date</Label>
                <Input
                  type="date"
                  value={reportFrom}
                  onChange={(e) => setReportFrom(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label>To Date</Label>
                <Input
                  type="date"
                  value={reportTo}
                  onChange={(e) => setReportTo(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <FileText className="h-4 w-4 text-[#df583b]" />
                  Executive PDF Report
                </CardTitle>
                <CardDescription>
                  Branded DOrSU ACRPF production, mixture score, and Pujada Bay GPS site registry report.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button className="w-full" onClick={handleExportPdf}>
                  <Download className="h-4 w-4" /> Download PDF
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                  Multi-Sheet Excel (.xlsx)
                </CardTitle>
                <CardDescription>
                  Formula-sanitized 10-sheet workbook including Batches, Brick &amp; Clay RTP Ledgers, Kilns, Dispatches, Audits, and Staff Roster.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button className="w-full" variant="outline" asChild>
                  <a href={`/api/reports/export/xlsx${xlsxFilterQueryString}`}>
                    <Download className="h-4 w-4" /> Export Excel Workbook
                  </a>
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Database className="h-4 w-4 text-[#1d6f82]" />
                  Full JSON Research Archive
                </CardTitle>
                <CardDescription>
                  Complete machine-readable backup of rule profiles, revisions, deployments, and logs.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button className="w-full" variant="soft" asChild>
                  <a href="/api/reports/export/backup">
                    <Download className="h-4 w-4" /> Export JSON Archive
                  </a>
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
