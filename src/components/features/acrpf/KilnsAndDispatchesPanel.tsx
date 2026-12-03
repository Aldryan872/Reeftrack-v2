'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Flame,
  MapPin,
  PackageCheck,
  Plus,
  QrCode,
  RotateCcw,
  Ship,
  Wrench,
} from 'lucide-react';
import { toast } from 'sonner';
import type { BrickDispatchType, KilnType } from '@prisma/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Label } from '@/components/ui/input';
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

const DISPATCH_TYPE_LABELS: Record<BrickDispatchType, string> = {
  PUJADA_DEPLOYMENT: 'Pujada Bay Reef Deployment',
  EXTERNAL_SHIPMENT: 'External Shipment',
  EXHIBIT_DISPLAY: 'Research Exhibit / Display',
  POROSITY_TESTING: 'Porosity / Lab Testing',
  SAMPLED_DESTROYED: 'Sampled / Destroyed',
  UNRETURNED_OTHER: 'Unreturned / Other',
};

export function KilnsAndDispatchesPanel({
  readOnly = false,
  onInspectBatch,
  onOpenQr,
}: {
  readOnly?: boolean;
  onInspectBatch?: (batchCode: string) => void;
  onOpenQr?: (batchCode: string) => void;
}) {
  const queryClient = useQueryClient();
  const [subTab, setSubTab] = useState('kilns');

  // Log Kiln Firing Run Form
  const [showKilnForm, setShowKilnForm] = useState(false);
  const [sikaTargetRun, setSikaTargetRun] = useState<{
    id: string;
    firingCode: string;
    goodBricks: number;
    current: number;
  } | null>(null);
  const [sikaDraftCount, setSikaDraftCount] = useState('0');
  const [firingDate, setFiringDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [kilnType, setKilnType] = useState<KilnType>('CHINA_LARGE');
  const [bricksLoaded, setBricksLoaded] = useState(156);
  const [hairlineCracks, setHairlineCracks] = useState(0);
  const [majorCracks, setMajorCracks] = useState(0);
  const [overBurntCount, setOverBurntCount] = useState(0);
  const [accidentalDamage, setAccidentalDamage] = useState(0);
  const [peakTempC, setPeakTempC] = useState(1040);
  const [firingHours, setFiringHours] = useState(13);
  const [sikaCount, setSikaCount] = useState(0);
  const [kilnNotes, setKilnNotes] = useState('');
  const [autoCreateQr, setAutoCreateQr] = useState(true);

  // Record Dispatch Form
  const [showDispatchForm, setShowDispatchForm] = useState(false);
  const [dispatchDate, setDispatchDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dispatchType, setDispatchType] = useState<BrickDispatchType>('PUJADA_DEPLOYMENT');
  const [destinationName, setDestinationName] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [quantityOut, setQuantityOut] = useState(30);
  const [sikaUsed, setSikaUsed] = useState(0);
  const [dispatchRemarks, setDispatchRemarks] = useState('');
  const [selectedBatchId, setSelectedBatchId] = useState('');
  const [lat, setLat] = useState('6.9124');
  const [lng, setLng] = useState('126.2248');

  // Exhibit Return Reconciliation State
  const [reconcileId, setReconcileId] = useState<string | null>(null);
  const [retQty, setRetQty] = useState(0);
  const [retBroken, setRetBroken] = useState(0);
  const [retRetained, setRetRetained] = useState(0);
  const [retDate, setRetDate] = useState(() => new Date().toISOString().slice(0, 10));

  const kilnsQuery = useQuery({
    queryKey: ['acrpf-kiln-runs'],
    queryFn: async () => (await fetch('/api/acrpf/kiln-runs')).json(),
  });

  const dispatchesQuery = useQuery({
    queryKey: ['acrpf-dispatches'],
    queryFn: async () => (await fetch('/api/acrpf/dispatches')).json(),
  });

  const createKilnMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/acrpf/kiln-runs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firingDate,
          kilnType,
          bricksLoaded,
          hairlineCracks,
          majorCracks,
          overBurntCount,
          accidentalDamage,
          peakTempC,
          firingHours,
          sikaPreFilledCount: sikaCount,
          firingCurveNotes: kilnNotes,
          autoCreateQrBatch: autoCreateQr,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to log kiln run');
      return data;
    },
    onSuccess: (data) => {
      toast.success(
        `Logged ${data.run.firingCode} (${data.run.goodBricks}/${data.run.bricksLoaded} good)${data.batch ? ' + QR Batch generated!' : ''}`
      );
      setShowKilnForm(false);
      setKilnNotes('');
      queryClient.invalidateQueries({ queryKey: ['acrpf-kiln-runs'] });
      queryClient.invalidateQueries({ queryKey: ['batches'] });
      queryClient.invalidateQueries({ queryKey: ['acrpf-analytics'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updateSikaMutation = useMutation({
    mutationFn: async ({ id, sikaPreFilledCount }: { id: string; sikaPreFilledCount: number }) => {
      const res = await fetch(`/api/acrpf/kiln-runs/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sikaPreFilledCount }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update Sika count');
      return data;
    },
    onSuccess: () => {
      toast.success('Updated Sika infill readiness count & synced QR batch.');
      queryClient.invalidateQueries({ queryKey: ['acrpf-kiln-runs'] });
      queryClient.invalidateQueries({ queryKey: ['batches'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const createDispatchMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/acrpf/dispatches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dispatchDate,
          dispatchType,
          destinationName,
          recipientName,
          quantityOut,
          sikaPreFilledUsed: sikaUsed,
          remarks: dispatchRemarks,
          batchId: selectedBatchId || null,
          latitude:
            dispatchType === 'PUJADA_DEPLOYMENT' && selectedBatchId && lat ? Number(lat) : null,
          longitude:
            dispatchType === 'PUJADA_DEPLOYMENT' && selectedBatchId && lng ? Number(lng) : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to record dispatch');
      return data;
    },
    onSuccess: () => {
      toast.success('Brick dispatch recorded!');
      setShowDispatchForm(false);
      setDestinationName('');
      setDispatchRemarks('');
      queryClient.invalidateQueries({ queryKey: ['acrpf-dispatches'] });
      queryClient.invalidateQueries({ queryKey: ['deployments'] });
      queryClient.invalidateQueries({ queryKey: ['batches'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const reconcileReturnMutation = useMutation({
    mutationFn: async () => {
      if (!reconcileId) return;
      const res = await fetch(`/api/acrpf/dispatches/${reconcileId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quantityReturned: retQty,
          damagedOnReturn: retBroken,
          retainedByRecipient: retRetained,
          returnDate: retDate,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to reconcile return');
      return data;
    },
    onSuccess: () => {
      toast.success('Exhibit return & breakage reconciled!');
      setReconcileId(null);
      queryClient.invalidateQueries({ queryKey: ['acrpf-dispatches'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const runs = useMemo(() => kilnsQuery.data?.runs ?? [], [kilnsQuery.data]);
  const comp = kilnsQuery.data?.comparison;
  const dispatches = useMemo(() => dispatchesQuery.data?.dispatches ?? [], [dispatchesQuery.data]);
  const linkedBatches = useMemo(
    () =>
      runs
        .filter((r: { batch?: { id: string; batchCode: string } | null }) => Boolean(r.batch))
        .map((r: { batch: { id: string; batchCode: string } }) => r.batch),
    [runs]
  );

  const computedGoodPreview = Math.max(
    0,
    bricksLoaded - (hairlineCracks + majorCracks + overBurntCount + accidentalDamage)
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-extrabold text-foreground">
          Kiln Firing Lots (Reyes &amp; China) &amp; Fired Stock Dispatches
        </h2>
        <p className="text-xs text-muted-foreground">
          Unified Kiln-to-QR lot traceability: every firing run records curve performance, defect breakdown, Sika-infill readiness, and downstream reef or exhibit dispatches.
        </p>
      </div>

      {/* Side-by-Side Kiln Performance Comparison */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {[
          {
            title: 'Reyes Kiln (Small · 29–30 Cap)',
            accent: 'border-l-4 border-l-[#1d6f82]',
            badge: 'teal' as const,
            data: comp?.REYES_SMALL,
          },
          {
            title: 'China Kiln (Large · 105–164 Cap · 1,040 °C / 13 hr)',
            accent: 'border-l-4 border-l-[#df583b]',
            badge: 'coral' as const,
            data: comp?.CHINA_LARGE,
          },
        ].map((k) => (
          <Card key={k.title} className={k.accent}>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Flame className="h-4 w-4 text-[#df583b]" />
                  {k.title}
                </CardTitle>
                <Badge variant={k.badge}>{k.data?.runs ?? 0} Runs</Badge>
              </div>
            </CardHeader>
            <CardContent className="grid grid-cols-4 gap-2 pt-1">
              <div>
                <p className="text-[10px] uppercase text-muted-foreground">Fired</p>
                <p className="font-mono text-lg font-extrabold">{k.data?.totalLoaded ?? 0}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-muted-foreground">Good Yield</p>
                <p className="font-mono text-lg font-extrabold text-emerald-700 dark:text-emerald-400">
                  {k.data?.yieldPct ?? 0}%
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-muted-foreground">Defect Rate</p>
                <p className="font-mono text-lg font-extrabold text-[#df583b]">
                  {k.data?.defectRatePct ?? 0}%
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-muted-foreground">Avg Load</p>
                <p className="font-mono text-lg font-extrabold">{k.data?.avgLoadPerRun ?? 0}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs value={subTab} onValueChange={setSubTab}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <TabsList>
            <TabsTrigger value="kilns">
              <Flame className="mr-1.5 h-3.5 w-3.5" /> Kiln Firing Lots ({runs.length})
            </TabsTrigger>
            <TabsTrigger value="dispatches">
              <Ship className="mr-1.5 h-3.5 w-3.5" /> Dispatches &amp; Returns ({dispatches.length})
            </TabsTrigger>
          </TabsList>

          {!readOnly && subTab === 'kilns' && (
            <Button size="sm" onClick={() => setShowKilnForm((v) => !v)}>
              <Plus className="h-3.5 w-3.5" /> {showKilnForm ? 'Hide Form' : 'Log Kiln Firing Run'}
            </Button>
          )}
          {!readOnly && subTab === 'dispatches' && (
            <Button size="sm" onClick={() => setShowDispatchForm((v) => !v)}>
              <Plus className="h-3.5 w-3.5" /> {showDispatchForm ? 'Hide Form' : 'Record Dispatch'}
            </Button>
          )}
        </div>

        {/* KILN FIRING RUNS TAB */}
        <TabsContent value="kilns" className="space-y-4 pt-2">
          {showKilnForm && !readOnly && (
            <Card className="border-[#df583b]/35 bg-[#fff8f6] dark:bg-[#231412]/40">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Log Reyes or China Kiln Firing Run</CardTitle>
                <CardDescription>
                  Automatically creates a QR-tracked Batch (RT-REYES / RT-CHINA) using the 67/3.9/3.9/25.2 ACRPF profile.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    createKilnMutation.mutate();
                  }}
                  className="grid grid-cols-2 gap-3 sm:grid-cols-4"
                >
                  <div>
                    <Label className="text-[11px]">Firing Date</Label>
                    <Input
                      type="date"
                      value={firingDate}
                      onChange={(e) => setFiringDate(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <Label className="text-[11px]">Kiln Unit</Label>
                    <select
                      value={kilnType}
                      onChange={(e) => {
                        const next = e.target.value as KilnType;
                        setKilnType(next);
                        setBricksLoaded(next === 'CHINA_LARGE' ? 156 : 29);
                      }}
                      className="mt-1 flex h-9 w-full rounded-md border border-border bg-background px-3 text-xs"
                    >
                      <option value="CHINA_LARGE">China Kiln (Large · 105–164)</option>
                      <option value="REYES_SMALL">Reyes Kiln (Small · 29–30)</option>
                    </select>
                  </div>
                  <div>
                    <Label className="text-[11px]">Bricks Loaded</Label>
                    <Input
                      type="number"
                      min={1}
                      max={500}
                      value={bricksLoaded}
                      onChange={(e) => setBricksLoaded(Number(e.target.value))}
                    />
                  </div>
                  <div>
                    <Label className="text-[11px]">Peak Temp (°C) / Hours</Label>
                    <div className="flex gap-1.5">
                      <Input
                        type="number"
                        value={peakTempC}
                        onChange={(e) => setPeakTempC(Number(e.target.value))}
                      />
                      <Input
                        type="number"
                        step="0.5"
                        value={firingHours}
                        onChange={(e) => setFiringHours(Number(e.target.value))}
                      />
                    </div>
                  </div>
                  <div>
                    <Label className="text-[11px]">Hairline Cracks</Label>
                    <Input
                      type="number"
                      min={0}
                      value={hairlineCracks}
                      onChange={(e) => setHairlineCracks(Number(e.target.value))}
                    />
                  </div>
                  <div>
                    <Label className="text-[11px]">Major Cracks</Label>
                    <Input
                      type="number"
                      min={0}
                      value={majorCracks}
                      onChange={(e) => setMajorCracks(Number(e.target.value))}
                    />
                  </div>
                  <div>
                    <Label className="text-[11px]">Over-Burnt / Accidental</Label>
                    <div className="flex gap-1.5">
                      <Input
                        type="number"
                        min={0}
                        value={overBurntCount}
                        onChange={(e) => setOverBurntCount(Number(e.target.value))}
                        placeholder="Over"
                      />
                      <Input
                        type="number"
                        min={0}
                        value={accidentalDamage}
                        onChange={(e) => setAccidentalDamage(Number(e.target.value))}
                        placeholder="Acc."
                      />
                    </div>
                  </div>
                  <div>
                    <Label className="text-[11px]">Sika Pre-Filled Ready</Label>
                    <Input
                      type="number"
                      min={0}
                      value={sikaCount}
                      onChange={(e) => setSikaCount(Number(e.target.value))}
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-3">
                    <Label className="text-[11px]">Firing Curve &amp; Unload Notes</Label>
                    <Input
                      value={kilnNotes}
                      onChange={(e) => setKilnNotes(e.target.value)}
                      placeholder="e.g., 13 hrs firing reached 1,040 °C, dual-kiln schedule..."
                    />
                  </div>
                  <div className="flex items-end">
                    <label className="flex items-center gap-2 text-xs font-medium cursor-pointer pb-2">
                      <input
                        type="checkbox"
                        checked={autoCreateQr}
                        onChange={(e) => setAutoCreateQr(e.target.checked)}
                        className="h-4 w-4 accent-[#1d6f82]"
                      />
                      Auto-create QR Batch
                    </label>
                  </div>
                  <div className="col-span-2 sm:col-span-4 flex items-center justify-between pt-1">
                    <span className="font-mono text-xs">
                      Computed Usable Good Bricks:{' '}
                      <strong className="text-emerald-700 dark:text-emerald-400">
                        {computedGoodPreview} / {bricksLoaded} (
                        {Math.round((computedGoodPreview / Math.max(1, bricksLoaded)) * 100)}%)
                      </strong>
                    </span>
                    <Button type="submit" size="sm" disabled={createKilnMutation.isPending}>
                      {createKilnMutation.isPending ? 'Logging Run...' : 'Log Firing Run & QR Lot'}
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
                    <th className="px-3 py-2.5">Firing Lot</th>
                    <th className="px-2.5 py-2.5">Date</th>
                    <th className="px-2.5 py-2.5">Kiln</th>
                    <th className="px-2.5 py-2.5 text-right">Loaded</th>
                    <th className="px-2.5 py-2.5 text-right">Good</th>
                    <th className="px-2.5 py-2.5 text-right">Cracks / Dmg</th>
                    <th className="px-2.5 py-2.5 text-right">Curve</th>
                    <th className="px-2.5 py-2.5 text-right">Sika Ready</th>
                    <th className="px-3 py-2.5 text-right">QR Lot Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {runs.map(
                    (r: {
                      id: string;
                      firingCode: string;
                      firingDate: string;
                      kilnType: KilnType;
                      bricksLoaded: number;
                      goodBricks: number;
                      hairlineCracks: number;
                      majorCracks: number;
                      overBurntCount: number;
                      accidentalDamage: number;
                      peakTempC: number;
                      firingHours: number;
                      sikaPreFilledCount: number;
                      firingCurveNotes: string | null;
                      batch?: { id: string; batchCode: string; status: string } | null;
                    }) => {
                      const totalDef =
                        r.hairlineCracks +
                        r.majorCracks +
                        r.overBurntCount +
                        r.accidentalDamage;
                      const yieldPct = Math.round(
                        (r.goodBricks / Math.max(1, r.bricksLoaded)) * 100
                      );
                      return (
                        <tr key={r.id} className="hover:bg-muted/25">
                          <td className="px-3 py-2.5 font-mono font-bold text-[#132b3a] dark:text-white whitespace-nowrap">
                            {r.firingCode}
                          </td>
                          <td className="px-2.5 py-2.5 font-mono whitespace-nowrap">
                            {String(r.firingDate).slice(0, 10)}
                          </td>
                          <td className="px-2.5 py-2.5">
                            <Badge variant={r.kilnType === 'CHINA_LARGE' ? 'coral' : 'teal'}>
                              {r.kilnType === 'CHINA_LARGE' ? 'China Kiln' : 'Reyes Kiln'}
                            </Badge>
                          </td>
                          <td className="px-2.5 py-2.5 text-right font-mono tabular-nums">
                            {r.bricksLoaded}
                          </td>
                          <td className="px-2.5 py-2.5 text-right font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                            {r.goodBricks}{' '}
                            <span className="text-[10px] text-muted-foreground">({yieldPct}%)</span>
                          </td>
                          <td className="px-2.5 py-2.5 text-right font-mono tabular-nums">
                            {totalDef > 0 ? (
                              <span className="text-[#df583b] font-semibold">
                                {totalDef} ({r.hairlineCracks}H/{r.majorCracks}M/{r.accidentalDamage}A)
                              </span>
                            ) : (
                              <span className="text-emerald-600">0</span>
                            )}
                          </td>
                          <td className="px-2.5 py-2.5 text-right font-mono text-[11px] whitespace-nowrap">
                            {r.peakTempC}°C / {r.firingHours}h
                          </td>
                          <td className="px-2.5 py-2.5 text-right font-mono">
                            <div className="inline-flex items-center gap-1">
                              <span>{r.sikaPreFilledCount}</span>
                              {!readOnly && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSikaTargetRun({
                                      id: r.id,
                                      firingCode: r.firingCode,
                                      goodBricks: r.goodBricks,
                                      current: r.sikaPreFilledCount,
                                    });
                                    setSikaDraftCount(String(r.sikaPreFilledCount));
                                  }}
                                  className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-[#1d6f82] cursor-pointer"
                                  title="Update Sika pre-filled count"
                                  aria-label={`Update Sika pre-filled count for ${r.firingCode}`}
                                >
                                  <Wrench className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            {r.batch ? (
                              <div className="inline-flex items-center gap-1">
                                {onOpenQr && (
                                  <Button
                                    size="sm"
                                    variant="soft"
                                    className="h-7 px-2 text-[11px]"
                                    onClick={() => onOpenQr(r.batch!.batchCode)}
                                  >
                                    <QrCode className="h-3 w-3" /> QR
                                  </Button>
                                )}
                                {onInspectBatch && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="h-7 px-2 text-[11px]"
                                    onClick={() => onInspectBatch(r.batch!.batchCode)}
                                  >
                                    Passport
                                  </Button>
                                )}
                              </div>
                            ) : (
                              <span className="text-[10px] text-muted-foreground">Historical Lot</span>
                            )}
                          </td>
                        </tr>
                      );
                    }
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* DISPATCHES & EXHIBIT RETURNS TAB */}
        <TabsContent value="dispatches" className="space-y-4 pt-2">
          {showDispatchForm && !readOnly && (
            <Card className="border-[#1d6f82]/40 bg-[#f6fbfc] dark:bg-[#102533]">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Record Fired Brick Dispatch / Deployment</CardTitle>
                <CardDescription>
                  Allocate usable fired stock to Pujada Bay GPS reefs, Cebu/external shipments, Davao exhibits, or porosity lab testing.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    createDispatchMutation.mutate();
                  }}
                  className="grid grid-cols-2 gap-3 sm:grid-cols-4"
                >
                  <div>
                    <Label className="text-[11px]">Dispatch Date</Label>
                    <Input
                      type="date"
                      value={dispatchDate}
                      onChange={(e) => setDispatchDate(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <Label className="text-[11px]">Dispatch Category</Label>
                    <select
                      value={dispatchType}
                      onChange={(e) => setDispatchType(e.target.value as BrickDispatchType)}
                      className="mt-1 flex h-9 w-full rounded-md border border-border bg-background px-2.5 text-xs"
                    >
                      {Object.entries(DISPATCH_TYPE_LABELS).map(([k, lbl]) => (
                        <option key={k} value={k}>
                          {lbl}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Label className="text-[11px]">Destination / Site</Label>
                    <Input
                      required
                      value={destinationName}
                      onChange={(e) => setDestinationName(e.target.value)}
                      placeholder="e.g., Pujada Bay Manguihay / Cebu"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px]">Recipient / Team</Label>
                    <Input
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      placeholder="e.g., RIC-XI / Abby"
                    />
                  </div>
                  <div>
                    <Label className="text-[11px]">Quantity Out</Label>
                    <Input
                      type="number"
                      min={1}
                      value={quantityOut}
                      onChange={(e) => setQuantityOut(Number(e.target.value))}
                    />
                  </div>
                  <div>
                    <Label className="text-[11px]">Sika Pre-Filled Used</Label>
                    <Input
                      type="number"
                      min={0}
                      value={sikaUsed}
                      onChange={(e) => setSikaUsed(Number(e.target.value))}
                    />
                  </div>
                  <div className="col-span-2">
                    <Label className="text-[11px]">Source QR Kiln Lot (Optional)</Label>
                    <select
                      value={selectedBatchId}
                      onChange={(e) => setSelectedBatchId(e.target.value)}
                      className="mt-1 flex h-9 w-full rounded-md border border-border bg-background px-2.5 text-xs"
                    >
                      <option value="">General Usable Fired Stock Pool</option>
                      {linkedBatches.map((b: { id: string; batchCode: string }) => (
                        <option key={b.id} value={b.id}>
                          {b.batchCode}
                        </option>
                      ))}
                    </select>
                  </div>
                  {dispatchType === 'PUJADA_DEPLOYMENT' && selectedBatchId && (
                    <>
                      <div>
                        <Label className="text-[11px]">GPS Latitude (GIS Pin)</Label>
                        <Input value={lat} onChange={(e) => setLat(e.target.value)} />
                      </div>
                      <div>
                        <Label className="text-[11px]">GPS Longitude (GIS Pin)</Label>
                        <Input value={lng} onChange={(e) => setLng(e.target.value)} />
                      </div>
                    </>
                  )}
                  <div className="col-span-2 sm:col-span-3">
                    <Label className="text-[11px]">Dispatch Remarks</Label>
                    <Input
                      value={dispatchRemarks}
                      onChange={(e) => setDispatchRemarks(e.target.value)}
                      placeholder="Transport vehicle, boat crew, or exhibit reference..."
                    />
                  </div>
                  <div className="flex items-end">
                    <Button type="submit" size="sm" className="w-full" disabled={createDispatchMutation.isPending}>
                      <PackageCheck className="h-3.5 w-3.5" /> Save Dispatch
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {reconcileId && !readOnly && (
            <Card className="border-amber-500/40 bg-amber-50/60 dark:bg-amber-950/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Reconcile Returned / Unloading Damaged Bricks</CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    reconcileReturnMutation.mutate();
                  }}
                  className="grid grid-cols-2 gap-3 sm:grid-cols-5"
                >
                  <div>
                    <Label className="text-[11px]">Return Date</Label>
                    <Input type="date" value={retDate} onChange={(e) => setRetDate(e.target.value)} />
                  </div>
                  <div>
                    <Label className="text-[11px]">Returned Count</Label>
                    <Input type="number" min={0} value={retQty} onChange={(e) => setRetQty(Number(e.target.value))} />
                  </div>
                  <div>
                    <Label className="text-[11px]">Broken Unloading</Label>
                    <Input type="number" min={0} value={retBroken} onChange={(e) => setRetBroken(Number(e.target.value))} />
                  </div>
                  <div>
                    <Label className="text-[11px]">Retained by Partner</Label>
                    <Input type="number" min={0} value={retRetained} onChange={(e) => setRetRetained(Number(e.target.value))} />
                  </div>
                  <div className="flex items-end gap-1.5">
                    <Button type="submit" size="sm">Save</Button>
                    <Button type="button" size="sm" variant="ghost" onClick={() => setReconcileId(null)}>Cancel</Button>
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
                    <th className="px-2.5 py-2.5">Category</th>
                    <th className="px-2.5 py-2.5">Destination &amp; Recipient</th>
                    <th className="px-2.5 py-2.5 text-right">Qty Out</th>
                    <th className="px-2.5 py-2.5 text-right">Sika</th>
                    <th className="px-2.5 py-2.5 text-right">Returned / Broken</th>
                    <th className="px-2.5 py-2.5">QR / GIS Link</th>
                    {!readOnly && <th className="px-3 py-2.5 text-right">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {dispatches.map(
                    (d: {
                      id: string;
                      dispatchDate: string;
                      dispatchType: BrickDispatchType;
                      destinationName: string;
                      recipientName: string | null;
                      quantityOut: number;
                      sikaPreFilledUsed: number;
                      quantityReturned: number;
                      damagedOnReturn: number;
                      retainedByRecipient: number;
                      remarks: string | null;
                      batch?: { batchCode: string } | null;
                      deployment?: { siteName: string } | null;
                    }) => (
                      <tr key={d.id} className="hover:bg-muted/25">
                        <td className="px-3 py-2.5 font-mono whitespace-nowrap">
                          {String(d.dispatchDate).slice(0, 10)}
                        </td>
                        <td className="px-2.5 py-2.5">
                          <Badge
                            variant={
                              d.dispatchType === 'PUJADA_DEPLOYMENT'
                                ? 'emerald'
                                : d.dispatchType === 'EXHIBIT_DISPLAY'
                                  ? 'amber'
                                  : 'teal'
                            }
                          >
                            {DISPATCH_TYPE_LABELS[d.dispatchType]}
                          </Badge>
                        </td>
                        <td className="px-2.5 py-2.5">
                          <div className="font-semibold text-foreground">{d.destinationName}</div>
                          <div className="text-[10px] text-muted-foreground">
                            {d.recipientName || 'ACRPF'} {d.remarks ? `· ${d.remarks}` : ''}
                          </div>
                        </td>
                        <td className="px-2.5 py-2.5 text-right font-mono font-extrabold">
                          {d.quantityOut}
                        </td>
                        <td className="px-2.5 py-2.5 text-right font-mono">
                          {d.sikaPreFilledUsed}
                        </td>
                        <td className="px-2.5 py-2.5 text-right font-mono text-[11px]">
                          {d.quantityReturned > 0 || d.retainedByRecipient > 0 ? (
                            <span>
                              {d.quantityReturned} ret /{' '}
                              <span className="text-[#df583b]">{d.damagedOnReturn} brk</span> /{' '}
                              {d.retainedByRecipient} kept
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-2.5 py-2.5 whitespace-nowrap">
                          {d.deployment ? (
                            <Badge variant="teal">
                              <MapPin className="mr-1 h-3 w-3" /> GIS Linked
                            </Badge>
                          ) : d.batch ? (
                            <Badge variant="outline">{d.batch.batchCode}</Badge>
                          ) : (
                            <span className="text-[10px] text-muted-foreground">Pool Stock</span>
                          )}
                        </td>
                        {!readOnly && (
                          <td className="px-3 py-2.5 text-right">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-[11px]"
                              onClick={() => {
                                setReconcileId(d.id);
                                setRetQty(d.quantityReturned);
                                setRetBroken(d.damagedOnReturn);
                                setRetRetained(d.retainedByRecipient);
                              }}
                            >
                              <RotateCcw className="h-3 w-3" /> Return
                            </Button>
                          </td>
                        )}
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Accessible Dialog for updating Sika infill count (replaces window.prompt) */}
      <Dialog
        open={Boolean(sikaTargetRun)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setSikaTargetRun(null);
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Update Sika Infill Pre-Filled Count</DialogTitle>
            <DialogDescription>
              {sikaTargetRun
                ? `Enter pre-filled Sika brick units ready for deployment on ${sikaTargetRun.firingCode} (usable fired yield: ${sikaTargetRun.goodBricks}).`
                : ''}
            </DialogDescription>
          </DialogHeader>
          {sikaTargetRun && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsedNum = Number(sikaDraftCount);
                if (!Number.isFinite(parsedNum) || parsedNum < 0) {
                  toast.error('Enter a valid non-negative integer.');
                  return;
                }
                updateSikaMutation.mutate(
                  {
                    id: sikaTargetRun.id,
                    sikaPreFilledCount: Math.max(0, Math.round(parsedNum)),
                  },
                  {
                    onSuccess: () => setSikaTargetRun(null),
                  }
                );
              }}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <Label htmlFor="sika-prefilled-input">Pre-Filled Units</Label>
                <Input
                  id="sika-prefilled-input"
                  type="number"
                  min={0}
                  max={sikaTargetRun.goodBricks}
                  value={sikaDraftCount}
                  onChange={(e) => setSikaDraftCount(e.target.value)}
                  required
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSikaTargetRun(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={updateSikaMutation.isPending}>
                  {updateSikaMutation.isPending ? 'Saving...' : 'Save Count'}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
