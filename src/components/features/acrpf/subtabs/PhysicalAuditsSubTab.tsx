'use client';

import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Label, Textarea } from '@/components/ui/input';

export interface PhysicalAuditRow {
  id: string;
  auditDate: string;
  airDriedCount: number;
  firedTotalCount: number;
  goodWithoutSika: number;
  goodWithSika: number;
  crackedCount: number;
  porosityTestingCount: number;
  displayCount: number;
  testedDestroyedCount: number;
  unreturnedCount: number;
  airDriedVariance: number;
  firedVariance: number;
  appliedAsBaseline: boolean;
  notes: string | null;
  recordedBy?: { fullName: string } | null;
}

export function PhysicalAuditsSubTab({
  readOnly,
  audits,
}: {
  readOnly: boolean;
  audits: PhysicalAuditRow[];
}) {
  const queryClient = useQueryClient();
  const [showAuditForm, setShowAuditForm] = useState(false);
  const [auditDate, setAuditDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [auditAirDried, setAuditAirDried] = useState(192);
  const [auditGoodNoSika, setAuditGoodNoSika] = useState(760);
  const [auditGoodWithSika, setAuditGoodWithSika] = useState(12);
  const [auditCracked, setAuditCracked] = useState(32);
  const [auditPorosity, setAuditPorosity] = useState(30);
  const [auditDisplay, setAuditDisplay] = useState(7);
  const [auditApplyBaseline, setAuditApplyBaseline] = useState(false);
  const [auditNotes, setAuditNotes] = useState('');

  const saveAuditMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/acrpf/audits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          auditDate,
          airDriedCount: auditAirDried,
          goodWithoutSika: auditGoodNoSika,
          goodWithSika: auditGoodWithSika,
          crackedCount: auditCracked,
          porosityTestingCount: auditPorosity,
          displayCount: auditDisplay,
          appliedAsBaseline: auditApplyBaseline,
          notes: auditNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save physical audit');
      return data;
    },
    onSuccess: () => {
      toast.success(`Physical Inventory Audit logged for ${auditDate}!`);
      setShowAuditForm(false);
      setAuditNotes('');
      queryClient.invalidateQueries({ queryKey: ['acrpf-physical-audits'] });
      queryClient.invalidateQueries({ queryKey: ['acrpf-brick-logs'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Periodic physical stock count reconciliation breaking fired inventory into Good w/o Sika, Sika-Ready, Cracked, Porosity Testing, and Display units.
        </p>
        {!readOnly && (
          <Button size="sm" onClick={() => setShowAuditForm((v) => !v)}>
            <Plus className="h-3.5 w-3.5" /> {showAuditForm ? 'Hide Audit Form' : 'Record Physical Count'}
          </Button>
        )}
      </div>

      {showAuditForm && !readOnly && (
        <Card className="border-[#1d6f82]/40 bg-[#f6fbfc] dark:bg-[#102533]">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Record Physical Inventory Audit Snapshot</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveAuditMutation.mutate();
              }}
              className="grid grid-cols-2 gap-3 sm:grid-cols-4"
            >
              <div>
                <Label className="text-[11px]">Audit Date</Label>
                <Input
                  type="date"
                  value={auditDate}
                  onChange={(e) => setAuditDate(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label className="text-[11px]">Air-Dried Count</Label>
                <Input
                  type="number"
                  min={0}
                  value={auditAirDried}
                  onChange={(e) => setAuditAirDried(Number(e.target.value))}
                />
              </div>
              <div>
                <Label className="text-[11px]">Good w/o Sika</Label>
                <Input
                  type="number"
                  min={0}
                  value={auditGoodNoSika}
                  onChange={(e) => setAuditGoodNoSika(Number(e.target.value))}
                />
              </div>
              <div>
                <Label className="text-[11px]">With Sika (Install-Ready)</Label>
                <Input
                  type="number"
                  min={0}
                  value={auditGoodWithSika}
                  onChange={(e) => setAuditGoodWithSika(Number(e.target.value))}
                />
              </div>
              <div>
                <Label className="text-[11px]">Fired w/ Cracks</Label>
                <Input
                  type="number"
                  min={0}
                  value={auditCracked}
                  onChange={(e) => setAuditCracked(Number(e.target.value))}
                />
              </div>
              <div>
                <Label className="text-[11px]">Porosity Testing</Label>
                <Input
                  type="number"
                  min={0}
                  value={auditPorosity}
                  onChange={(e) => setAuditPorosity(Number(e.target.value))}
                />
              </div>
              <div>
                <Label className="text-[11px]">Display / Exhibit</Label>
                <Input
                  type="number"
                  min={0}
                  value={auditDisplay}
                  onChange={(e) => setAuditDisplay(Number(e.target.value))}
                />
              </div>
              <div className="flex items-end">
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer pb-2">
                  <input
                    type="checkbox"
                    checked={auditApplyBaseline}
                    onChange={(e) => setAuditApplyBaseline(e.target.checked)}
                    className="h-4 w-4 accent-[#1d6f82]"
                  />
                  Apply as ledger baseline
                </label>
              </div>
              <div className="col-span-2 sm:col-span-3">
                <Label className="text-[11px]">Reconciliation Notes</Label>
                <Textarea
                  value={auditNotes}
                  onChange={(e) => setAuditNotes(e.target.value)}
                  placeholder="Explain variances, tested/destroyed units, or unreturned display items..."
                  rows={2}
                />
              </div>
              <div className="flex items-end">
                <Button type="submit" size="sm" className="w-full" disabled={saveAuditMutation.isPending}>
                  Save Audit Snapshot
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="space-y-4">
        {audits.map((a) => {
          const denom = Math.max(1, a.firedTotalCount);
          return (
            <Card key={a.id}>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-sm font-mono">
                      Physical Count Snapshot · {String(a.auditDate).slice(0, 10)}
                    </CardTitle>
                    <CardDescription>
                      Verified by {a.recordedBy?.fullName || 'ACRPF Faculty'} ·{' '}
                      {a.appliedAsBaseline ? 'Applied as Ledger Baseline' : 'Audit Record Only'}
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={a.airDriedVariance === 0 ? 'emerald' : 'amber'}>
                      Air Dried: {a.airDriedCount} (Δ {a.airDriedVariance >= 0 ? '+' : ''}
                      {a.airDriedVariance})
                    </Badge>
                    <Badge variant={a.firedVariance === 0 ? 'emerald' : 'teal'}>
                      Fired Total: {a.firedTotalCount} (Δ {a.firedVariance >= 0 ? '+' : ''}
                      {a.firedVariance})
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    style={{ width: `${(a.goodWithoutSika / denom) * 100}%` }}
                    className="bg-[#1d6f82]"
                    title={`Good w/o Sika: ${a.goodWithoutSika}`}
                  />
                  <div
                    style={{ width: `${(a.goodWithSika / denom) * 100}%` }}
                    className="bg-emerald-500"
                    title={`With Sika Infill: ${a.goodWithSika}`}
                  />
                  <div
                    style={{ width: `${(a.crackedCount / denom) * 100}%` }}
                    className="bg-[#df583b]"
                    title={`With Cracks: ${a.crackedCount}`}
                  />
                  <div
                    style={{ width: `${(a.porosityTestingCount / denom) * 100}%` }}
                    className="bg-amber-500"
                    title={`Porosity Testing: ${a.porosityTestingCount}`}
                  />
                  <div
                    style={{ width: `${(a.displayCount / denom) * 100}%` }}
                    className="bg-[#5f95a3]"
                    title={`Display: ${a.displayCount}`}
                  />
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {[
                    { label: 'Good (No Sika)', val: a.goodWithoutSika, dot: 'bg-[#1d6f82]' },
                    { label: 'With Sika Infill', val: a.goodWithSika, dot: 'bg-emerald-500' },
                    { label: 'With Cracks', val: a.crackedCount, dot: 'bg-[#df583b]' },
                    { label: 'Porosity Testing', val: a.porosityTestingCount, dot: 'bg-amber-500' },
                    { label: 'On Display', val: a.displayCount, dot: 'bg-[#5f95a3]' },
                  ].map((b) => (
                    <div key={b.label} className="rounded-lg border border-border/70 p-2.5">
                      <div className="flex items-center gap-1.5 text-[10px] font-semibold text-muted-foreground">
                        <span className={`h-2 w-2 rounded-full ${b.dot}`} />
                        {b.label}
                      </div>
                      <p className="mt-1 font-mono text-base font-extrabold">{b.val}</p>
                    </div>
                  ))}
                </div>

                {(a.testedDestroyedCount > 0 || a.unreturnedCount > 0) && (
                  <p className="flex items-center gap-1.5 text-[11px] text-amber-700 dark:text-amber-300">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Historical write-offs noted: {a.testedDestroyedCount} tested/destroyed,{' '}
                    {a.unreturnedCount} unreturned.
                  </p>
                )}
                {a.notes && <p className="text-xs text-muted-foreground">{a.notes}</p>}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
