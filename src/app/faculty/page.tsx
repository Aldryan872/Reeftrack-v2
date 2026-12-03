'use client';

import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertCircle,
  CalendarDays,
  ClipboardList,
  Database,
  Flame,
  FlaskConical,
  History,
  LayoutDashboard,
  Map as MapIcon,
  Settings,
} from 'lucide-react';
import { WorkspaceShell, type NavItem } from '@/components/features/WorkspaceShell';
import { apiFetchJson } from '@/lib/api-client';
import { DeploymentGisMap } from '@/components/features/DeploymentGisMap';
import { AnalyticsCharts, type AnalyticsChartsProps } from '@/components/features/AnalyticsCharts';
import { BatchLifecycleModal } from '@/components/features/BatchLifecycleModal';
import { QrLabelModal } from '@/components/features/QrLabelModal';
import { HistoricalImportModal } from '@/components/features/HistoricalImportModal';
import { FacilityLedgersPanel } from '@/components/features/acrpf/FacilityLedgersPanel';
import { KilnsAndDispatchesPanel } from '@/components/features/acrpf/KilnsAndDispatchesPanel';
import { StaffRosterPanel } from '@/components/features/acrpf/StaffRosterPanel';
import { AcrpfOpsCharts, type AcrpfAnalyticsPayload } from '@/components/features/acrpf/AcrpfOpsCharts';
import { FacultyBatchesTab, type FacultyBatchItem } from '@/components/features/faculty/FacultyBatchesTab';
import type { PdfDeploymentRow } from '@/lib/pdf-export';
import { FacultyDatabaseTab } from '@/components/features/faculty/FacultyDatabaseTab';
import {
  FacultyActivityLogsTab,
  FacultyLoginHistoryTab,
} from '@/components/features/faculty/FacultyActivityAndLoginTabs';
import { FacultySettingsTab } from '@/components/features/faculty/FacultySettingsTab';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export default function FacultyWorkspacePage() {
  const [activeTab, setActiveTab] = useState('overview');
  const [analyticsView, setAnalyticsView] = useState<'acrpf' | 'reef'>('acrpf');
  const [batchSubTab, setBatchSubTab] = useState('batches');
  const [searchQ, setSearchQ] = useState('');

  // Shared Modals
  const [inspectBatchCode, setInspectBatchCode] = useState<string | null>(null);
  const [qrBatchCode, setQrBatchCode] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const meQuery = useQuery({
    queryKey: ['auth-me'],
    queryFn: () =>
      apiFetchJson<{ user?: { id?: string; fullName?: string; email?: string } | null }>('/api/auth/me', {
        redirectOn401: false,
      }),
  });
  const analyticsQuery = useQuery({
    queryKey: ['analytics'],
    queryFn: () =>
      apiFetchJson<{ kpis?: Record<string, number>; charts?: AnalyticsChartsProps }>(
        '/api/analytics/overview'
      ),
  });
  const batchesQuery = useQuery({
    queryKey: ['batches', searchQ],
    enabled: activeTab === 'overview' || activeTab === 'batches',
    queryFn: () =>
      apiFetchJson<{ batches?: FacultyBatchItem[] }>(
        `/api/batches${searchQ ? `?q=${encodeURIComponent(searchQ)}` : ''}`
      ),
  });
  const deploymentsQuery = useQuery({
    queryKey: ['deployments'],
    enabled: activeTab === 'batches' || activeTab === 'map',
    queryFn: () => apiFetchJson<{ deployments?: PdfDeploymentRow[] }>('/api/deployments'),
  });
  const acrpfAnalyticsQuery = useQuery({
    queryKey: ['acrpf-analytics'],
    enabled: activeTab === 'overview' && analyticsView === 'acrpf',
    queryFn: () => apiFetchJson<AcrpfAnalyticsPayload>('/api/acrpf/analytics'),
  });

  const user = meQuery.data?.user;
  const kpis = analyticsQuery.data?.kpis;
  const batches = useMemo(() => batchesQuery.data?.batches ?? [], [batchesQuery.data]);

  const navItems: NavItem[] = [
    { key: 'overview', label: 'Research Overview', icon: LayoutDashboard },
    { key: 'ledgers', label: 'Facility Ledgers', icon: ClipboardList },
    { key: 'kilns', label: 'Kilns & Dispatches', icon: Flame },
    { key: 'roster', label: 'Staff Roster', icon: CalendarDays },
    {
      key: 'batches',
      label: 'Batch Management',
      icon: FlaskConical,
      badge: kpis?.pendingDrafts || 0,
    },
    { key: 'map', label: 'Deployment Map', icon: MapIcon },
    {
      key: 'database',
      label: 'Research Database',
      icon: Database,
      badge: kpis?.pendingMonitoring || 0,
    },
    { key: 'activity-logs', label: 'Activity Logs', icon: Activity },
    { key: 'login-history', label: 'Login History', icon: History },
    {
      key: 'settings',
      label: 'Research Settings',
      icon: Settings,
      badge: kpis?.pendingUsers || 0,
    },
  ];

  return (
    <WorkspaceShell
      roleTitle="Faculty / Researcher"
      userName={user?.fullName || 'Loading account...'}
      userEmail={user?.email || ''}
      accent="teal"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onQrFound={(code) => setInspectBatchCode(code)}
    >
      {/* RESEARCH OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="rounded-xl bg-gradient-to-r from-[#132b3a] via-[#195367] to-[#1d6f82] p-6 text-white shadow-sm">
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#9bd6e4]">
              DOrSU Artificial Clay Reefs Production Facility
            </div>
            <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight">
              Research Overview Workspace
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#d1eaf0] max-w-3xl">
              Monitor real ACRPF Taguibo–Calapagan terracotta production, Reyes &amp; China kiln yields, QR batch traceability, and Pujada Bay reef recovery from one unified command deck.
            </p>
          </div>

          {/* Pending Review Notification Strip */}
          {kpis &&
            (kpis.pendingDrafts > 0 || kpis.pendingUsers > 0 || kpis.pendingMonitoring > 0) && (
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-300 bg-amber-50/90 dark:border-amber-800 dark:bg-amber-950/40 px-4 py-3 text-xs text-amber-950 dark:text-amber-200">
                <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
                <span className="font-semibold">Action Required:</span>
                {kpis.pendingDrafts > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('batches')}
                    className="underline font-medium cursor-pointer"
                  >
                    {kpis.pendingDrafts} technician draft batch awaiting approval
                  </button>
                )}
                {kpis.pendingMonitoring > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('database')}
                    className="underline font-medium cursor-pointer"
                  >
                    {kpis.pendingMonitoring} monitoring log awaiting validation
                  </button>
                )}
                {kpis.pendingUsers > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('settings')}
                    className="underline font-medium cursor-pointer"
                  >
                    {kpis.pendingUsers} user registration pending review
                  </button>
                )}
              </div>
            )}

          {/* KPI Strip */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              {
                label: 'Production Batches',
                value: kpis?.totalBatches ?? '—',
                sub: `${kpis?.totalUnitsDeployed ?? 0} / ${kpis?.totalUnitsProduced ?? 0} reef units deployed`,
              },
              {
                label: 'Average Mix Score',
                value: kpis ? `${kpis.avgMixScore}/100` : '—',
                sub: 'Dual-profile rule engine mean',
              },
              {
                label: 'QC Pass Rate',
                value: kpis ? `${kpis.qcPassRate}%` : '—',
                sub: `${kpis?.passedQc ?? 0} passed · ${kpis?.failedQc ?? 0} revised`,
              },
              {
                label: 'Pujada Bay Health',
                value: kpis ? `${kpis.stableReefHealthPct}%` : '—',
                sub: `${kpis?.deploymentSites ?? 0} active GPS sites`,
              },
            ].map((kpi) => (
              <Card key={kpi.label}>
                <CardContent className="p-5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {kpi.label}
                  </div>
                  <div className="mt-2 font-mono text-2xl sm:text-3xl font-extrabold tabular-nums text-[#132b3a] dark:text-white">
                    {kpi.value}
                  </div>
                  <div className="mt-1 text-[11px] text-muted-foreground">{kpi.sub}</div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Dual Analytics Section Switcher */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-extrabold text-foreground">
                  Facility &amp; Research Analytics
                </h2>
                <p className="text-xs text-muted-foreground">
                  Switch between real DOrSU ACRPF production/kiln operations and Pujada Bay ecological &amp; mixture quality trends.
                </p>
              </div>
              <div className="inline-flex rounded-lg border border-border bg-muted/60 p-1">
                <button
                  type="button"
                  onClick={() => setAnalyticsView('acrpf')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    analyticsView === 'acrpf'
                      ? 'bg-[#1d6f82] text-white shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  ACRPF Production &amp; Kiln Ops
                </button>
                <button
                  type="button"
                  onClick={() => setAnalyticsView('reef')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    analyticsView === 'reef'
                      ? 'bg-[#1d6f82] text-white shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Reef &amp; Quality Analytics
                </button>
              </div>
            </div>

            {analyticsView === 'acrpf' ? (
              <AcrpfOpsCharts data={acrpfAnalyticsQuery.data} />
            ) : (
              analyticsQuery.data?.charts && (
                <AnalyticsCharts
                  mixPerformance={analyticsQuery.data.charts.mixPerformance}
                  ecologicalTrend={analyticsQuery.data.charts.ecologicalTrend}
                  ingredientPerformance={analyticsQuery.data.charts.ingredientPerformance}
                  productionTimeline={analyticsQuery.data.charts.productionTimeline}
                />
              )
            )}
          </div>

          {/* Quick Jump Grid */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              {
                title: 'Daily Brick & Clay RTP Ledgers',
                desc: 'Log printed output, track 8 kg/brick RTP mass-balance, reconcile physical audits, or import ACRPF .xlsx workbooks.',
                action: () => setActiveTab('ledgers'),
                cta: 'Open Facility Ledgers',
              },
              {
                title: 'Reyes & China Kiln Firing Lots',
                desc: 'Log 1,040 °C / 13 hr kiln runs with automatic QR lot creation, Sika readiness, and Pujada/Exhibit dispatches.',
                action: () => setActiveTab('kilns'),
                cta: 'Open Kilns & Dispatches',
              },
              {
                title: 'Weekly Staff Rotation Roster',
                desc: 'Manage Mon–Fri shifts for Niño, Ross, Edward, Carlo, and Aljon across 5-day (16) or 4-day+WFH (20) modes.',
                action: () => setActiveTab('roster'),
                cta: 'Open Staff Roster',
              },
            ].map((tile) => (
              <Card key={tile.title} className="flex flex-col justify-between">
                <CardHeader>
                  <CardTitle className="text-sm">{tile.title}</CardTitle>
                  <CardDescription>{tile.desc}</CardDescription>
                </CardHeader>
                <CardContent>
                  <Button size="sm" variant="soft" onClick={tile.action}>
                    {tile.cta}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'ledgers' && <FacilityLedgersPanel />}

      {activeTab === 'kilns' && (
        <KilnsAndDispatchesPanel
          onInspectBatch={(code) => setInspectBatchCode(code)}
          onOpenQr={(code) => setQrBatchCode(code)}
        />
      )}

      {activeTab === 'roster' && <StaffRosterPanel />}

      {activeTab === 'batches' && (
        <FacultyBatchesTab
          subTab={batchSubTab}
          onSubTabChange={setBatchSubTab}
          batches={batches}
          deployments={deploymentsQuery.data?.deployments ?? []}
          searchQ={searchQ}
          onSearchChange={setSearchQ}
          preparedBy={user?.fullName || 'Faculty Researcher'}
          onOpenImport={() => setImportOpen(true)}
          onInspectBatch={(code) => setInspectBatchCode(code)}
          onOpenQr={(code) => setQrBatchCode(code)}
        />
      )}

      {activeTab === 'map' && (
        <div className="space-y-4">
          <div className="rounded-xl bg-gradient-to-r from-[#132b3a] to-[#1d6f82] p-5 text-white">
            <h1 className="font-display text-xl font-extrabold">
              Pujada Bay &amp; Davao Oriental Deployment Map
            </h1>
            <p className="mt-0.5 text-xs text-[#cde7ee]">
              Interactive Leaflet GIS with Esri Satellite, Terrain, MPA boundary overlays, GPS coordinate recording, and linked batch dossiers.
            </p>
          </div>
<DeploymentGisMap
              canRecordDeployment={true}
              accentTone="teal"
              onOpenBatch={(code) => setInspectBatchCode(code)}
            />
        </div>
      )}

      {activeTab === 'database' && (
        <FacultyDatabaseTab onInspectBatch={(code) => setInspectBatchCode(code)} />
      )}

      {activeTab === 'activity-logs' && <FacultyActivityLogsTab />}

      {activeTab === 'login-history' && <FacultyLoginHistoryTab />}

      {activeTab === 'settings' && <FacultySettingsTab currentUserId={user?.id} />}

      {/* Shared Modals */}
      <BatchLifecycleModal
        batchCode={inspectBatchCode}
        role="FACULTY_RESEARCHER"
        open={Boolean(inspectBatchCode)}
        onOpenChange={(o) => !o && setInspectBatchCode(null)}
        onOpenQr={(code) => setQrBatchCode(code)}
      />
      <QrLabelModal
        batchCode={qrBatchCode}
        open={Boolean(qrBatchCode)}
        onOpenChange={(o) => !o && setQrBatchCode(null)}
      />
      <HistoricalImportModal open={importOpen} onOpenChange={setImportOpen} />
    </WorkspaceShell>
  );
}
