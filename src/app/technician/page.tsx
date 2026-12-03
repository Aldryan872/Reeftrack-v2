'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  BookOpen,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  History,
  Home,
  Layers,
  LogOut,
  MapPin,
  Moon,
  PlusCircle,
  QrCode,
  RefreshCw,
  Search,
  Sun,
} from 'lucide-react';
import { toast } from 'sonner';
import type { BatchStatus } from '@prisma/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { AnimatedQrScanIcon, ReefTrackLogo } from '@/components/icons/AnimatedIcons';
import { MixtureOptimizerPanel } from '@/components/features/MixtureOptimizerPanel';
import { DeploymentGisMap } from '@/components/features/DeploymentGisMap';
import { BatchLifecycleModal } from '@/components/features/BatchLifecycleModal';
import { QrLabelModal } from '@/components/features/QrLabelModal';
import { QrScannerModal } from '@/components/features/QrScannerModal';
import { UserManualModal } from '@/components/features/UserManualModal';
import { SusEvaluationModal } from '@/components/features/SusEvaluationModal';
import { ChangePasswordCard } from '@/components/features/ChangePasswordCard';
import { TechnicianShopFloorDeck } from '@/components/features/acrpf/TechnicianShopFloorDeck';
import { useThemeMode } from '@/components/providers/AppProviders';
import { exportReefTrackPdf, type PdfBatchRow, type PdfDeploymentRow } from '@/lib/pdf-export';
import { BATCH_STATUS_META, formatDateTime } from '@/lib/utils';
import { apiFetchJson } from '@/lib/api-client';

type TechTab = 'home' | 'batches' | 'map' | 'reports' | 'history';

