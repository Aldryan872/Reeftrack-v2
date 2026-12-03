'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Archive,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  FileImage,
  QrCode,
  RefreshCcw,
  ShieldCheck,
  Thermometer,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import type { BatchStatus, UserRole } from '@prisma/client';
import { useOfflineDraft } from '@/hooks/useOfflineDraft';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Label, Textarea } from '@/components/ui/input';
import { BATCH_STATUS_META, formatShortDate } from '@/lib/utils';
import { DEFAULT_MIXTURE_INPUTS } from '@/lib/rule-engine/defaults';
import type { MixtureInputs, RuleProfileKey } from '@/lib/rule-engine/types';

export function BatchLifecycleModal({
  batchCode,
  role,
  open,
  onOpenChange,
  onOpenQr,
}: {
  batchCode: string | null;
  role: UserRole;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenQr?: (code: string) => void;
}) {
  const queryClient = useQueryClient();
  const isFaculty = role === 'FACULTY_RESEARCHER';
  const isBfar = role === 'BFAR_LGU_OFFICIAL';
  const canOperate = isFaculty || role === 'STUDENT_TECHNICIAN';

  // Curing form
  const [curingStage, setCuringStage] = useState('WET_CURING');
  const [curingDay, setCuringDay] = useState('14');
  const [curingNotes, setCuringNotes] = useState('');
  const [markReadyForQc, setMarkReadyForQc] = useState(false);

  // QC form
  const [qcResult, setQcResult] = useState<'PASSED' | 'FAILED'>('PASSED');
  const [surfaceIntegrity, setSurfaceIntegrity] = useState('Uniform porous matrix, zero cracking');
  const [structuralNotes, setStructuralNotes] = useState('');

  // Mixture revision form
  const [revInputs, setRevInputs] = useState<MixtureInputs>(DEFAULT_MIXTURE_INPUTS.STABILIZED_CLAY);
  const [revReason, setRevReason] = useState('');

  // Faculty Batch Edit state
  const [editMode, setEditMode] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editUnits, setEditUnits] = useState('');
  const [editNotes, setEditNotes] = useState('');

  // Monitoring form (with coastal offline draft auto-save!)
  const {
    draft: monDraft,
    updateDraft: updateMonDraft,
    clearDraft: clearMonDraft,
    restoredAt: monRestoredAt,
  } = useOfflineDraft(`reeftrack_offline_mon_${batchCode || 'default'}`, {
    depId: '',
    date: new Date().toISOString().slice(0, 10),
    condition: 'INTACT',
    health: 'GOOD',
    recruits: '25',
    growthCm: '2.4',
    bioPct: '38',
    notes: '',
  });
  const monDepId = monDraft.depId;
  const monDate = monDraft.date;
  const monCondition = monDraft.condition;
  const monHealth = monDraft.health;
  const monRecruits = monDraft.recruits;
  const monGrowthCm = monDraft.growthCm;
  const monBioPct = monDraft.bioPct;
  const monNotes = monDraft.notes;
  const setMonDepId = (v: string) => updateMonDraft({ depId: v });
  const setMonDate = (v: string) => updateMonDraft({ date: v });
  const setMonCondition = (v: string) => updateMonDraft({ condition: v });
  const setMonHealth = (v: string) => updateMonDraft({ health: v });
  const setMonRecruits = (v: string) => updateMonDraft({ recruits: v });
  const setMonGrowthCm = (v: string) => updateMonDraft({ growthCm: v });
  const setMonBioPct = (v: string) => updateMonDraft({ bioPct: v });
  const setMonNotes = (v: string) => updateMonDraft({ notes: v });
  const [monFiles, setMonFiles] = useState<FileList | null>(null);

  // BFAR Audit form
  const [auditStatus, setAuditStatus] = useState<'COMPLIANT_VERIFIED' | 'FLAGGED_FOR_REVIEW'>(
    'COMPLIANT_VERIFIED'
  );
  const [auditRemarks, setAuditRemarks] = useState('');

  const batchQuery = useQuery({
    queryKey: ['batch-detail', batchCode],
    enabled: Boolean(open && batchCode),
    queryFn: async () => {
      const res = await fetch(`/api/batches/${encodeURIComponent(batchCode!)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load batch');
      return data.batch;
    },
  });

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['batch-detail', batchCode] });
    queryClient.invalidateQueries({ queryKey: ['batches'] });
    queryClient.invalidateQueries({ queryKey: ['deployments'] });
    queryClient.invalidateQueries({ queryKey: ['analytics'] });
    queryClient.invalidateQueries({ queryKey: ['audits'] });
  };

  const editBatchMutation = useMutation({
    mutationFn: async (opts: { archive?: boolean }) => {
      const res = await fetch(`/api/batches/${batchQuery.data.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          opts.archive
            ? { archive: true }
            : {
                title: editTitle,
                totalUnits: Number(editUnits),
                notes: editNotes,
              }
        ),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      return data;
    },
    onSuccess: (_, opts) => {
      toast.success(opts.archive ? 'Batch archived.' : 'Batch metadata updated!');
      setEditMode(false);
      refreshAll();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const validateQcMutation = useMutation({
    mutationFn: async ({
      inspectionId,
      decision,
    }: {
      inspectionId: string;
      decision: 'APPROVE' | 'REJECT';
    }) => {
      const res = await fetch(`/api/qc-inspections/${inspectionId}/validate`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      return data;
    },
    onSuccess: () => {
      toast.success('Technician QC inspection validated by Faculty!');
      refreshAll();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const draftAction = useMutation({
    mutationFn: async (decision: 'APPROVE' | 'REQUEST_REVISION') => {
      const res = await fetch(`/api/batches/${batchQuery.data.id}/approve-draft`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      return data;
    },
    onSuccess: (_, decision) => {
      toast.success(
        decision === 'APPROVE'
          ? 'Draft batch approved & moved to Curing!'
          : 'Draft returned for mixture revision.'
      );
      refreshAll();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const curingMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/batches/${batchQuery.data.id}/curing-logs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          stage: curingStage,
          dayNumber: Number(curingDay),
          moistureOrTempNotes: curingNotes,
          markReadyForQc,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      return data;
    },
    onSuccess: () => {
      toast.success('Curing / firing progress recorded.');
      setCuringNotes('');
      refreshAll();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const qcMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/batches/${batchQuery.data.id}/qc-inspections`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          result: qcResult,
          surfaceIntegrity,
          structuralNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      return data;
    },
    onSuccess: () => {
      toast.success(`QC ${qcResult} recorded!`);
      setStructuralNotes('');
      refreshAll();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const reviseMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/batches/${batchQuery.data.id}/revise-mixture`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inputs: revInputs,
          reasonForRevision: revReason,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      return data;
    },
    onSuccess: (data) => {
      toast.success(
        `Revision v${data.revision.revisionNumber} saved (New Score: ${data.evaluation.totalScore}/100)!`
      );
      setRevReason('');
      refreshAll();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const monitoringMutation = useMutation({
    mutationFn: async () => {
      const depId = monDepId || batchQuery.data.deployments[0]?.id;
      const fd = new FormData();
      fd.append('deploymentId', depId);
      fd.append('monitoringDate', monDate);
      fd.append('structuralCondition', monCondition);
      fd.append('reefHealthStatus', monHealth);
      fd.append('coralRecruitCount', monRecruits);
      fd.append('avgCoralGrowthCm', monGrowthCm);
      fd.append('biocolonizationPercent', monBioPct);
      fd.append('fieldNotes', monNotes);
      if (monFiles) {
        Array.from(monFiles).forEach((f) => fd.append('files', f));
      }
      const res = await fetch('/api/monitoring', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      return data;
    },
    onSuccess: () => {
      toast.success('Ecological monitoring log uploaded!');
      clearMonDraft();
      setMonFiles(null);
      refreshAll();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const validateMonitoringMutation = useMutation({
    mutationFn: async (logId: string) => {
      const res = await fetch(`/api/monitoring/${logId}/validate`, {
        method: 'PATCH',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      return data;
    },
    onSuccess: () => {
      toast.success('Monitoring log validated!');
      refreshAll();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const bfarAuditMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/audits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          batchId: batchQuery.data.id,
          deploymentId: batchQuery.data.deployments[0]?.id,
          attestationStatus: auditStatus,
          remarks: auditRemarks,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      return data;
    },
    onSuccess: () => {
      toast.success('Immutable regulatory compliance attestation recorded!');
      setAuditRemarks('');
      refreshAll();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const batch = batchQuery.data;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center justify-between gap-2 pr-6">
            <div>
              <DialogTitle className="flex items-center gap-2 font-mono">
                {batch?.batchCode ?? batchCode}
                {batch && (
                  <Badge
                    variant={
                      BATCH_STATUS_META[batch.status as BatchStatus]?.tone ?? 'teal'
                    }
                  >
                    {BATCH_STATUS_META[batch.status as BatchStatus]?.label}
                  </Badge>
                )}
              </DialogTitle>
              <DialogDescription className="mt-1">
                {batch?.title ?? 'Loading production lifecycle record...'}
              </DialogDescription>
            </div>
            {batch && onOpenQr && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => onOpenQr(batch.batchCode)}
              >
                <QrCode className="h-3.5 w-3.5" /> Print QR
              </Button>
            )}
          </div>
        </DialogHeader>

        {batchQuery.isLoading && (
          <div className="py-10 text-center text-sm text-muted-foreground">
            Loading batch dossier...
          </div>
        )}

        {batch && (
          <Tabs defaultValue="overview">
            <TabsList className="w-full justify-start overflow-x-auto">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="curing">Curing ({batch.curingLogs.length})</TabsTrigger>
              <TabsTrigger value="qc">
                QC &amp; Revisions ({batch.qcInspections.length})
              </TabsTrigger>
              <TabsTrigger value="monitoring">
                Monitoring ({batch.deployments.reduce((a: number, d: { monitoringLogs: unknown[] }) => a + d.monitoringLogs.length, 0)})
              </TabsTrigger>
              <TabsTrigger value="audits">
                BFAR Audits ({batch.regulatoryAudits.length})
              </TabsTrigger>
            </TabsList>

            {/* OVERVIEW TAB */}
            <TabsContent value="overview" className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                <div className="rounded-lg border border-border p-3">
                  <div className="text-muted-foreground">Mix Score</div>
                  <div className="mt-1 font-mono text-xl font-extrabold text-[#1d6f82]">
                    {batch.latestMixScore}/100
                  </div>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <div className="text-muted-foreground">Units</div>
                  <div className="mt-1 font-mono text-xl font-extrabold">
                    {batch.deployedUnits}/{batch.totalUnits}
                  </div>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <div className="text-muted-foreground">Profile</div>
                  <div className="mt-1 font-semibold">{batch.profile.shortLabel}</div>
                </div>
                <div className="rounded-lg border border-border p-3">
                  <div className="text-muted-foreground">Active Revision</div>
                  <div className="mt-1 font-mono text-xl font-extrabold">
                    v{batch.activeRevisionNumber}
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-border bg-muted/35 p-3.5 text-xs space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold text-foreground">Formulation Summary</div>
                  {isFaculty && (
                    <div className="flex gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 px-2.5 text-[11px]"
                        onClick={() => {
                          setEditTitle(batch.title);
                          setEditUnits(String(batch.totalUnits));
                          setEditNotes(batch.notes || '');
                          setEditMode((v) => !v);
                        }}
                      >
                        <Edit3 className="h-3 w-3" /> {editMode ? 'Close Edit' : 'Edit Batch'}
                      </Button>
                      {batch.status !== 'ARCHIVED' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 px-2.5 text-[11px] text-muted-foreground"
                          onClick={() => editBatchMutation.mutate({ archive: true })}
                        >
                          <Archive className="h-3 w-3" /> Archive
                        </Button>
                      )}
                    </div>
                  )}
                </div>
                <div className="font-mono text-[#1d6f82]">{batch.mixSummaryText}</div>
                {batch.notes && (
                  <p className="pt-1 text-muted-foreground">{batch.notes}</p>
                )}
                {batch.profile?.validatedByEngineerName && (
                  <div className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50/70 dark:border-emerald-900 dark:bg-emerald-950/30 px-2.5 py-1 text-[11px] text-emerald-800 dark:text-emerald-300">
                    <Award className="h-3.5 w-3.5 shrink-0" />
                    Rule Set Validated by{' '}
                    <strong>{batch.profile.validatedByEngineerName}</strong>
                    {batch.profile.engineerPrcLicenseNo
                      ? ` (${batch.profile.engineerPrcLicenseNo})`
                      : ''}
                  </div>
                )}
              </div>

              {isFaculty && editMode && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    editBatchMutation.mutate({});
                  }}
                  className="rounded-xl border border-border bg-muted/25 p-4 space-y-3"
                >
                  <div className="text-xs font-bold">Edit Production Batch Metadata</div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    <div className="sm:col-span-2 space-y-1">
                      <Label>Batch Title</Label>
                      <Input
                        required
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="h-9 text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Total Units (≥ {batch.deployedUnits})</Label>
                      <Input
                        type="number"
                        min={Math.max(1, batch.deployedUnits)}
                        required
                        value={editUnits}
                        onChange={(e) => setEditUnits(e.target.value)}
                        className="h-9 text-xs"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label>Production Notes</Label>
                    <Textarea
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      className="min-h-[60px] text-xs"
                    />
                  </div>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={editBatchMutation.isPending}
                  >
                    Save Changes
                  </Button>
                </form>
              )}

              {/* Faculty Draft Approval Gate */}
              {isFaculty &&
                (batch.status === 'DRAFT_PENDING_REVIEW' ||
                  batch.status === 'REVISION_REQUIRED') && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50/70 dark:bg-amber-950/30 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs">
                      <div className="font-bold text-amber-900 dark:text-amber-300">
                        Student Technician Draft Awaiting Faculty Validation
                      </div>
                      <div className="text-amber-800/80 dark:text-amber-200/80">
                        Review formulation score ({batch.latestMixScore}/100) before releasing to Curing.
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="coral"
                        onClick={() => draftAction.mutate('REQUEST_REVISION')}
                        disabled={draftAction.isPending}
                      >
                        <XCircle className="h-3.5 w-3.5" /> Request Revision
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => draftAction.mutate('APPROVE')}
                        disabled={draftAction.isPending}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve to Curing
                      </Button>
                    </div>
                  </div>
                )}
            </TabsContent>

            {/* CURING / KILN TAB */}
            <TabsContent value="curing" className="space-y-4">
              {canOperate && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    curingMutation.mutate();
                  }}
                  className="rounded-xl border border-border bg-muted/25 p-4 space-y-3"
                >
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <Thermometer className="h-4 w-4 text-[#1d6f82]" />
                    Add Curing / Kiln Firing Progress Log
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label>Stage</Label>
                      <select
                        value={curingStage}
                        onChange={(e) => setCuringStage(e.target.value)}
                        className="flex h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs"
                      >
                        <option value="MIXING">Mixing</option>
                        <option value="MOLDING_PRINTING">Molding / 3D Printing</option>
                        <option value="WET_CURING">Wet Curing</option>
                        <option value="AMBIENT_DRYING">Ambient Drying (Greenware)</option>
                        <option value="KILN_FIRING">Kiln Firing</option>
                        <option value="COOLING_COMPLETE">Cooling Complete</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label>Day Number</Label>
                      <Input
                        type="number"
                        min={0}
                        value={curingDay}
                        onChange={(e) => setCuringDay(e.target.value)}
                        className="h-9 text-xs"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label>Moisture / Temperature Notes</Label>
                    <Input
                      required
                      placeholder="e.g., Day 21 shade wet cure, zero cracks, rinse pH 8.4"
                      value={curingNotes}
                      onChange={(e) => setCuringNotes(e.target.value)}
                      className="h-9 text-xs"
                    />
                  </div>
                  <label className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={markReadyForQc}
                      onChange={(e) => setMarkReadyForQc(e.target.checked)}
                    />
                    Mark curing/firing complete &amp; move batch to QC Inspection queue
                  </label>
                  <Button type="submit" size="sm" disabled={curingMutation.isPending}>
                    Save Curing Log
                  </Button>
                </form>
              )}

              <div className="space-y-2">
                {batch.curingLogs.map(
                  (c: {
                    id: string;
                    stage: string;
                    dayNumber: number;
                    moistureOrTempNotes: string;
                    recordedAt: string;
                    recordedBy: { fullName: string };
                  }) => (
                    <div key={c.id} className="rounded-lg border border-border p-3 text-xs">
                      <div className="flex justify-between font-semibold">
                        <span>
                          Day {c.dayNumber} · {c.stage.replace('_', ' ')}
                        </span>
                        <span className="text-muted-foreground">
                          {formatShortDate(c.recordedAt)} · {c.recordedBy.fullName}
                        </span>
                      </div>
                      <p className="mt-1 text-muted-foreground">{c.moistureOrTempNotes}</p>
                    </div>
                  )
                )}
              </div>
            </TabsContent>

            {/* QC & REVISION LOOP TAB */}
            <TabsContent value="qc" className="space-y-4">
              {canOperate && (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      qcMutation.mutate();
                    }}
                    className="rounded-xl border border-border bg-muted/25 p-4 space-y-3"
                  >
                    <div className="flex items-center gap-2 text-xs font-bold">
                      <ClipboardCheck className="h-4 w-4 text-[#1d6f82]" />
                      Record Quality Inspection (Rev v{batch.activeRevisionNumber})
                    </div>
                    <div className="flex gap-2">
                      {(['PASSED', 'FAILED'] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setQcResult(r)}
                          className={`flex-1 rounded-md border py-1.5 text-xs font-semibold cursor-pointer ${
                            qcResult === r
                              ? r === 'PASSED'
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-[#df583b] text-white border-[#df583b]'
                              : 'border-border bg-background'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                    <Input
                      required
                      placeholder="Surface integrity observations"
                      value={surfaceIntegrity}
                      onChange={(e) => setSurfaceIntegrity(e.target.value)}
                      className="h-9 text-xs"
                    />
                    <Textarea
                      required
                      placeholder="Structural compression, porosity, or defect notes..."
                      value={structuralNotes}
                      onChange={(e) => setStructuralNotes(e.target.value)}
                      className="text-xs min-h-[68px]"
                    />
                    <Button type="submit" size="sm" disabled={qcMutation.isPending}>
                      Submit QC Result
                    </Button>
                  </form>

                  {/* Mixture Revision Loop Form */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      reviseMutation.mutate();
                    }}
                    className="rounded-xl border border-border bg-muted/25 p-4 space-y-3"
                  >
                    <div className="flex items-center gap-2 text-xs font-bold">
                      <RefreshCcw className="h-4 w-4 text-[#df583b]" />
                      Revise Mixture (Create v{batch.activeRevisionNumber + 1})
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {Object.entries(
                        DEFAULT_MIXTURE_INPUTS[batch.profileKey as RuleProfileKey]
                      ).map(([k, defVal]) => (
                        <div key={k} className="space-y-0.5">
                          <Label className="text-[10px]">{k}</Label>
                          <Input
                            type="number"
                            step="0.5"
                            value={revInputs[k] ?? defVal}
                            onChange={(e) =>
                              setRevInputs((p) => ({ ...p, [k]: Number(e.target.value) }))
                            }
                            className="h-8 font-mono text-xs"
                          />
                        </div>
                      ))}
                    </div>
                    <Input
                      required
                      placeholder="Reason for revision (e.g., lowered cement after cracking)"
                      value={revReason}
                      onChange={(e) => setRevReason(e.target.value)}
                      className="h-9 text-xs"
                    />
                    <Button
                      type="submit"
                      size="sm"
                      variant="coral"
                      disabled={reviseMutation.isPending}
                    >
                      Save Revision &amp; Re-Evaluate
                    </Button>
                  </form>
                </div>
              )}

              <div className="space-y-2">
                {batch.qcInspections.map(
                  (q: {
                    id: string;
                    revisionNumber: number;
                    result: string;
                    validationStatus: string;
                    surfaceIntegrity: string;
                    structuralNotes: string;
                    inspectedAt: string;
                    inspectedBy: { fullName: string };
                  }) => (
                    <div key={q.id} className="rounded-lg border border-border p-3 text-xs space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-bold">
                          Rev v{q.revisionNumber} · {q.surfaceIntegrity}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <Badge variant={q.result === 'PASSED' ? 'emerald' : 'coral'}>
                            {q.result}
                          </Badge>
                          <Badge variant={q.validationStatus === 'VALIDATED' ? 'teal' : 'amber'}>
                            {q.validationStatus}
                          </Badge>
                          {isFaculty && q.validationStatus === 'PENDING_REVIEW' && (
                            <>
                              <Button
                                size="sm"
                                className="h-6 px-2 text-[11px]"
                                onClick={() =>
                                  validateQcMutation.mutate({
                                    inspectionId: q.id,
                                    decision: 'APPROVE',
                                  })
                                }
                              >
                                Validate QC
                              </Button>
                              <Button
                                size="sm"
                                variant="coral"
                                className="h-6 px-2 text-[11px]"
                                onClick={() =>
                                  validateQcMutation.mutate({
                                    inspectionId: q.id,
                                    decision: 'REJECT',
                                  })
                                }
                              >
                                Reject
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                      <p className="text-muted-foreground">{q.structuralNotes}</p>
                      <div className="text-[11px] text-muted-foreground">
                        {formatShortDate(q.inspectedAt)} by {q.inspectedBy.fullName}
                      </div>
                    </div>
                  )
                )}
              </div>
            </TabsContent>

            {/* MONITORING & PHOTO UPLOAD TAB */}
            <TabsContent value="monitoring" className="space-y-4">
              {canOperate && batch.deployments.length > 0 && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    monitoringMutation.mutate();
                  }}
                  className="rounded-xl border border-border bg-muted/25 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold">
                      <FileImage className="h-4 w-4 text-[#1d6f82]" />
                      Log Post-Deployment Ecological &amp; Growth Survey
                    </div>
                    {monRestoredAt && monNotes && (
                      <button
                        type="button"
                        onClick={clearMonDraft}
                        className="text-[11px] font-semibold text-[#1d6f82] underline cursor-pointer"
                      >
                        Draft saved offline · Clear
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                    <select
                      value={monDepId || batch.deployments[0]?.id}
                      onChange={(e) => setMonDepId(e.target.value)}
                      className="h-9 rounded-md border border-input bg-background px-2 text-xs sm:col-span-2"
                    >
                      {batch.deployments.map((d: { id: string; siteName: string }) => (
                        <option key={d.id} value={d.id}>
                          {d.siteName}
                        </option>
                      ))}
                    </select>
                    <Input
                      type="date"
                      value={monDate}
                      onChange={(e) => setMonDate(e.target.value)}
                      className="h-9 text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                    <select
                      value={monCondition}
                      onChange={(e) => setMonCondition(e.target.value)}
                      className="h-9 rounded-md border border-input bg-background px-2 text-xs"
                    >
                      <option value="INTACT">Intact</option>
                      <option value="MINOR_CRACKING">Minor Cracking</option>
                      <option value="DISPLACED">Displaced</option>
                      <option value="DAMAGED">Damaged</option>
                    </select>
                    <select
                      value={monHealth}
                      onChange={(e) => setMonHealth(e.target.value)}
                      className="h-9 rounded-md border border-input bg-background px-2 text-xs"
                    >
                      <option value="EXCELLENT">Excellent</option>
                      <option value="GOOD">Good</option>
                      <option value="FAIR">Fair</option>
                      <option value="DEGRADED">Degraded</option>
                    </select>
                    <Input
                      type="number"
                      placeholder="Recruits"
                      value={monRecruits}
                      onChange={(e) => setMonRecruits(e.target.value)}
                      className="h-9 text-xs"
                      title="Coral recruit count"
                    />
                    <Input
                      type="number"
                      step="0.1"
                      placeholder="Growth cm"
                      value={monGrowthCm}
                      onChange={(e) => setMonGrowthCm(e.target.value)}
                      className="h-9 text-xs"
                      title="Avg coral growth (cm)"
                    />
                    <Input
                      type="number"
                      placeholder="Bio %"
                      value={monBioPct}
                      onChange={(e) => setMonBioPct(e.target.value)}
                      className="h-9 text-xs"
                      title="Biocolonization %"
                    />
                  </div>
                  <Textarea
                    required
                    placeholder="Dive observations, fish species, algae/coral recruitment notes..."
                    value={monNotes}
                    onChange={(e) => setMonNotes(e.target.value)}
                    className="text-xs min-h-[68px]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      onChange={(e) => setMonFiles(e.target.files)}
                      className="text-xs file:mr-2 file:rounded file:border-0 file:bg-[#e7f4fa] file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-[#146c94]"
                    />
                    <Button type="submit" size="sm" disabled={monitoringMutation.isPending}>
                      Upload Monitoring Log
                    </Button>
                  </div>
                </form>
              )}

              <div className="space-y-3">
                {batch.deployments.flatMap(
                  (d: {
                    siteName: string;
                    monitoringLogs: {
                      id: string;
                      monitoringDate: string;
                      reefHealthStatus: string;
                      structuralCondition: string;
                      coralRecruitCount: number;
                      avgCoralGrowthCm: number;
                      biocolonizationPercent: number;
                      fieldNotes: string;
                      validationStatus: string;
                      attachments: { id: string; fileName: string; storageUrl: string }[];
                    }[];
                  }) =>
                    d.monitoringLogs.map((m) => (
                      <div key={m.id} className="rounded-lg border border-border p-3 text-xs space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold">
                            {d.siteName} · {formatShortDate(m.monitoringDate)}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <Badge variant={m.validationStatus === 'VALIDATED' ? 'emerald' : 'amber'}>
                              {m.validationStatus}
                            </Badge>
                            {isFaculty && m.validationStatus === 'PENDING_REVIEW' && (
                              <Button
                                size="sm"
                                variant="soft"
                                className="h-6 px-2 text-[11px]"
                                onClick={() => validateMonitoringMutation.mutate(m.id)}
                              >
                                Validate
                              </Button>
                            )}
                          </div>
                        </div>
                        <div className="font-mono text-[11px] text-[#1d6f82]">
                          {m.coralRecruitCount} coral recruits · {m.avgCoralGrowthCm} cm growth ·{' '}
                          {m.biocolonizationPercent}% biocolonization · {m.structuralCondition} ·{' '}
                          {m.reefHealthStatus}
                        </div>
                        <p className="text-muted-foreground">{m.fieldNotes}</p>
                        {m.attachments.length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {m.attachments.map((att) => (
                              <a
                                key={att.id}
                                href={att.storageUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 rounded border border-border bg-muted px-2 py-0.5 text-[11px] text-[#1d6f82] hover:underline"
                              >
                                <FileImage className="h-3 w-3" /> {att.fileName}
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    ))
                )}
              </div>
            </TabsContent>

            {/* BFAR IMMUTABLE AUDITS TAB */}
            <TabsContent value="audits" className="space-y-4">
              {isBfar && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    bfarAuditMutation.mutate();
                  }}
                  className="rounded-xl border border-orange-200 bg-[#fdece8]/50 dark:border-orange-900 dark:bg-orange-950/20 p-4 space-y-3"
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-[#b93b21] dark:text-orange-300">
                    <ShieldCheck className="h-4 w-4" />
                    Record Immutable BFAR / LGU Compliance Attestation (Read-Only Production Safe)
                  </div>
                  <div className="flex gap-2">
                    {(['COMPLIANT_VERIFIED', 'FLAGGED_FOR_REVIEW'] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setAuditStatus(s)}
                        className={`flex-1 rounded-md border py-1.5 text-xs font-semibold cursor-pointer ${
                          auditStatus === s
                            ? s === 'COMPLIANT_VERIFIED'
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-[#df583b] text-white border-[#df583b]'
                            : 'border-border bg-background'
                        }`}
                      >
                        {s === 'COMPLIANT_VERIFIED'
                          ? 'Compliant — Verified'
                          : 'Flag for Regulatory Review'}
                      </button>
                    ))}
                  </div>
                  <Textarea
                    required
                    placeholder="Enter inspection findings, PAMB / MPA boundary compliance remarks..."
                    value={auditRemarks}
                    onChange={(e) => setAuditRemarks(e.target.value)}
                    className="text-xs min-h-[70px]"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    variant="coral"
                    disabled={bfarAuditMutation.isPending}
                  >
                    Stamp Compliance Audit
                  </Button>
                </form>
              )}

              {batch.regulatoryAudits.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No BFAR / LGU compliance attestations logged for this batch yet.
                </p>
              ) : (
                batch.regulatoryAudits.map(
                  (a: {
                    id: string;
                    attestationStatus: string;
                    remarks: string;
                    createdAt: string;
                    auditor: { fullName: string; organization: string };
                  }) => (
                    <div key={a.id} className="rounded-lg border border-border p-3 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold">
                          {a.auditor.fullName} ({a.auditor.organization})
                        </span>
                        <Badge
                          variant={
                            a.attestationStatus === 'COMPLIANT_VERIFIED'
                              ? 'emerald'
                              : 'coral'
                          }
                        >
                          {a.attestationStatus}
                        </Badge>
                      </div>
                      <p className="mt-1 text-muted-foreground">{a.remarks}</p>
                      <div className="mt-1 text-[11px] text-muted-foreground">
                        Stamped {formatShortDate(a.createdAt)}
                      </div>
                    </div>
                  )
                )
              )}
            </TabsContent>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
}
