'use client';

import React, { use, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  CheckCircle2,
  MapPin,
  QrCode,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ReefTrackLogo } from '@/components/icons/AnimatedIcons';
import { BATCH_STATUS_META, formatShortDate, getRoleHomePath } from '@/lib/utils';
import type { BatchStatus, UserRole } from '@prisma/client';

export default function QrScanDossierPage({
  params,
}: {
  params: Promise<{ batchCode: string }>;
}) {
  const { batchCode } = use(params);
  const decodedBatchCode = (() => {
    try {
      return decodeURIComponent(batchCode);
    } catch {
      return batchCode;
    }
  })();

  const meQuery = useQuery({
    queryKey: ['auth-me'],
    queryFn: async () => {
      const res = await fetch('/api/auth/me');
      return res.json();
    },
  });

  const batchQuery = useQuery({
    queryKey: ['batch-dossier', batchCode],
    enabled: Boolean(meQuery.data?.user),
    queryFn: async () => {
      const res = await fetch(`/api/batches/${encodeURIComponent(batchCode)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to load batch');
      return data.batch;
    },
  });

  const user = meQuery.data?.user as { role: UserRole; fullName: string } | null;
  const loggedScanRef = useRef(false);

  useEffect(() => {
    if (user && batchQuery.data?.batchCode && !loggedScanRef.current) {
      loggedScanRef.current = true;
      fetch(`/api/batches/${encodeURIComponent(batchQuery.data.batchCode)}/scan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ source: 'DIRECT_URL' }),
      }).catch(() => {});
    }
  }, [user, batchQuery.data?.batchCode]);

  return (
    <div className="min-h-screen bg-[#eef5f7] dark:bg-[#08151f]">
      <div
        className="h-1.5 w-full bg-gradient-to-r from-[#132b3a] via-[#1d6f82] to-[#5f95a3]"
        aria-hidden="true"
      />
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="rounded-2xl bg-white dark:bg-[#0b1b26] shadow-lg border border-border overflow-hidden">
        <div className="flex h-16 items-center justify-between border-b border-border px-5 sm:px-8">
          <Link href="/">
            <ReefTrackLogo />
          </Link>
          <div className="flex items-center gap-2">
            {user ? (
              <Button variant="outline" size="sm" asChild>
                <Link href={getRoleHomePath(user.role)}>
                  <ArrowLeft className="h-4 w-4" /> My Workspace
                </Link>
              </Button>
            ) : (
              <Button variant="default" size="sm" asChild>
                <Link href={`/login?next=/scan/${encodeURIComponent(batchCode)}`}>
                  Sign In to Inspect
                </Link>
              </Button>
            )}
          </div>
        </div>

        <div className="p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#1d6f82]">
                <QrCode className="h-4 w-4 text-[#df583b]" />
                QR Traceability Dossier
              </div>
              <h1 className="mt-1 font-mono text-2xl font-extrabold text-foreground">
                {decodedBatchCode}
              </h1>
            </div>
            {batchQuery.data && (
              <Badge
                variant={
                  BATCH_STATUS_META[batchQuery.data.status as BatchStatus]?.tone ?? 'teal'
                }
              >
                {BATCH_STATUS_META[batchQuery.data.status as BatchStatus]?.label ??
                  batchQuery.data.status}
              </Badge>
            )}
          </div>

          {!meQuery.isLoading && !user && (
            <div className="mt-8 rounded-xl border border-border bg-muted/40 p-8 text-center">
              <QrCode className="mx-auto h-10 w-10 text-[#1d6f82]" />
              <h2 className="mt-3 font-display text-lg font-bold">
                Authorized ReefTrack Login Required
              </h2>
              <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
                This QR code links to production batch <strong>{decodedBatchCode}</strong> at DOrSU&apos;s
                Artificial Clay Reefs Production Facility. Sign in with your Faculty, Technician, or
                BFAR/LGU credentials to inspect its full lifecycle record.
              </p>
              <Button className="mt-5" asChild>
                <Link href={`/login?next=/scan/${encodeURIComponent(batchCode)}`}>
                  Sign in to View Batch Dossier
                </Link>
              </Button>
            </div>
          )}

          {batchQuery.isLoading && (
            <div className="py-12 text-center text-sm text-muted-foreground">
              Retrieving QR batch traceability record...
            </div>
          )}

          {batchQuery.error && (
            <div className="mt-6 rounded-xl border border-orange-200 bg-[#fdece8] p-5 text-sm text-[#b93b21]">
              {(batchQuery.error as Error).message}
            </div>
          )}

          {batchQuery.data && (
            <div className="mt-6 space-y-6">
              <div>
                <h2 className="font-display text-xl font-bold">{batchQuery.data.title}</h2>
                <p className="mt-1 font-mono text-xs text-muted-foreground">
                  {batchQuery.data.mixSummaryText}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Card>
                  <CardContent className="p-4">
                    <div className="text-[11px] text-muted-foreground">Mix Score</div>
                    <div className="mt-1 font-mono text-2xl font-extrabold text-[#1d6f82]">
                      {batchQuery.data.latestMixScore}/100
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <div className="text-[11px] text-muted-foreground">Units Deployed</div>
                    <div className="mt-1 font-mono text-2xl font-extrabold">
                      {batchQuery.data.deployedUnits}/{batchQuery.data.totalUnits}
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <div className="text-[11px] text-muted-foreground">Revisions</div>
                    <div className="mt-1 font-mono text-2xl font-extrabold">
                      v{batchQuery.data.activeRevisionNumber}
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardContent className="p-4">
                    <div className="text-[11px] text-muted-foreground">BFAR Audits</div>
                    <div className="mt-1 font-mono text-2xl font-extrabold text-[#df583b]">
                      {batchQuery.data.regulatoryAudits.length}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Mixture Revision History */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <Sparkles className="h-4 w-4 text-[#1d6f82]" />
                    Rule-Based Mixture Revision History
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {batchQuery.data.revisions.map(
                    (rev: {
                      id: string;
                      revisionNumber: number;
                      score: number;
                      suitability: string;
                      reasonForRevision: string | null;
                      createdAt: string;
                    }) => (
                      <div
                        key={rev.id}
                        className="rounded-lg border border-border p-3 text-xs flex flex-wrap items-center justify-between gap-2"
                      >
                        <div>
                          <span className="font-mono font-bold">
                            Revision {rev.revisionNumber}
                          </span>{' '}
                          · {formatShortDate(rev.createdAt)}
                          {rev.reasonForRevision && (
                            <p className="mt-1 text-muted-foreground">
                              {rev.reasonForRevision}
                            </p>
                          )}
                        </div>
                        <Badge
                          variant={
                            rev.suitability === 'OPTIMAL'
                              ? 'emerald'
                              : rev.suitability === 'ACCEPTABLE'
                                ? 'amber'
                                : 'coral'
                          }
                        >
                          {rev.score}/100 · {rev.suitability}
                        </Badge>
                      </div>
                    )
                  )}
                </CardContent>
              </Card>

              {/* Deployments & Monitoring */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <MapPin className="h-4 w-4 text-[#df583b]" />
                    GPS Deployments &amp; Ecological Monitoring
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {batchQuery.data.deployments.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Not yet deployed to a seabed site.
                    </p>
                  ) : (
                    batchQuery.data.deployments.map(
                      (dep: {
                        id: string;
                        siteName: string;
                        latitude: number;
                        longitude: number;
                        unitsDeployed: number;
                        deploymentDate: string;
                        monitoringLogs: {
                          id: string;
                          monitoringDate: string;
                          reefHealthStatus: string;
                          coralRecruitCount: number;
                          avgCoralGrowthCm: number;
                          biocolonizationPercent: number;
                          fieldNotes: string;
                        }[];
                      }) => (
                        <div key={dep.id} className="rounded-lg border border-border p-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="font-semibold text-sm">{dep.siteName}</div>
                            <span className="font-mono text-xs text-muted-foreground">
                              {dep.latitude.toFixed(4)}° N, {dep.longitude.toFixed(4)}° E ·{' '}
                              {dep.unitsDeployed} units
                            </span>
                          </div>
                          <div className="mt-2 space-y-2">
                            {dep.monitoringLogs.map((log) => (
                              <div
                                key={log.id}
                                className="rounded-md bg-muted/50 p-2.5 text-xs"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2 font-medium">
                                  <span>{formatShortDate(log.monitoringDate)}</span>
                                  <span className="font-mono">
                                    {log.coralRecruitCount} recruits · {log.avgCoralGrowthCm} cm ·{' '}
                                    {log.biocolonizationPercent}% bio · {log.reefHealthStatus}
                                  </span>
                                </div>
                                <p className="mt-1 text-muted-foreground">{log.fieldNotes}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )
                    )
                  )}
                </CardContent>
              </Card>

              {/* Regulatory Audits */}
              {batchQuery.data.regulatoryAudits.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-sm">
                      <ShieldCheck className="h-4 w-4 text-[#df583b]" />
                      BFAR / LGU Compliance Attestations
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {batchQuery.data.regulatoryAudits.map(
                      (a: {
                        id: string;
                        attestationStatus: string;
                        remarks: string;
                        createdAt: string;
                        auditor: { fullName: string; organization: string };
                      }) => (
                        <div
                          key={a.id}
                          className="rounded-lg border border-emerald-200 bg-emerald-50/50 dark:border-emerald-900 dark:bg-emerald-950/30 p-3 text-xs"
                        >
                          <div className="flex items-center justify-between font-semibold">
                            <span className="inline-flex items-center gap-1 text-emerald-800 dark:text-emerald-300">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {a.attestationStatus} — {a.auditor.fullName}
                            </span>
                            <span className="text-muted-foreground">
                              {formatShortDate(a.createdAt)}
                            </span>
                          </div>
                          <p className="mt-1 text-muted-foreground">{a.remarks}</p>
                        </div>
                      )
                    )}
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </div>
      </div>
      </div>
    </div>
  );
}
