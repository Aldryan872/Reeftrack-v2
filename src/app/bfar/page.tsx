'use client';

import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  ClipboardList,
  Download,
  FileSpreadsheet,
  FileText,
  Flame,
  History,
  LayoutDashboard,
  Lock,
  Map as MapIcon,
  QrCode,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import type { BatchStatus } from '@prisma/client';
import { WorkspaceShell, type NavItem } from '@/components/features/WorkspaceShell';
import { apiFetchJson } from '@/lib/api-client';
import { DeploymentGisMap } from '@/components/features/DeploymentGisMap';
import { BatchLifecycleModal } from '@/components/features/BatchLifecycleModal';
import { QrLabelModal } from '@/components/features/QrLabelModal';
import { ChangePasswordCard } from '@/components/features/ChangePasswordCard';
import { FacilityLedgersPanel } from '@/components/features/acrpf/FacilityLedgersPanel';
import { KilnsAndDispatchesPanel } from '@/components/features/acrpf/KilnsAndDispatchesPanel';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/input';
import { Switch } from '@/components/ui/primitives';
import { useThemeMode } from '@/components/providers/AppProviders';
import { exportReefTrackPdf, type PdfBatchRow, type PdfDeploymentRow } from '@/lib/pdf-export';
import { BATCH_STATUS_META, formatDateTime, formatShortDate } from '@/lib/utils';

