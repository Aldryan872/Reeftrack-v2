'use client';

import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { FacilityDowntimeTag } from '@prisma/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Label } from '@/components/ui/input';
import { DOWNTIME_TAG_LABELS } from '@/lib/acrpf/ledgerMath';

const DOWNTIME_OPTIONS = Object.entries(DOWNTIME_TAG_LABELS) as [
  FacilityDowntimeTag,
  string,
][];

export interface BrickLogRow {
  id: string;
  logDate: string;
  newlyPrinted: number;
  miniBricksPrinted: number;
  loadedToKiln: number;
  reclaimedNewlyPrinted: number;
  reclaimedAirDried: number;
  deployedOrDelivered: number;
  crackedOrDamaged: number;
  totalAirDried: number;
  totalFiredUsable: number;
  overallTotal: number;
  dailyTarget: number;
  dailyDeficit: number;
  downtimeTag: FacilityDowntimeTag;
  remarks: string | null;
}

export function BrickLedgerSubTab({
  readOnly,
  logs,
  searchQ,
  onSearchChange,
  tagFilter,
  onTagFilterChange,
  defaultTarget,
}: {
  readOnly: boolean;
  logs: BrickLogRow[];
  searchQ: string;
  onSearchChange: (q: string) => void;
  tagFilter: string;
  onTagFilterChange: (t: string) => void;
  defaultTarget: number;
}) {
  const queryClient = useQueryClient();
  const [showBrickForm, setShowBrickForm] = useState(false);
  const [brickDate, setBrickDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [newlyPrinted, setNewlyPrinted] = useState(defaultTarget);
  const [miniBricksPrinted, setMiniBricksPrinted] = useState(0);
  const [loadedToKiln, setLoadedToKiln] = useState(0);
  const [reclaimedNew, setReclaimedNew] = useState(0);
  const [reclaimedAir, setReclaimedAir] = useState(0);
  const [deployedOut, setDeployedOut] = useState(0);
  const [crackedOut, setCrackedOut] = useState(0);
  const [dailyTarget, setDailyTarget] = useState(defaultTarget);
  const [brickTag, setBrickTag] = useState<FacilityDowntimeTag>('NONE');
  const [brickRemarks, setBrickRemarks] = useState('');

  const saveBrickMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/acrpf/brick-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          logDate: brickDate,
          newlyPrinted,
          miniBricksPrinted,
          loadedToKiln,
          reclaimedNewlyPrinted: reclaimedNew,
          reclaimedAirDried: reclaimedAir,
          deployedOrDelivered: deployedOut,
          crackedOrDamaged: crackedOut,
          dailyTarget,
          downtimeTag: brickTag,
          remarks: brickRemarks,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save brick log');
      return data;
    },
    onSuccess: () => {
      toast.success(`Saved Daily Brick Production for ${brickDate} & recalculated balances!`);
      setShowBrickForm(false);
      setBrickRemarks('');
      queryClient.invalidateQueries({ queryKey: ['acrpf-brick-logs'] });
      queryClient.invalidateQueries({ queryKey: ['acrpf-clay-logs'] });
      queryClient.invalidateQueries({ queryKey: ['acrpf-analytics'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteBrickMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/acrpf/brick-logs/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete entry');
      return data;
    },
    onSuccess: () => {
      toast.success('Entry deleted & running stock recalculated.');
      queryClient.invalidateQueries({ queryKey: ['acrpf-brick-logs'] });
      queryClient.invalidateQueries({ queryKey: ['acrpf-analytics'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Search remarks..."
              value={searchQ}
              onChange={(e) => onSearchChange(e.target.value)}
              className="h-8 w-48 pl-8 text-xs"
            />
          </div>
          <select
            value={tagFilter}
            onChange={(e) => onTagFilterChange(e.target.value)}
            className="h-8 rounded-md border border-border bg-background px-2.5 text-xs"
            aria-label="Filter by downtime tag"
          >
            <option value="NONE">All Status / Downtime Tags</option>
            {DOWNTIME_OPTIONS.filter(([k]) => k !== 'NONE').map(([k, lbl]) => (
              <option key={k} value={k}>
                {lbl}
              </option>
            ))}
          </select>
        </div>
        {!readOnly && (
          <Button size="sm" onClick={() => setShowBrickForm((v) => !v)}>
            <Plus className="h-3.5 w-3.5" /> {showBrickForm ? 'Hide Entry Form' : 'Log Daily Bricks'}
          </Button>
        )}
      </div>

      {showBrickForm && !readOnly && (
        <Card className="border-[#1d6f82]/40 bg-[#f6fbfc] dark:bg-[#102533]">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Log or Update Daily Brick Production</CardTitle>
            <CardDescription>
              Running air-dried, usable fired, overall totals, and daily deficit recompute automatically on save.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveBrickMutation.mutate();
              }}
              className="grid grid-cols-2 gap-3 sm:grid-cols-4"
            >
              <div>
                <Label className="text-[11px]">Production Date</Label>
                <Input
                  type="date"
                  value={brickDate}
                  onChange={(e) => setBrickDate(e.target.value)}
                  required
                />
              </div>
              <div>
                <Label className="text-[11px]">Newly Printed</Label>
                <Input
                  type="number"
                  min={0}
                  value={newlyPrinted}
                  onChange={(e) => setNewlyPrinted(Number(e.target.value))}
                />
              </div>
              <div>
                <Label className="text-[11px]">Mini Bricks Printed</Label>
                <Input
                  type="number"
                  min={0}
                  value={miniBricksPrinted}
                  onChange={(e) => setMiniBricksPrinted(Number(e.target.value))}
                />
              </div>
              <div>
                <Label className="text-[11px]">Daily Target (16 or 20)</Label>
                <Input
                  type="number"
                  min={1}
                  value={dailyTarget}
                  onChange={(e) => setDailyTarget(Number(e.target.value))}
                />
              </div>
              <div>
                <Label className="text-[11px]">Loaded to Kiln</Label>
                <Input
                  type="number"
                  min={0}
                  value={loadedToKiln}
                  onChange={(e) => setLoadedToKiln(Number(e.target.value))}
                />
              </div>
              <div>
                <Label className="text-[11px]">Reclaimed (New / Air)</Label>
                <div className="flex gap-1.5">
                  <Input
                    type="number"
                    min={0}
                    value={reclaimedNew}
                    onChange={(e) => setReclaimedNew(Number(e.target.value))}
                    placeholder="New"
                  />
                  <Input
                    type="number"
                    min={0}
                    value={reclaimedAir}
                    onChange={(e) => setReclaimedAir(Number(e.target.value))}
                    placeholder="Air"
                  />
                </div>
              </div>
              <div>
                <Label className="text-[11px]">Deployed / Delivered</Label>
                <Input
                  type="number"
                  min={0}
                  value={deployedOut}
                  onChange={(e) => setDeployedOut(Number(e.target.value))}
                />
              </div>
              <div>
                <Label className="text-[11px]">Cracked / Damaged</Label>
                <Input
                  type="number"
                  min={0}
                  value={crackedOut}
                  onChange={(e) => setCrackedOut(Number(e.target.value))}
                />
              </div>
              <div className="col-span-2">
                <Label className="text-[11px]">Downtime / Defect Root-Cause Tag</Label>
                <select
                  value={brickTag}
                  onChange={(e) => setBrickTag(e.target.value as FacilityDowntimeTag)}
                  className="mt-1 flex h-9 w-full rounded-md border border-border bg-background px-3 text-xs"
                >
                  {DOWNTIME_OPTIONS.map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-2">
                <Label className="text-[11px]">Shop-Floor Remarks</Label>
                <Input
                  value={brickRemarks}
                  onChange={(e) => setBrickRemarks(e.target.value)}
                  placeholder="e.g., China kiln 1,040 °C / 13 hrs, pin issue, brownout..."
                />
              </div>
              <div className="col-span-2 sm:col-span-4 flex items-center justify-between pt-1">
                <span className="font-mono text-xs text-muted-foreground">
                  Projected Deficit:{' '}
                  <strong
                    className={
                      newlyPrinted - dailyTarget >= 0 ? 'text-emerald-600' : 'text-[#df583b]'
                    }
                  >
                    {newlyPrinted - dailyTarget >= 0 ? '+' : ''}
                    {newlyPrinted - dailyTarget}
                  </strong>{' '}
                  · Est. RTP Used: <strong>{newlyPrinted * 8} kg</strong>
                </span>
                <Button type="submit" size="sm" disabled={saveBrickMutation.isPending}>
                  {saveBrickMutation.isPending ? 'Saving...' : 'Save & Recalculate Ledger'}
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
                <th className="px-2.5 py-2.5 text-right">Printed</th>
                <th className="px-2.5 py-2.5 text-right">Kiln</th>
                <th className="px-2.5 py-2.5 text-right">Recl.</th>
                <th className="px-2.5 py-2.5 text-right">Dispatched</th>
                <th className="px-2.5 py-2.5 text-right">Cracked</th>
                <th className="px-2.5 py-2.5 text-right">Air Dried</th>
                <th className="px-2.5 py-2.5 text-right">Fired Usable</th>
                <th className="px-2.5 py-2.5 text-right">Overall</th>
                <th className="px-2.5 py-2.5 text-right">Deficit</th>
                <th className="px-3 py-2.5">Tag &amp; Remarks</th>
                {!readOnly && <th className="px-2 py-2.5 text-right">Act</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {logs.map((row) => (
                <tr key={row.id} className="hover:bg-muted/25">
                  <td className="px-3 py-2 font-mono font-semibold whitespace-nowrap">
                    {String(row.logDate).slice(0, 10)}
                  </td>
                  <td className="px-2.5 py-2 text-right font-mono tabular-nums font-bold">
                    {row.newlyPrinted}
                    {row.miniBricksPrinted > 0 && (
                      <span className="ml-1 text-[10px] text-[#1d6f82]">
                        (+{row.miniBricksPrinted}m)
                      </span>
                    )}
                  </td>
                  <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                    {row.loadedToKiln > 0 ? (
                      <Badge variant={row.loadedToKiln >= 60 ? 'coral' : 'teal'}>
                        {row.loadedToKiln}
                      </Badge>
                    ) : (
                      '0'
                    )}
                  </td>
                  <td className="px-2.5 py-2 text-right font-mono tabular-nums text-muted-foreground">
                    {row.reclaimedNewlyPrinted + row.reclaimedAirDried}
                  </td>
                  <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                    {row.deployedOrDelivered > 0 ? (
                      <span className="font-bold text-emerald-700 dark:text-emerald-400">
                        {row.deployedOrDelivered}
                      </span>
                    ) : (
                      '0'
                    )}
                  </td>
                  <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                    {row.crackedOrDamaged > 0 ? (
                      <span className="font-bold text-[#df583b]">
                        {row.crackedOrDamaged}
                      </span>
                    ) : (
                      '0'
                    )}
                  </td>
                  <td className="px-2.5 py-2 text-right font-mono tabular-nums font-semibold">
                    {row.totalAirDried}
                  </td>
                  <td className="px-2.5 py-2 text-right font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                    {row.totalFiredUsable}
                  </td>
                  <td className="px-2.5 py-2 text-right font-mono tabular-nums font-extrabold">
                    {row.overallTotal}
                  </td>
                  <td className="px-2.5 py-2 text-right font-mono tabular-nums">
                    <span
                      className={
                        row.dailyDeficit >= 0
                          ? 'text-emerald-600 font-semibold'
                          : 'text-[#df583b] font-semibold'
                      }
                    >
                      {row.dailyDeficit >= 0 ? `+${row.dailyDeficit}` : row.dailyDeficit}
                    </span>
                  </td>
                  <td className="px-3 py-2 max-w-[260px]">
                    {row.downtimeTag !== 'NONE' && (
                      <Badge variant="amber" className="mr-1.5 mb-0.5 text-[10px]">
                        {DOWNTIME_TAG_LABELS[row.downtimeTag]}
                      </Badge>
                    )}
                    <span className="text-[11px] text-muted-foreground">
                      {row.remarks || '—'}
                    </span>
                  </td>
                  {!readOnly && (
                    <td className="px-2 py-2 text-right">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-muted-foreground hover:text-[#df583b]"
                        onClick={() => deleteBrickMutation.mutate(row.id)}
                        title="Delete row & recalculate"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
