'use client';

import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Label } from '@/components/ui/input';
import {
  EFFICIENCY_MAX_KG_PER_BRICK,
  EFFICIENCY_MIN_KG_PER_BRICK,
} from '@/lib/acrpf/ledgerMath';

export interface ClayLogRow {
  id: string;
  logDate: string;
  soakedClayKg: number;
  totalSoakedMixtureKg: number;
  preparedRtpKg: number;
  reclaimedRtpKg: number;
  totalAvailableRtpKg: number;
  usedRtpKg: number;
  remainingRtpKg: number;
  kgPerBrickEfficiency: number | null;
  remarks: string | null;
}

export function ClayRtpSubTab({
  readOnly,
  logs,
  defaultClayTargetKg,
}: {
  readOnly: boolean;
  logs: ClayLogRow[];
  defaultClayTargetKg: number;
}) {
  const queryClient = useQueryClient();
  const [showClayForm, setShowClayForm] = useState(false);
  const [clayDate, setClayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [taguiboBags, setTaguiboBags] = useState('');
  const [calapaganKg, setCalapaganKg] = useState('');
  const [fineSandKg, setFineSandKg] = useState('');
  const [soakedKg, setSoakedKg] = useState(200);
  const [soakedRecKg, setSoakedRecKg] = useState(0);
  const [preparedRtpKg, setPreparedRtpKg] = useState(200);
  const [reclaimedRtpKg, setReclaimedRtpKg] = useState(0);
  const [usedOverrideKg, setUsedOverrideKg] = useState('');
  const [clayRemarks, setClayRemarks] = useState('');

  const saveClayMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/acrpf/clay-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          logDate: clayDate,
          availableTaguiboBags: taguiboBags ? Number(taguiboBags) : null,
          availableCalapaganKg: calapaganKg ? Number(calapaganKg) : null,
          availableFineSandKg: fineSandKg ? Number(fineSandKg) : null,
          soakedClayKg: soakedKg,
          soakedReclaimedKg: soakedRecKg,
          preparedRtpKg,
          reclaimedRtpKg,
          usedRtpKgOverride: usedOverrideKg ? Number(usedOverrideKg) : null,
          targetSoakedKg: defaultClayTargetKg,
          targetPreparedKg: defaultClayTargetKg,
          remarks: clayRemarks,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save clay mix log');
      return data;
    },
    onSuccess: () => {
      toast.success(`Saved Daily Clay & RTP Mass-Balance for ${clayDate}!`);
      setShowClayForm(false);
      setClayRemarks('');
      setUsedOverrideKg('');
      queryClient.invalidateQueries({ queryKey: ['acrpf-clay-logs'] });
      queryClient.invalidateQueries({ queryKey: ['acrpf-analytics'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Formula: <strong className="font-mono">67% Taguibo · 3.9% Calapagan · 3.9% Sand · 25.2% Water</strong> · Auto-linked <strong className="font-mono">8.0 kg × Newly Printed</strong> unless overridden.
        </p>
        {!readOnly && (
          <Button size="sm" onClick={() => setShowClayForm((v) => !v)}>
            <Plus className="h-3.5 w-3.5" /> {showClayForm ? 'Hide Clay Form' : 'Log Daily Clay / RTP'}
          </Button>
        )}
      </div>

      {showClayForm && !readOnly && (
        <Card className="border-[#1d6f82]/40 bg-[#f6fbfc] dark:bg-[#102533]">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Log Daily Raw Clay &amp; RTP Mix Mass-Balance</CardTitle>
            <CardDescription>
              Leave &ldquo;Used RTP Override&rdquo; blank to auto-calculate 8.0 kg × that day&apos;s printed bricks.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveClayMutation.mutate();
              }}
              className="grid grid-cols-2 gap-3 sm:grid-cols-4"
            >
              <div>
                <Label className="text-[11px]">Date</Label>
                <Input
                  type="date"
                  value={clayDate}
                  onChange={(e) => setClayDate(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label className="text-[11px]">Soaked Clay (kg)</Label>
                <Input
                  type="number"
                  step="0.5"
                  value={soakedKg}
                  onChange={(e) => setSoakedKg(Number(e.target.value))}
                />
              </div>
              <div>
                <Label className="text-[11px]">Soaked Reclaimed (kg)</Label>
                <Input
                  type="number"
                  step="0.5"
                  value={soakedRecKg}
                  onChange={(e) => setSoakedRecKg(Number(e.target.value))}
                />
              </div>
              <div>
                <Label className="text-[11px]">Prepared RTP Mix (kg)</Label>
                <Input
                  type="number"
                  step="0.5"
                  value={preparedRtpKg}
                  onChange={(e) => setPreparedRtpKg(Number(e.target.value))}
                />
              </div>
              <div>
                <Label className="text-[11px]">Reclaimed RTP (kg)</Label>
                <Input
                  type="number"
                  step="0.5"
                  value={reclaimedRtpKg}
                  onChange={(e) => setReclaimedRtpKg(Number(e.target.value))}
                />
              </div>
              <div>
                <Label className="text-[11px]">Used RTP Override (kg)</Label>
                <Input
                  type="number"
                  step="0.5"
                  placeholder="Auto (8 kg × bricks)"
                  value={usedOverrideKg}
                  onChange={(e) => setUsedOverrideKg(e.target.value)}
                />
              </div>
              <div>
                <Label className="text-[11px]">Taguibo Bags Stock</Label>
                <Input
                  type="number"
                  placeholder="Optional"
                  value={taguiboBags}
                  onChange={(e) => setTaguiboBags(e.target.value)}
                />
              </div>
              <div>
                <Label className="text-[11px]">Calapagan / Sand (kg)</Label>
                <div className="flex gap-1.5">
                  <Input
                    type="number"
                    placeholder="Cal."
                    value={calapaganKg}
                    onChange={(e) => setCalapaganKg(e.target.value)}
                  />
                  <Input
                    type="number"
                    placeholder="Sand"
                    value={fineSandKg}
                    onChange={(e) => setFineSandKg(e.target.value)}
                  />
                </div>
              </div>
              <div className="col-span-2 sm:col-span-3">
                <Label className="text-[11px]">Remarks</Label>
                <Input
                  value={clayRemarks}
                  onChange={(e) => setClayRemarks(e.target.value)}
                  placeholder="e.g., clay still wet, 100 kg used for mini bricks, Taguibo hauling..."
                />
              </div>
              <div className="flex items-end justify-end">
                <Button type="submit" size="sm" className="w-full" disabled={saveClayMutation.isPending}>
                  {saveClayMutation.isPending ? 'Saving...' : 'Save Clay Log'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/50 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-3 py-2.5">Date</th>
                <th className="px-2.5 py-2.5 text-right">Soaked (kg)</th>
                <th className="px-2.5 py-2.5 text-right">Soaked Pool</th>
                <th className="px-2.5 py-2.5 text-right">Prepared RTP</th>
                <th className="px-2.5 py-2.5 text-right">Recl. RTP</th>
                <th className="px-2.5 py-2.5 text-right">Avail. RTP</th>
                <th className="px-2.5 py-2.5 text-right">Used RTP</th>
                <th className="px-2.5 py-2.5 text-right">Rem. RTP</th>
                <th className="px-2.5 py-2.5 text-right">kg / Brick</th>
                <th className="px-3 py-2.5">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {logs.map((row) => {
                const effAlert =
                  row.kgPerBrickEfficiency != null &&
                  (row.kgPerBrickEfficiency < EFFICIENCY_MIN_KG_PER_BRICK ||
                    row.kgPerBrickEfficiency > EFFICIENCY_MAX_KG_PER_BRICK);
                return (
                  <tr key={row.id} className="hover:bg-muted/25">
                    <td className="px-3 py-2 font-mono font-semibold whitespace-nowrap">
                      {String(row.logDate).slice(0, 10)}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                      {row.soakedClayKg}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums text-muted-foreground">
                      {row.totalSoakedMixtureKg}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums font-semibold text-[#1d6f82]">
                      {row.preparedRtpKg}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                      {row.reclaimedRtpKg}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                      {row.totalAvailableRtpKg}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums font-bold">
                      {row.usedRtpKg}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums font-extrabold text-emerald-700 dark:text-emerald-400">
                      {row.remainingRtpKg}
                    </td>
                    <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                      {row.kgPerBrickEfficiency != null ? (
                        <Badge variant={effAlert ? 'coral' : 'emerald'}>
                          {row.kgPerBrickEfficiency} kg
                        </Badge>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="px-3 py-2 text-[11px] text-muted-foreground max-w-[240px]">
                      {row.remarks || '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
