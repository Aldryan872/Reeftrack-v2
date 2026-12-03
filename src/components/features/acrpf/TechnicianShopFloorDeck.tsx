'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarDays,
  CloudOff,
  Flame,
  Layers,
  Scale,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import type { FacilityDowntimeTag, KilnType } from '@prisma/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Label } from '@/components/ui/input';
import { useOfflineDraft } from '@/hooks/useOfflineDraft';
import { DOWNTIME_TAG_LABELS } from '@/lib/acrpf/ledgerMath';

type ActiveLogger = 'none' | 'bricks' | 'clay' | 'kiln';

export function TechnicianShopFloorDeck({
  onQrCreated,
}: {
  onQrCreated?: (batchCode: string) => void;
}) {
  const queryClient = useQueryClient();
  const [openLogger, setOpenLogger] = useState<ActiveLogger>('none');
  const todayIso = new Date().toISOString().slice(0, 10);

  // Offline-resilient drafts for coastal shop-floor logging
  const brickDraft = useOfflineDraft('acrpf-tech-brick-log', {
    logDate: todayIso,
    newlyPrinted: 20,
    reclaimedNewlyPrinted: 0,
    loadedToKiln: 0,
    downtimeTag: 'NONE' as FacilityDowntimeTag,
    remarks: '',
  });

  const clayDraft = useOfflineDraft('acrpf-tech-clay-log', {
    logDate: todayIso,
    soakedClayKg: 200,
    preparedRtpKg: 200,
    reclaimedRtpKg: 0,
    remarks: '',
  });

  const kilnDraft = useOfflineDraft('acrpf-tech-kiln-log', {
    firingDate: todayIso,
    kilnType: 'REYES_SMALL' as KilnType,
    bricksLoaded: 29,
    hairlineCracks: 0,
    majorCracks: 0,
    peakTempC: 1040,
    firingHours: 13,
    firingCurveNotes: '',
  });

  const rosterQuery = useQuery({
    queryKey: ['acrpf-roster'],
    queryFn: async () => (await fetch('/api/acrpf/roster')).json(),
  });

  const brickKpiQuery = useQuery({
    queryKey: ['acrpf-brick-logs-summary'],
    queryFn: async () => (await fetch('/api/acrpf/brick-logs?limit=10')).json(),
  });

  const submitBrickMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/acrpf/brick-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...brickDraft.draft,
          dailyTarget: rosterQuery.data?.activeSchedule?.dailyBrickTarget ?? 20,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save brick output');
      return data;
    },
    onSuccess: () => {
      toast.success('Daily brick count saved & running balances updated!');
      brickDraft.clearDraft();
      setOpenLogger('none');
      queryClient.invalidateQueries({ queryKey: ['acrpf-brick-logs-summary'] });
      queryClient.invalidateQueries({ queryKey: ['acrpf-brick-logs'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const submitClayMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/acrpf/clay-logs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...clayDraft.draft,
          targetSoakedKg: rosterQuery.data?.activeSchedule?.dailyClayTargetKg ?? 250,
          targetPreparedKg: rosterQuery.data?.activeSchedule?.dailyClayTargetKg ?? 250,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save clay RTP mix');
      return data;
    },
    onSuccess: () => {
      toast.success('Daily Clay & RTP mass-balance saved!');
      clayDraft.clearDraft();
      setOpenLogger('none');
      queryClient.invalidateQueries({ queryKey: ['acrpf-clay-logs'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const submitKilnMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/acrpf/kiln-runs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...kilnDraft.draft,
          autoCreateQrBatch: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to log kiln run');
      return data;
    },
    onSuccess: (data) => {
      toast.success(`Kiln lot ${data.run.firingCode} logged & QR Batch ready!`);
      kilnDraft.clearDraft();
      setOpenLogger('none');
      queryClient.invalidateQueries({ queryKey: ['acrpf-kiln-runs'] });
      queryClient.invalidateQueries({ queryKey: ['batches'] });
      if (data.batch?.batchCode) onQrCreated?.(data.batch.batchCode);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const activeSchedule = rosterQuery.data?.activeSchedule;
  const todayInfo = rosterQuery.data?.today;
  const todaySlots: {
    id: string;
    taskCategory: string;
    assignedNames: string;
    backupNames: string | null;
    isWfh: boolean;
    targetText: string;
  }[] = todayInfo?.slots ?? [];
  const brickKpis = brickKpiQuery.data?.kpis;

  return (
    <div className="space-y-4">
      {/* Today's ACRPF Shift Roster Card */}
      <Card className="border-[#1d6f82]/30 bg-white dark:bg-[#0d2230]">
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-[#1d6f82]" />
              <span className="font-display text-sm font-extrabold text-foreground">
                {todayInfo?.isWeekend
                  ? `Next Shift (${todayInfo.effectiveDayName})`
                  : `Today's ACRPF Shift (${todayInfo?.effectiveDayName || 'Mon'})`}
              </span>
            </div>
            <Badge variant="teal">
              <Users className="mr-1 h-3 w-3" />
              {activeSchedule?.dailyBrickTarget ?? 20} bricks · {activeSchedule?.dailyClayTargetKg ?? 250} kg
            </Badge>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {todaySlots.map((slot) => (
              <div
                key={slot.id}
                className={`rounded-lg border p-2.5 ${
                  slot.isWfh
                    ? 'border-amber-400/50 bg-amber-50/70 dark:bg-amber-950/30'
                    : 'border-border/80 bg-[#f6fafb] dark:bg-[#132b3a]/50'
                }`}
              >
                <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  {slot.taskCategory === 'PRINTING'
                    ? '1. Brick Printing'
                    : slot.taskCategory === 'WET_MIXING_KNEADING'
                      ? '2. Wet Mixing / RTP'
                      : '3. Dry Grinding'}
                </div>
                <div className="mt-0.5 text-xs font-extrabold text-foreground">
                  {slot.assignedNames}
                  {slot.backupNames ? ` (${slot.backupNames})` : ''}
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-[#1d6f82] dark:text-[#7dd3e8]">
                  {slot.targetText}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-[11px]">
            <span className="text-muted-foreground">
              Live Yard Stock:{' '}
              <strong className="font-mono text-foreground">
                {brickKpis?.latestAirDried ?? '—'} Air-Dried
              </strong>{' '}
              ·{' '}
              <strong className="font-mono text-emerald-700 dark:text-emerald-400">
                {brickKpis?.latestFiredUsable ?? '—'} Fired Usable
              </strong>
            </span>
            <span className="font-mono text-[10px] text-muted-foreground">
              Mix: 67 : 3.9 : 3.9 : 25.2
            </span>
          </div>
        </CardContent>
      </Card>

      {/* 3 One-Tap Shop-Floor Quick Logger Triggers */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => setOpenLogger(openLogger === 'bricks' ? 'none' : 'bricks')}
          className={`flex flex-col items-center gap-1 rounded-xl border p-3 text-center transition-all cursor-pointer ${
            openLogger === 'bricks'
              ? 'border-[#1d6f82] bg-[#e4f3f6] text-[#132b3a] dark:bg-[#143444] dark:text-white'
              : 'border-border bg-white hover:border-[#1d6f82]/50 dark:bg-card'
          }`}
        >
          <Layers className="h-4 w-4 text-[#1d6f82]" />
          <span className="text-[11px] font-bold leading-tight">Log Bricks</span>
        </button>
        <button
          type="button"
          onClick={() => setOpenLogger(openLogger === 'clay' ? 'none' : 'clay')}
          className={`flex flex-col items-center gap-1 rounded-xl border p-3 text-center transition-all cursor-pointer ${
            openLogger === 'clay'
              ? 'border-[#1d6f82] bg-[#e4f3f6] text-[#132b3a] dark:bg-[#143444] dark:text-white'
              : 'border-border bg-white hover:border-[#1d6f82]/50 dark:bg-card'
          }`}
        >
          <Scale className="h-4 w-4 text-[#1d6f82]" />
          <span className="text-[11px] font-bold leading-tight">Log Clay RTP</span>
        </button>
        <button
          type="button"
          onClick={() => setOpenLogger(openLogger === 'kiln' ? 'none' : 'kiln')}
          className={`flex flex-col items-center gap-1 rounded-xl border p-3 text-center transition-all cursor-pointer ${
            openLogger === 'kiln'
              ? 'border-[#df583b] bg-[#fdece8] text-[#9b2f19] dark:bg-[#3a1d19] dark:text-white'
              : 'border-border bg-white hover:border-[#df583b]/50 dark:bg-card'
          }`}
        >
          <Flame className="h-4 w-4 text-[#df583b]" />
          <span className="text-[11px] font-bold leading-tight">Log Kiln Run</span>
        </button>
      </div>

      {/* Quick Brick Logger */}
      {openLogger === 'bricks' && (
        <Card className="border-[#1d6f82]/40">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold">Log Today&apos;s Brick Output</span>
              {brickDraft.restoredAt && (
                <Badge variant="amber" className="text-[10px]">
                  <CloudOff className="mr-1 h-3 w-3" /> Draft Saved
                </Badge>
              )}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitBrickMutation.mutate();
              }}
              className="grid grid-cols-2 gap-2.5"
            >
              <div>
                <Label className="text-[11px]">Date</Label>
                <Input
                  type="date"
                  value={brickDraft.draft.logDate}
                  onChange={(e) => brickDraft.updateDraft({ logDate: e.target.value })}
                />
              </div>
              <div>
                <Label className="text-[11px]">Newly Printed</Label>
                <Input
                  type="number"
                  min={0}
                  value={brickDraft.draft.newlyPrinted}
                  onChange={(e) =>
                    brickDraft.updateDraft({ newlyPrinted: Number(e.target.value) })
                  }
                />
              </div>
              <div>
                <Label className="text-[11px]">Loaded to Kiln</Label>
                <Input
                  type="number"
                  min={0}
                  value={brickDraft.draft.loadedToKiln}
                  onChange={(e) =>
                    brickDraft.updateDraft({ loadedToKiln: Number(e.target.value) })
                  }
                />
              </div>
              <div>
                <Label className="text-[11px]">Reclaimed</Label>
                <Input
                  type="number"
                  min={0}
                  value={brickDraft.draft.reclaimedNewlyPrinted}
                  onChange={(e) =>
                    brickDraft.updateDraft({ reclaimedNewlyPrinted: Number(e.target.value) })
                  }
                />
              </div>
              <div className="col-span-2">
                <Label className="text-[11px]">Downtime / Issue Tag</Label>
                <select
                  value={brickDraft.draft.downtimeTag}
                  onChange={(e) =>
                    brickDraft.updateDraft({
                      downtimeTag: e.target.value as FacilityDowntimeTag,
                    })
                  }
                  className="mt-1 flex h-9 w-full rounded-md border border-border bg-background px-2.5 text-xs"
                >
                  {Object.entries(DOWNTIME_TAG_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-span-2">
                <Label className="text-[11px]">Notes</Label>
                <Input
                  value={brickDraft.draft.remarks}
                  onChange={(e) => brickDraft.updateDraft({ remarks: e.target.value })}
                  placeholder="Pin issue, rain, brownout, or normal run..."
                />
              </div>
              <div className="col-span-2 flex justify-end gap-2">
                <Button type="button" size="sm" variant="ghost" onClick={() => setOpenLogger('none')}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={submitBrickMutation.isPending}>
                  {submitBrickMutation.isPending ? 'Saving...' : 'Save Brick Log'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Quick Clay RTP Logger */}
      {openLogger === 'clay' && (
        <Card className="border-[#1d6f82]/40">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold">Log Daily Clay &amp; RTP Mix (kg)</span>
              <span className="font-mono text-[10px] text-[#1d6f82]">8 kg/brick auto-link</span>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitClayMutation.mutate();
              }}
              className="grid grid-cols-2 gap-2.5"
            >
              <div>
                <Label className="text-[11px]">Date</Label>
                <Input
                  type="date"
                  value={clayDraft.draft.logDate}
                  onChange={(e) => clayDraft.updateDraft({ logDate: e.target.value })}
                />
              </div>
              <div>
                <Label className="text-[11px]">Soaked Clay (kg)</Label>
                <Input
                  type="number"
                  value={clayDraft.draft.soakedClayKg}
                  onChange={(e) => clayDraft.updateDraft({ soakedClayKg: Number(e.target.value) })}
                />
              </div>
              <div>
                <Label className="text-[11px]">Prepared RTP (kg)</Label>
                <Input
                  type="number"
                  value={clayDraft.draft.preparedRtpKg}
                  onChange={(e) => clayDraft.updateDraft({ preparedRtpKg: Number(e.target.value) })}
                />
              </div>
              <div>
                <Label className="text-[11px]">Reclaimed RTP (kg)</Label>
                <Input
                  type="number"
                  value={clayDraft.draft.reclaimedRtpKg}
                  onChange={(e) =>
                    clayDraft.updateDraft({ reclaimedRtpKg: Number(e.target.value) })
                  }
                />
              </div>
              <div className="col-span-2">
                <Label className="text-[11px]">Remarks</Label>
                <Input
                  value={clayDraft.draft.remarks}
                  onChange={(e) => clayDraft.updateDraft({ remarks: e.target.value })}
                  placeholder="Taguibo clay wet, hauling delay, mini bricks..."
                />
              </div>
              <div className="col-span-2 flex justify-end gap-2">
                <Button type="button" size="sm" variant="ghost" onClick={() => setOpenLogger('none')}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={submitClayMutation.isPending}>
                  {submitClayMutation.isPending ? 'Saving...' : 'Save Clay RTP Log'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Quick Kiln Firing Run Logger */}
      {openLogger === 'kiln' && (
        <Card className="border-[#df583b]/40">
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold">Log Kiln Unload → Auto QR Lot</span>
              <Badge variant="coral">1,040 °C / 13 hrs</Badge>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitKilnMutation.mutate();
              }}
              className="grid grid-cols-2 gap-2.5"
            >
              <div>
                <Label className="text-[11px]">Kiln</Label>
                <select
                  value={kilnDraft.draft.kilnType}
                  onChange={(e) => {
                    const next = e.target.value as KilnType;
                    kilnDraft.updateDraft({
                      kilnType: next,
                      bricksLoaded: next === 'CHINA_LARGE' ? 156 : 29,
                    });
                  }}
                  className="mt-1 flex h-9 w-full rounded-md border border-border bg-background px-2 text-xs"
                >
                  <option value="REYES_SMALL">Reyes Kiln (29–30)</option>
                  <option value="CHINA_LARGE">China Kiln (105–164)</option>
                </select>
              </div>
              <div>
                <Label className="text-[11px]">Bricks Loaded</Label>
                <Input
                  type="number"
                  min={1}
                  value={kilnDraft.draft.bricksLoaded}
                  onChange={(e) =>
                    kilnDraft.updateDraft({ bricksLoaded: Number(e.target.value) })
                  }
                />
              </div>
              <div>
                <Label className="text-[11px]">Hairline Cracks</Label>
                <Input
                  type="number"
                  min={0}
                  value={kilnDraft.draft.hairlineCracks}
                  onChange={(e) =>
                    kilnDraft.updateDraft({ hairlineCracks: Number(e.target.value) })
                  }
                />
              </div>
              <div>
                <Label className="text-[11px]">Major Cracks</Label>
                <Input
                  type="number"
                  min={0}
                  value={kilnDraft.draft.majorCracks}
                  onChange={(e) =>
                    kilnDraft.updateDraft({ majorCracks: Number(e.target.value) })
                  }
                />
              </div>
              <div className="col-span-2">
                <Label className="text-[11px]">Curve Notes</Label>
                <Input
                  value={kilnDraft.draft.firingCurveNotes}
                  onChange={(e) => kilnDraft.updateDraft({ firingCurveNotes: e.target.value })}
                  placeholder="13 hrs firing reached 1,040 deg. C..."
                />
              </div>
              <div className="col-span-2 flex justify-end gap-2">
                <Button type="button" size="sm" variant="ghost" onClick={() => setOpenLogger('none')}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={submitKilnMutation.isPending}>
                  {submitKilnMutation.isPending ? 'Generating QR...' : 'Log Kiln & Create QR'}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