export default function StudentTechnicianWorkspacePage() {
  const router = useRouter();
  const { darkMode, toggleDarkMode } = useThemeMode();

  const [tab, setTab] = useState<TechTab>('home');
  const [searchCode, setSearchCode] = useState('');
  const [showCreateOptimizer, setShowCreateOptimizer] = useState(false);

  const [inspectBatchCode, setInspectBatchCode] = useState<string | null>(null);
  const [qrBatchCode, setQrBatchCode] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [susOpen, setSusOpen] = useState(false);

  const meQuery = useQuery({
    queryKey: ['auth-me'],
    queryFn: () =>
      apiFetchJson<{ user?: { fullName?: string; email?: string } | null }>('/api/auth/me', {
        redirectOn401: false,
      }),
  });
  const analyticsQuery = useQuery({
    queryKey: ['analytics'],
    queryFn: () => apiFetchJson<{ kpis?: Record<string, number> }>('/api/analytics/overview'),
  });
  const batchesQuery = useQuery({
    queryKey: ['batches', searchCode],
    queryFn: () =>
      apiFetchJson<{
        batches?: (PdfBatchRow & {
          id: string;
          status: BatchStatus;
          deployments: { siteName: string }[];
        })[];
      }>(`/api/batches${searchCode ? `?q=${encodeURIComponent(searchCode)}` : ''}`),
  });
  const deploymentsQuery = useQuery({
    queryKey: ['deployments'],
    queryFn: () => apiFetchJson<{ deployments?: PdfDeploymentRow[] }>('/api/deployments'),
  });
  const loginHistoryQuery = useQuery({
    queryKey: ['login-history'],
    queryFn: () =>
      apiFetchJson<{
        records?: {
          id: string;
          deviceLabel: string;
          status: string;
          createdAt: string;
          ipAddress: string | null;
        }[];
      }>('/api/login-history'),
  });

  const user = meQuery.data?.user;
  const kpis = analyticsQuery.data?.kpis;
  const batches = useMemo(() => batchesQuery.data?.batches ?? [], [batchesQuery.data]);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    toast.success('Signed out.');
    router.push('/login');
    router.refresh();
  };

  const handleGeneratePdf = () => {
    exportReefTrackPdf({
      reportTitle: 'Student Technician Field Production & Deployment Summary',
      preparedBy: user?.fullName || 'Student Technician',
      roleLabel: 'Student Technician',
      batches,
      deployments: deploymentsQuery.data?.deployments ?? [],
    });
    toast.success('Mobile PDF Report downloaded!');
  };

  return (
    <div className="min-h-screen bg-[#f2f7f9] dark:bg-[#08151f] pb-24">
      {/* Compact Mobile-First Header (matches Figs. 26-29) */}
      <header className="sticky top-0 z-30 border-b border-border bg-white/95 dark:bg-[#0b1b26]/95 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <Link href="/">
                <ReefTrackLogo compact />
              </Link>
              <div className="min-w-0">
                <div className="font-display text-sm font-extrabold text-foreground truncate">
                  Technician Dashboard
                </div>
                <div className="text-[11px] font-mono text-muted-foreground truncate">
                  {user?.fullName || 'Student Technician'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                size="icon"
                variant="soft"
                onClick={() => setScannerOpen(true)}
                aria-label="Scan QR Code"
              >
                <AnimatedQrScanIcon className="h-4 w-4" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => setManualOpen(true)}
                aria-label="User Manual"
                title="ACRPF User Manual"
              >
                <BookOpen className="h-4 w-4 text-[#1d6f82]" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => setSusOpen(true)}
                aria-label="SUS Usability Survey"
                title="Submit SUS Usability Survey"
              >
                <ClipboardCheck className="h-4 w-4 text-[#df583b]" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                onClick={toggleDarkMode}
                aria-label="Toggle Dark Mode"
              >
                {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </Button>
              <Button
                size="icon"
                variant="outline"
                onClick={handleLogout}
                aria-label="Logout"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search batch code (e.g. RT-2026-001)..."
              value={searchCode}
              onChange={(e) => {
                setSearchCode(e.target.value);
                if (tab !== 'batches' && e.target.value.trim()) {
                  setTab('batches');
                }
              }}
              className="h-9 pl-9 text-xs bg-muted/40"
            />
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-6xl px-4 sm:px-6 pt-5 space-y-5">
        {/* HOME TAB (Fig. 26) */}
        {tab === 'home' && (
          <div className="space-y-5">
            <div className="rounded-2xl bg-gradient-to-br from-[#132b3a] via-[#1c5c6e] to-[#247a86] p-5 text-white shadow-sm">
              <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#a7dce8]">
                Welcome back
              </div>
              <h1 className="mt-0.5 font-display text-xl font-extrabold">
                Student Technician
              </h1>
              <p className="mt-1 text-xs text-[#d6edf2] leading-relaxed">
                Encode clay production batches, scan QR labels, update curing &amp; kiln progress, plot GPS deployments, and submit post-deployment dive logs.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: 'Batches', value: kpis?.totalBatches ?? '—' },
                { label: 'Avg Score', value: kpis ? `${kpis.avgMixScore}` : '—' },
                { label: 'QR Scans', value: kpis?.qrScansCount ?? '—' },
                { label: 'Monitoring Logs', value: kpis?.monitoringLogsCount ?? '—' },
              ].map((stat) => (
                <Card key={stat.label}>
                  <CardContent className="p-4">
                    <div className="text-[11px] text-muted-foreground">{stat.label}</div>
                    <div className="mt-1 font-mono text-2xl font-extrabold tabular-nums text-[#132b3a] dark:text-white">
                      {stat.value}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Today's ACRPF Shift Roster & 1-Tap Shop-Floor Loggers (Offline-Resilient) */}
            <TechnicianShopFloorDeck onQrCreated={(code) => setQrBatchCode(code)} />

            <div className="space-y-2.5">
              <h2 className="font-display text-sm font-bold text-foreground">Quick Actions</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    setTab('batches');
                    setShowCreateOptimizer(true);
                  }}
                  className="flex items-center gap-3.5 rounded-xl border border-border bg-card p-4 text-left hover:border-[#1d6f82] transition-all cursor-pointer"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#e6f3f6] text-[#1d6f82]">
                    <FlaskConical className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="font-display text-sm font-bold">Create Production Batch</div>
                    <div className="text-xs text-muted-foreground">
                      Score mixture formulation &amp; submit draft for Faculty approval
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setScannerOpen(true)}
                  className="flex items-center gap-3.5 rounded-xl border border-border bg-card p-4 text-left hover:border-[#1d6f82] transition-all cursor-pointer"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#fdece8] text-[#df583b]">
                    <QrCode className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="font-display text-sm font-bold">Scan Batch QR Label</div>
                    <div className="text-xs text-muted-foreground">
                      Open camera scanner to update curing, QC, or field monitoring
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setTab('map')}
                  className="flex items-center gap-3.5 rounded-xl border border-border bg-card p-4 text-left hover:border-[#1d6f82] transition-all cursor-pointer"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#e9f5f3] text-[#1f6a63]">
                    <MapPin className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="font-display text-sm font-bold">Record GPS Deployment</div>
                    <div className="text-xs text-muted-foreground">
                      Fetch phone GPS or drop a pin on Pujada Bay satellite map
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setTab('reports')}
                  className="flex items-center gap-3.5 rounded-xl border border-border bg-card p-4 text-left hover:border-[#1d6f82] transition-all cursor-pointer"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#eef3f8] text-[#132b3a]">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="font-display text-sm font-bold">Export Field Reports</div>
                    <div className="text-xs text-muted-foreground">
                      Generate PDF summary or Excel (.xlsx) workbook
                    </div>
                  </div>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* BATCHES CARD DECK TAB (Fig. 27 — clean responsive cards, zero table overflow!) */}
        {tab === 'batches' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h1 className="font-display text-lg font-extrabold">Batch Records</h1>
                <p className="text-xs text-muted-foreground">
                  Responsive batch cards optimized for workshop &amp; boat field logging.
                </p>
              </div>
              <Button
                size="sm"
                variant={showCreateOptimizer ? 'outline' : 'default'}
                onClick={() => setShowCreateOptimizer((v) => !v)}
              >
                <PlusCircle className="h-4 w-4" />
                {showCreateOptimizer ? 'Back to List' : 'New Batch'}
              </Button>
            </div>

            {showCreateOptimizer ? (
              <MixtureOptimizerPanel
                allowCreateBatch
                onBatchCreated={(code) => {
                  setShowCreateOptimizer(false);
                  setQrBatchCode(code);
                }}
              />
            ) : (
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {batches.map(
                  (b: {
                    id: string;
                    batchCode: string;
                    title: string;
                    mixSummaryText: string;
                    latestMixScore: number;
                    status: BatchStatus;
                    totalUnits: number;
                    deployedUnits: number;
                    deployments: { siteName: string }[];
                  }) => (
                    <Card key={b.id} className="overflow-hidden">
                      <CardContent className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                              Batch Code
                            </div>
                            <div className="font-mono text-base font-extrabold text-[#132b3a] dark:text-white">
                              {b.batchCode}
                            </div>
                          </div>
                          <Badge variant={BATCH_STATUS_META[b.status]?.tone ?? 'teal'}>
                            {BATCH_STATUS_META[b.status]?.shortLabel ?? b.status}
                          </Badge>
                        </div>

                        <p className="text-xs font-medium text-foreground">{b.title}</p>
                        <p className="font-mono text-[11px] text-[#1d6f82] dark:text-[#66c5d8]">
                          {b.mixSummaryText}
                        </p>

                        <div className="grid grid-cols-2 gap-2">
                          <div className="rounded-lg bg-muted/60 p-2.5">
                            <div className="text-[10px] uppercase text-muted-foreground">
                              Mix Score
                            </div>
                            <div className="font-mono text-sm font-bold">
                              {b.latestMixScore} / 100
                            </div>
                          </div>
                          <div className="rounded-lg bg-muted/60 p-2.5">
                            <div className="text-[10px] uppercase text-muted-foreground">
                              Location / Units
                            </div>
                            <div className="text-xs font-semibold truncate">
                              {b.deployments[0]?.siteName?.replace('Pujada Bay — ', '') ||
                                `${b.totalUnits} units in yard`}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setInspectBatchCode(b.batchCode)}
                            className="h-10"
                          >
                            View / Update
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => setQrBatchCode(b.batchCode)}
                            className="h-10"
                          >
                            <QrCode className="h-4 w-4" /> QR Label
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  )
                )}
              </div>
            )}
          </div>
        )}

        {/* GIS DEPLOYMENT MAP TAB (Fig. 28) */}
        {tab === 'map' && (
          <div className="space-y-3">
            <div>
              <h1 className="font-display text-lg font-extrabold">GIS Deployment Map</h1>
              <p className="text-xs text-muted-foreground">
                Satellite preview of Davao Oriental / Pujada Bay reef markers with GPS coordinate recording.
              </p>
            </div>
            <DeploymentGisMap
              canRecordDeployment={true}
              accentTone="teal"
              onOpenBatch={(code) => setInspectBatchCode(code)}
            />
          </div>
        )}

        {/* REPORTS TAB (Fig. 29) */}
        {tab === 'reports' && (
          <div className="space-y-4">
            <div>
              <h1 className="font-display text-lg font-extrabold">Field Reports &amp; Summary</h1>
              <p className="text-xs text-muted-foreground">
                Generate mobile-friendly PDF certificates, Excel spreadsheets, and refresh live facility analytics.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Card>
                <CardContent className="p-4">
                  <div className="text-[11px] text-muted-foreground">Total Batches</div>
                  <div className="mt-1 font-mono text-2xl font-extrabold">
                    {kpis?.totalBatches ?? '—'}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="text-[11px] text-muted-foreground">Average Score</div>
                  <div className="mt-1 font-mono text-2xl font-extrabold text-[#1d6f82]">
                    {kpis ? `${kpis.avgMixScore}/100` : '—'}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="text-[11px] text-muted-foreground">QC Passed</div>
                  <div className="mt-1 font-mono text-2xl font-extrabold text-emerald-600">
                    {kpis?.passedQc ?? '—'}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="text-[11px] text-muted-foreground">Pending Review</div>
                  <div className="mt-1 font-mono text-2xl font-extrabold text-[#df583b]">
                    {(kpis?.pendingDrafts ?? 0) + (kpis?.pendingMonitoring ?? 0)}
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="space-y-2.5">
              <Button className="w-full h-11" onClick={handleGeneratePdf}>
                <FileText className="h-4 w-4" /> Generate PDF Report
              </Button>
              <Button variant="outline" className="w-full h-11" asChild>
                <a href="/api/reports/export/xlsx">
                  <FileSpreadsheet className="h-4 w-4" /> Export Excel (.xlsx)
                </a>
              </Button>
              <Button
                variant="soft"
                className="w-full h-11"
                onClick={() => {
                  analyticsQuery.refetch();
                  batchesQuery.refetch();
                  toast.success('Analytics refreshed!');
                }}
              >
                <RefreshCw className="h-4 w-4" /> Refresh Analytics
              </Button>
            </div>
          </div>
        )}

        {/* HISTORY & ACCOUNT SECURITY TAB */}
        {tab === 'history' && (
          <div className="space-y-4">
            <h1 className="font-display text-lg font-extrabold">Session History &amp; Account Security</h1>
            <ChangePasswordCard />
            <Card>
              <CardContent className="p-0 divide-y divide-border">
                {(loginHistoryQuery.data?.records ?? []).map(
                  (r: {
                    id: string;
                    deviceLabel: string;
                    status: string;
                    createdAt: string;
                    ipAddress: string | null;
                  }) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between gap-2 px-4 py-3 text-xs"
                    >
                      <div>
                        <div className="font-semibold">{r.deviceLabel}</div>
                        <div className="font-mono text-[11px] text-muted-foreground">
                          {formatDateTime(r.createdAt)} · {r.ipAddress || 'local'}
                        </div>
                      </div>
                      <Badge variant={r.status === 'SUCCESS' ? 'emerald' : 'amber'}>
                        {r.status}
                      </Badge>
                    </div>
                  )
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </main>

      {/* Mobile-First Sticky 5-Tab Bottom Navigation Bar (Matches Figs. 26-29, 48px touch targets!) */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white/95 dark:bg-[#0b1b26]/95 backdrop-blur-md">
        <div className="mx-auto grid max-w-6xl grid-cols-5">
          {(
            [
              { key: 'home', label: 'Home', Icon: Home },
              { key: 'batches', label: 'Batches', Icon: Layers },
              { key: 'map', label: 'Map', Icon: MapPin },
              { key: 'reports', label: 'Reports', Icon: FileText },
              { key: 'history', label: 'History', Icon: History },
            ] as const
          ).map(({ key, label, Icon }) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`flex min-h-[58px] flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1d6f82] text-white'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <BatchLifecycleModal
        batchCode={inspectBatchCode}
        role="STUDENT_TECHNICIAN"
        open={Boolean(inspectBatchCode)}
        onOpenChange={(o) => !o && setInspectBatchCode(null)}
        onOpenQr={(code) => setQrBatchCode(code)}
      />
      <QrLabelModal
        batchCode={qrBatchCode}
        open={Boolean(qrBatchCode)}
        onOpenChange={(o) => !o && setQrBatchCode(null)}
      />
      <QrScannerModal
        open={scannerOpen}
        onOpenChange={setScannerOpen}
        onScannedBatchCode={(code) => setInspectBatchCode(code)}
      />
      <UserManualModal
        role="STUDENT_TECHNICIAN"
        open={manualOpen}
        onOpenChange={setManualOpen}
      />
      <SusEvaluationModal open={susOpen} onOpenChange={setSusOpen} />
    </div>
  );
}