export default function BfarOfficialWorkspacePage() {
  const { darkMode, setDarkMode } = useThemeMode();
  const [activeTab, setActiveTab] = useState('overview');
  const [opsSubView, setOpsSubView] = useState<'kilns' | 'ledgers'>('kilns');
  const [inspectBatchCode, setInspectBatchCode] = useState<string | null>(null);
  const [qrBatchCode, setQrBatchCode] = useState<string | null>(null);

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
    queryKey: ['batches'],
    queryFn: () =>
      apiFetchJson<{
        batches?: (PdfBatchRow & {
          id: string;
          status: BatchStatus;
          _count: { regulatoryAudits: number };
        })[];
      }>('/api/batches'),
  });
  const deploymentsQuery = useQuery({
    queryKey: ['deployments'],
    enabled: activeTab === 'overview' || activeTab === 'audit-records' || activeTab === 'deployments',
    queryFn: () => apiFetchJson<{ deployments?: PdfDeploymentRow[] }>('/api/deployments'),
  });
  const monitoringQuery = useQuery({
    queryKey: ['monitoring'],
    enabled: activeTab === 'audit-records',
    queryFn: () =>
      apiFetchJson<{
        monitoringLogs?: {
          id: string;
          monitoringDate: string;
          coralRecruitCount: number;
          avgCoralGrowthCm: number;
          biocolonizationPercent: number;
          reefHealthStatus: string;
          deployment: { siteName: string; batch: { batchCode: string } };
        }[];
      }>('/api/monitoring'),
  });
  const auditsQuery = useQuery({
    queryKey: ['audits'],
    enabled: activeTab === 'compliance-trail' || activeTab === 'verified-records',
    queryFn: () =>
      apiFetchJson<{
        audits?: {
          id: string;
          attestationStatus: string;
          remarks: string;
          createdAt: string;
          auditor: { fullName: string; organization: string };
          batch?: { batchCode: string; title: string };
          deployment?: { siteName: string };
        }[];
      }>('/api/audits'),
  });
  const loginHistoryQuery = useQuery({
    queryKey: ['login-history'],
    enabled: activeTab === 'login-history',
    queryFn: () =>
      apiFetchJson<{
        records?: {
          id: string;
          emailAttempted: string;
          createdAt: string;
          deviceLabel: string;
          ipAddress: string | null;
          status: string;
          user?: { fullName: string };
        }[];
      }>('/api/login-history'),
  });

  const user = meQuery.data?.user;
  const kpis = analyticsQuery.data?.kpis;
  const batches = useMemo(() => batchesQuery.data?.batches ?? [], [batchesQuery.data]);
  const audits = auditsQuery.data?.audits ?? [];
  const monitoringLogs = monitoringQuery.data?.monitoringLogs ?? [];

  const navItems: NavItem[] = [
    { key: 'overview', label: 'Official Overview', icon: LayoutDashboard },
    { key: 'facility-ops', label: 'Production & Dispatches', icon: Flame },
    { key: 'audit-records', label: 'Audit Records', icon: ClipboardList },
    { key: 'deployments', label: 'Deployment Locations', icon: MapIcon },
    { key: 'verified-records', label: 'Verified Records', icon: ShieldCheck },
    { key: 'compliance-trail', label: 'Compliance Trail', icon: CheckCircle2 },
    { key: 'login-history', label: 'Login History', icon: History },
    { key: 'settings', label: 'Access Settings', icon: Settings },
  ];

  const handleExportPdf = () => {
    exportReefTrackPdf({
      reportTitle: 'BFAR / LGU Regulatory Inspection & Compliance Report',
      preparedBy: user?.fullName || 'BFAR / LGU Official',
      roleLabel: 'BFAR / LGU Official (Read-Only Auditor)',
      batches,
      deployments: deploymentsQuery.data?.deployments ?? [],
    });
    toast.success('Compliance PDF Report exported!');
  };

  return (
    <WorkspaceShell
      roleTitle="BFAR / LGU Officials"
      userName={user?.fullName || 'Loading account...'}
      userEmail={user?.email || ''}
      accent="coral"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onQrFound={(code) => setInspectBatchCode(code)}
    >
      {/* OFFICIAL OVERVIEW (Fig. 20) */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="rounded-xl bg-gradient-to-r from-[#c44328] via-[#d94e36] to-[#df583b] p-6 text-white shadow-sm">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-[10px] font-semibold uppercase tracking-[0.16em]">
              <Lock className="h-3 w-3" /> Read-Only Production Scope · Independent Audit Trail
            </div>
            <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight">
              BFAR / LGU Official Workspace
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#fdece8] max-w-2xl">
              Inspect validated DOrSU ACRPF production batches, verify Pujada Bay GPS deployments, review ecological health records, and stamp immutable compliance audits.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              {
                label: 'Validated Batches',
                value: kpis?.totalBatches ?? '—',
                sub: 'Cleared for regulatory audit',
              },
              {
                label: 'Deployment Sites',
                value: kpis?.deploymentSites ?? '—',
                sub: `${kpis?.totalUnitsDeployed ?? 0} units on seabed`,
              },
              {
                label: 'Verified Audits',
                value: kpis?.verifiedAuditsCount ?? '—',
                sub: `${kpis?.flaggedAuditsCount ?? 0} flagged for review`,
              },
              {
                label: 'Stable Reef Health',
                value: kpis ? `${kpis.stableReefHealthPct}%` : '—',
                sub: 'Good / Excellent transects',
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

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[
              {
                title: 'Inspect Audit Records',
                desc: 'Browse validated DOrSU clay reef batches and verified post-deployment monitoring logs.',
                cta: 'Open Audit Records',
                onClick: () => setActiveTab('audit-records'),
              },
              {
                title: 'Check Pujada Bay Deployment Locations',
                desc: 'Verify GPS latitude/longitude coordinates against MPA coastal boundaries.',
                cta: 'Open GIS Map',
                onClick: () => setActiveTab('deployments'),
              },
              {
                title: 'Attest & Verify Compliance',
                desc: 'Log immutable COMPLIANT_VERIFIED or FLAGGED_FOR_REVIEW stamps without altering production records.',
                cta: 'Open Verified Records',
                onClick: () => setActiveTab('verified-records'),
              },
              {
                title: 'Export Regulatory Reports',
                desc: 'Download branded compliance PDF summaries or multi-sheet Excel (.xlsx) audit packages.',
                cta: 'Download Compliance PDF',
                onClick: handleExportPdf,
              },
            ].map((c) => (
              <Card key={c.title} className="flex flex-col justify-between">
                <CardHeader>
                  <CardTitle className="text-sm">{c.title}</CardTitle>
                  <CardDescription>{c.desc}</CardDescription>
                </CardHeader>
                <CardContent>
                  <Button size="sm" variant="coral" onClick={c.onClick}>
                    {c.cta}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* READ-ONLY ACRPF PRODUCTION, KILNS & DISPATCHES AUDIT VIEW */}
      {activeTab === 'facility-ops' && (
        <div className="space-y-5">
          <div className="rounded-xl bg-gradient-to-r from-[#c44328] to-[#df583b] p-5 text-white flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                <Lock className="h-3 w-3" /> Read-Only Regulatory Oversight
              </div>
              <h1 className="mt-1 font-display text-xl font-extrabold">
                ACRPF Kiln Yield, Stock &amp; Dispatch Verification
              </h1>
              <p className="text-xs text-[#fdece8]">
                Verify Reyes &amp; China kiln yields, Pujada Bay deployment totals vs. exhibit/shipment dispatches, and daily brick/clay audit trails without altering production data.
              </p>
            </div>
            <div className="inline-flex rounded-lg bg-white/15 p-1">
              <button
                type="button"
                onClick={() => setOpsSubView('kilns')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  opsSubView === 'kilns' ? 'bg-white text-[#c44328]' : 'text-white/90 hover:text-white'
                }`}
              >
                Kilns &amp; Dispatches
              </button>
              <button
                type="button"
                onClick={() => setOpsSubView('ledgers')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  opsSubView === 'ledgers' ? 'bg-white text-[#c44328]' : 'text-white/90 hover:text-white'
                }`}
              >
                Brick &amp; Clay Ledgers
              </button>
            </div>
          </div>

          {opsSubView === 'kilns' ? (
            <KilnsAndDispatchesPanel
              readOnly
              onInspectBatch={(code) => setInspectBatchCode(code)}
              onOpenQr={(code) => setQrBatchCode(code)}
            />
          ) : (
            <FacilityLedgersPanel readOnly />
          )}
        </div>
      )}

      {/* AUDIT RECORDS (Fig. 21) */}
      {activeTab === 'audit-records' && (
        <div className="space-y-5">
          <div className="rounded-xl bg-gradient-to-r from-[#c44328] to-[#df583b] p-5 text-white flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-xl font-extrabold">
                Validated Production &amp; Monitoring Audit Records
              </h1>
              <p className="text-xs text-[#fdece8]">
                Strict read-only view of Faculty-validated DOrSU ACRPF records.
              </p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={handleExportPdf}>
                <FileText className="h-3.5 w-3.5" /> PDF
              </Button>
              <Button size="sm" variant="secondary" asChild>
                <a href="/api/reports/export/xlsx">
                  <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
                </a>
              </Button>
            </div>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Validated Production Batches</CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-muted/40 text-[11px] uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Batch</th>
                    <th className="px-4 py-3">Formulation</th>
                    <th className="px-4 py-3 text-right">Score</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {batches.map(
                    (b: {
                      id: string;
                      batchCode: string;
                      title: string;
                      mixSummaryText: string;
                      latestMixScore: number;
                      status: BatchStatus;
                    }) => (
                      <tr key={b.id}>
                        <td className="px-4 py-3">
                          <div className="font-mono font-bold text-[#c44328]">{b.batchCode}</div>
                          <div className="text-[11px] text-muted-foreground">{b.title}</div>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px]">{b.mixSummaryText}</td>
                        <td className="px-4 py-3 text-right font-mono font-bold">
                          {b.latestMixScore}/100
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={BATCH_STATUS_META[b.status]?.tone ?? 'teal'}>
                            {BATCH_STATUS_META[b.status]?.label}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex gap-1.5">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setInspectBatchCode(b.batchCode)}
                            >
                              View Dossier
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setQrBatchCode(b.batchCode)}
                            >
                              <QrCode className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Validated Post-Deployment Monitoring Logs</CardTitle>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-muted/40 text-[11px] uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Batch / Site</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Ecological Metrics</th>
                    <th className="px-4 py-3">Health</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {monitoringLogs.map(
                    (m: {
                      id: string;
                      monitoringDate: string;
                      coralRecruitCount: number;
                      avgCoralGrowthCm: number;
                      biocolonizationPercent: number;
                      reefHealthStatus: string;
                      deployment: { siteName: string; batch: { batchCode: string } };
                    }) => (
                      <tr key={m.id}>
                        <td className="px-4 py-3">
                          <span className="font-mono font-bold text-[#c44328]">
                            {m.deployment.batch.batchCode}
                          </span>
                          <div className="text-[11px] text-muted-foreground">
                            {m.deployment.siteName}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono">{formatShortDate(m.monitoringDate)}</td>
                        <td className="px-4 py-3 font-mono">
                          {m.coralRecruitCount} recruits · {m.avgCoralGrowthCm} cm ·{' '}
                          {m.biocolonizationPercent}% bio
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="emerald">{m.reefHealthStatus}</Badge>
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      )}

      {/* DEPLOYMENT LOCATIONS (Fig. 22 — Read-Only Coral Map) */}
      {activeTab === 'deployments' && (
        <div className="space-y-4">
          <div className="rounded-xl bg-gradient-to-r from-[#c44328] to-[#df583b] p-5 text-white">
            <h1 className="font-display text-xl font-extrabold">
              Deployment Locations Workspace (Read-Only GIS)
            </h1>
            <p className="text-xs text-[#fdece8]">
              Inspect deployed reef cluster coordinates and Pujada Bay MPA boundaries for regulatory verification.
            </p>
          </div>
          <DeploymentGisMap
            canRecordDeployment={false}
            accentTone="coral"
            onOpenBatch={(code) => setInspectBatchCode(code)}
          />
        </div>
      )}

      {/* VERIFIED RECORDS — Immutable Compliance Attestation (Fig. 23) */}
      {activeTab === 'verified-records' && (
        <div className="space-y-5">
          <div className="rounded-xl bg-gradient-to-r from-[#c44328] to-[#df583b] p-5 text-white">
            <h1 className="font-display text-xl font-extrabold">
              Verified Records &amp; Compliance Attestation
            </h1>
            <p className="text-xs text-[#fdece8]">
              Stamp independent BFAR/LGU compliance verification onto validated batches without modifying DOrSU production records.
            </p>
          </div>

          <div className="space-y-3">
            {batches.map(
              (b: {
                id: string;
                batchCode: string;
                title: string;
                latestMixScore: number;
                deployedUnits: number;
                totalUnits: number;
                _count: { regulatoryAudits: number };
              }) => (
                <Card key={b.id}>
                  <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-[#c44328]">{b.batchCode}</span>
                        <Badge variant={b._count.regulatoryAudits > 0 ? 'emerald' : 'amber'}>
                          {b._count.regulatoryAudits > 0
                            ? `${b._count.regulatoryAudits} Audit Stamp(s)`
                            : 'Awaiting BFAR Attestation'}
                        </Badge>
                      </div>
                      <div className="mt-0.5 text-sm font-semibold">{b.title}</div>
                      <div className="font-mono text-[11px] text-muted-foreground">
                        Mix Score {b.latestMixScore}/100 · {b.deployedUnits}/{b.totalUnits} units deployed
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="coral"
                      onClick={() => setInspectBatchCode(b.batchCode)}
                    >
                      <ShieldCheck className="h-4 w-4" /> Review &amp; Verify
                    </Button>
                  </CardContent>
                </Card>
              )
            )}
          </div>
        </div>
      )}

      {/* COMPLIANCE TRAIL (Fig. 24) */}
      {activeTab === 'compliance-trail' && (
        <div className="space-y-5">
          <div className="rounded-xl bg-gradient-to-r from-[#c44328] to-[#df583b] p-5 text-white flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-xl font-extrabold">
                Immutable Compliance Trail
              </h1>
              <p className="text-xs text-[#fdece8]">
                Permanent log of all BFAR / LGU regulatory compliance attestations and flags.
              </p>
            </div>
            <Button size="sm" variant="secondary" onClick={handleExportPdf}>
              <Download className="h-3.5 w-3.5" /> Export Compliance Report
            </Button>
          </div>

          <div className="space-y-3">
            {audits.map(
              (a: {
                id: string;
                attestationStatus: string;
                remarks: string;
                createdAt: string;
                auditor: { fullName: string; organization: string };
                batch?: { batchCode: string; title: string };
                deployment?: { siteName: string };
              }) => (
                <Card key={a.id}>
                  <CardContent className="p-4 text-xs space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            a.attestationStatus === 'COMPLIANT_VERIFIED'
                              ? 'emerald'
                              : 'coral'
                          }
                        >
                          {a.attestationStatus}
                        </Badge>
                        <span className="font-mono font-bold text-foreground">
                          {a.batch?.batchCode || 'Site Audit'}
                        </span>
                        {a.deployment && (
                          <span className="text-muted-foreground">
                            · {a.deployment.siteName}
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {formatDateTime(a.createdAt)}
                      </span>
                    </div>
                    <p className="text-foreground leading-relaxed">{a.remarks}</p>
                    <div className="text-[11px] text-muted-foreground">
                      Attested by {a.auditor.fullName} — {a.auditor.organization}
                    </div>
                  </CardContent>
                </Card>
              )
            )}
          </div>
        </div>
      )}

      {/* LOGIN HISTORY */}
      {activeTab === 'login-history' && (
        <div className="space-y-4">
          <div className="rounded-xl bg-gradient-to-r from-[#c44328] to-[#df583b] p-5 text-white">
            <h1 className="font-display text-xl font-extrabold">
              BFAR / LGU Official Login History
            </h1>
            <p className="text-xs text-[#fdece8]">
              Session audit records for authorized regulatory official accounts.
            </p>
          </div>

          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-muted/40 text-[11px] uppercase text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Official</th>
                    <th className="px-4 py-3">Time</th>
                    <th className="px-4 py-3">Device</th>
                    <th className="px-4 py-3">IP</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(loginHistoryQuery.data?.records ?? []).map(
                    (r: {
                      id: string;
                      emailAttempted: string;
                      createdAt: string;
                      deviceLabel: string;
                      ipAddress: string | null;
                      status: string;
                      user?: { fullName: string };
                    }) => (
                      <tr key={r.id}>
                        <td className="px-4 py-3">
                          <div className="font-semibold">{r.user?.fullName || 'Official'}</div>
                          <div className="font-mono text-[11px] text-muted-foreground">
                            {r.emailAttempted}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px]">
                          {formatDateTime(r.createdAt)}
                        </td>
                        <td className="px-4 py-3">{r.deviceLabel}</td>
                        <td className="px-4 py-3 font-mono text-[11px]">{r.ipAddress || '—'}</td>
                        <td className="px-4 py-3">
                          <Badge variant={r.status === 'SUCCESS' ? 'emerald' : 'coral'}>
                            {r.status}
                          </Badge>
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ACCESS SETTINGS (Fig. 25 — Personal Preferences Only!) */}
      {activeTab === 'settings' && (
        <div className="space-y-5">
          <div className="rounded-xl bg-gradient-to-r from-[#c44328] to-[#df583b] p-5 text-white">
            <h1 className="font-display text-xl font-extrabold">
              BFAR / LGU Access Settings
            </h1>
            <p className="text-xs text-[#fdece8]">
              Personal workspace display settings and RBAC scope verification.
            </p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Personal Display Preferences</CardTitle>
              <CardDescription>
                Applies only to your official session. Facility rule thresholds and production records remain protected under Faculty/Researcher administration.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between rounded-lg border border-border p-4">
                <div>
                  <Label className="normal-case text-foreground text-xs font-bold">
                    Deep Ocean Dark Mode
                  </Label>
                  <p className="text-[11px] text-muted-foreground">
                    Reduce glare during late-evening compliance reviews.
                  </p>
                </div>
                <Switch
                  checked={darkMode}
                  onCheckedChange={(checked) => {
                    setDarkMode(checked);
                    fetch('/api/auth/preferences', {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ darkMode: checked }),
                    });
                  }}
                />
              </div>

              <div className="rounded-lg border border-orange-200 bg-[#fdece8]/50 dark:border-orange-900 dark:bg-orange-950/20 p-4 text-xs">
                <div className="font-bold text-[#b93b21] dark:text-orange-300 flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5" /> Active RBAC Policy Summary
                </div>
                <ul className="mt-2 list-disc pl-5 space-y-1 text-muted-foreground">
                  <li>Read-only access to Faculty-validated batches, GPS deployments, and monitoring logs.</li>
                  <li>Production mixture creation, curing edits, and rule threshold changes are blocked at the API layer (HTTP 403).</li>
                  <li>Authorized to scan batch QR codes, download compliance reports, and write immutable regulatory attestations.</li>
                </ul>
              </div>
            </CardContent>
          </Card>

          <ChangePasswordCard />
        </div>
      )}

      {/* Modals */}
      <BatchLifecycleModal
        batchCode={inspectBatchCode}
        role="BFAR_LGU_OFFICIAL"
        open={Boolean(inspectBatchCode)}
        onOpenChange={(o) => !o && setInspectBatchCode(null)}
        onOpenQr={(code) => setQrBatchCode(code)}
      />
      <QrLabelModal
        batchCode={qrBatchCode}
        open={Boolean(qrBatchCode)}
        onOpenChange={(o) => !o && setQrBatchCode(null)}
      />
    </WorkspaceShell>
  );
}
