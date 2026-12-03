'use client';

import React, { useMemo, useState } from 'react';
import {
  CircleMarker,
  MapContainer,
  Polygon,
  Popup,
  TileLayer,
  useMapEvents,
} from 'react-leaflet';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Crosshair,
  Download,
  ExternalLink,
  Layers,
  MapPin,
  Plus,
  Search,
} from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label, Textarea } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/primitives';
import { formatShortDate } from '@/lib/utils';
import { apiFetchJson } from '@/lib/api-client';
import { useOfflineDraft } from '@/hooks/useOfflineDraft';

// Pujada Bay Protected Landscape & Seascape (approximate MPA boundary polygon around Mati City, Davao Oriental)
const PUJADA_BAY_MPA_POLYGON: [number, number][] = [
  [6.968, 126.185],
  [6.962, 126.255],
  [6.935, 126.305],
  [6.835, 126.312],
  [6.828, 126.245],
  [6.885, 126.192],
];

const MATI_CENTER: [number, number] = [6.912, 126.245];

export interface GisDeploymentItem {
  id: string;
  siteName: string;
  municipality: string;
  latitude: number;
  longitude: number;
  gpsAccuracyMeters: number | null;
  waterDepthMeters: number | null;
  unitsDeployed: number;
  deploymentDate: string;
  notes: string | null;
  batch: {
    id: string;
    batchCode: string;
    title: string;
    profileKey: string;
    status: string;
    latestMixScore: number;
    mixSummaryText: string;
  };
  monitoringLogs: {
    id: string;
    monitoringDate: string;
    reefHealthStatus: string;
    structuralCondition: string;
    coralRecruitCount: number;
    avgCoralGrowthCm: number;
    biocolonizationPercent: number;
    fieldNotes: string;
  }[];
  regulatoryAudits: {
    id: string;
    attestationStatus: string;
    remarks: string;
  }[];
}

function MapClickPinHelper({
  enabled,
  onPick,
}: {
  enabled: boolean;
  onPick: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(e) {
      if (enabled) {
        onPick(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
      }
    },
  });
  return null;
}

export default function DeploymentGisMapInner({
  canRecordDeployment = false,
  accentTone = 'teal',
  onOpenBatch,
}: {
  canRecordDeployment?: boolean;
  accentTone?: 'teal' | 'coral';
  onOpenBatch?: (batchCode: string) => void;
}) {
  const queryClient = useQueryClient();
  const [baseLayer, setBaseLayer] = useState<'satellite' | 'terrain'>('satellite');
  const [showBoundary, setShowBoundary] = useState(true);
  const [search, setSearch] = useState('');
  const [healthFilter, setHealthFilter] = useState('ALL');
  const [profileFilter, setProfileFilter] = useState('ALL');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [zoom] = useState(11);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [pickMode, setPickMode] = useState(false);

  // Add Deployment Form State with Coastal Offline Draft Auto-Save
  const {
    draft: depDraft,
    updateDraft: updateDepDraft,
    clearDraft: clearDepDraft,
    restoredAt: depRestoredAt,
  } = useOfflineDraft('reeftrack_offline_deployment_draft_v1', {
    batchId: '',
    siteName: '',
    municipality: 'City of Mati',
    latitude: '6.9124',
    longitude: '126.2248',
    waterDepthMeters: '9.0',
    unitsDeployed: '6',
    deploymentDate: new Date().toISOString().slice(0, 10),
    notes: '',
  });
  const [gpsStatus, setGpsStatus] = useState<string | null>(null);

  const batchId = depDraft.batchId;
  const siteName = depDraft.siteName;
  const municipality = depDraft.municipality;
  const latitude = depDraft.latitude;
  const longitude = depDraft.longitude;
  const waterDepthMeters = depDraft.waterDepthMeters;
  const unitsDeployed = depDraft.unitsDeployed;
  const deploymentDate = depDraft.deploymentDate;
  const notes = depDraft.notes;

  const setBatchId = (v: string) => updateDepDraft({ batchId: v });
  const setSiteName = (v: string) => updateDepDraft({ siteName: v });
  const setMunicipality = (v: string) => updateDepDraft({ municipality: v });
  const setLatitude = (v: string) => updateDepDraft({ latitude: v });
  const setLongitude = (v: string) => updateDepDraft({ longitude: v });
  const setWaterDepthMeters = (v: string) => updateDepDraft({ waterDepthMeters: v });
  const setUnitsDeployed = (v: string) => updateDepDraft({ unitsDeployed: v });
  const setDeploymentDate = (v: string) => updateDepDraft({ deploymentDate: v });
  const setNotes = (v: string) => updateDepDraft({ notes: v });

  const deploymentsQuery = useQuery({
    queryKey: ['deployments'],
    queryFn: () => apiFetchJson<{ deployments?: GisDeploymentItem[] }>('/api/deployments'),
  });

  const batchesQuery = useQuery({
    queryKey: ['batches'],
    enabled: canRecordDeployment,
    queryFn: () =>
      apiFetchJson<{
        batches?: { id: string; batchCode: string; title: string; status: string; totalUnits: number; deployedUnits: number }[];
      }>('/api/batches'),
  });

  const deployableBatches = useMemo(() => {
    const all = batchesQuery.data?.batches ?? [];
    return all.filter(
      (b: { status: string; totalUnits: number; deployedUnits: number }) =>
        (b.status === 'VALIDATED_READY' || b.status === 'PARTIALLY_DEPLOYED') &&
        b.totalUnits > b.deployedUnits
    );
  }, [batchesQuery.data]);

  const deployments: GisDeploymentItem[] = useMemo(() => {
    let list: GisDeploymentItem[] = deploymentsQuery.data?.deployments ?? [];
    if (profileFilter !== 'ALL') {
      list = list.filter((d) => d.batch.profileKey === profileFilter);
    }
    if (healthFilter !== 'ALL') {
      list = list.filter(
        (d) => (d.monitoringLogs[0]?.reefHealthStatus ?? 'NONE') === healthFilter
      );
    }
    if (!search.trim()) return list;
    const q = search.toLowerCase();
    return list.filter(
      (d) =>
        d.siteName.toLowerCase().includes(q) ||
        d.municipality.toLowerCase().includes(q) ||
        d.batch.batchCode.toLowerCase().includes(q)
    );
  }, [deploymentsQuery.data, search, healthFilter, profileFilter]);

  const selectedDeployment =
    deployments.find((d) => d.id === selectedId) ?? deployments[0] ?? null;

  const totalUnitsOnMap = deployments.reduce((acc, d) => acc + d.unitsDeployed, 0);
  const municipalitiesCount = new Set(deployments.map((d) => d.municipality)).size;

  const createDeploymentMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/deployments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          batchId,
          siteName,
          municipality,
          latitude: Number(latitude),
          longitude: Number(longitude),
          waterDepthMeters: waterDepthMeters ? Number(waterDepthMeters) : undefined,
          unitsDeployed: Number(unitsDeployed),
          deploymentDate,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to record deployment');
      return data;
    },
    onSuccess: (data) => {
      toast.success(
        `GPS deployment logged at ${data.deployment.siteName} (${data.deployment.unitsDeployed} units)!`
      );
      setAddModalOpen(false);
      setPickMode(false);
      clearDepDraft();
      queryClient.invalidateQueries({ queryKey: ['deployments'] });
      queryClient.invalidateQueries({ queryKey: ['batches'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const handleFetchBrowserGps = () => {
    if (!navigator.geolocation) {
      toast.error('Browser Geolocation is not supported on this device.');
      return;
    }
    setGpsStatus('Acquiring GPS lock...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(pos.coords.latitude.toFixed(6));
        setLongitude(pos.coords.longitude.toFixed(6));
        setGpsStatus(`GPS locked (±${Math.round(pos.coords.accuracy)} m)`);
        toast.success('Current GPS coordinates fetched!');
      },
      (err) => {
        setGpsStatus(null);
        toast.error(
          `GPS fetch unavailable (${err.message}). Click the map or enter Lat/Lng manually.`
        );
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleExportSiteJson = () => {
    const blob = new Blob([JSON.stringify(deployments, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pujada-bay-deployments-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const markerColor = (health?: string) => {
    if (health === 'EXCELLENT') return '#10b981';
    if (health === 'GOOD') return '#1d6f82';
    if (health === 'FAIR') return '#f59e0b';
    if (health === 'DEGRADED') return '#df583b';
    return '#38bdf8';
  };

  return (
    <div className="space-y-4">
      {/* Top Map Toolbar matching Figs. 15 & 22 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-border bg-card p-1">
            <button
              type="button"
              onClick={() => setBaseLayer('satellite')}
              className={`rounded-md px-3 py-1 text-xs font-semibold transition-all cursor-pointer ${
                baseLayer === 'satellite'
                  ? accentTone === 'coral'
                    ? 'bg-[#df583b] text-white'
                    : 'bg-[#1d6f82] text-white'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Satellite
            </button>
            <button
              type="button"
              onClick={() => setBaseLayer('terrain')}
              className={`rounded-md px-3 py-1 text-xs font-semibold transition-all cursor-pointer ${
                baseLayer === 'terrain'
                  ? accentTone === 'coral'
                    ? 'bg-[#df583b] text-white'
                    : 'bg-[#1d6f82] text-white'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Terrain
            </button>
            <button
              type="button"
              onClick={() => setShowBoundary((v) => !v)}
              className={`rounded-md px-3 py-1 text-xs font-semibold transition-all cursor-pointer ${
                showBoundary
                  ? 'bg-[#132b3a] text-white'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              Boundary
            </button>
          </div>

          <div className="relative w-48 sm:w-56">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
            <Input
              placeholder="Search site, Mati, RT-2026..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-8 pl-8 text-xs"
            />
          </div>

          <select
            value={healthFilter}
            onChange={(e) => setHealthFilter(e.target.value)}
            aria-label="Filter by Reef Health"
            className="h-8 rounded-md border border-input bg-card px-2 text-xs"
          >
            <option value="ALL">All Reef Health</option>
            <option value="EXCELLENT">Excellent</option>
            <option value="GOOD">Good</option>
            <option value="FAIR">Fair</option>
            <option value="DEGRADED">Degraded</option>
          </select>

          <select
            value={profileFilter}
            onChange={(e) => setProfileFilter(e.target.value)}
            aria-label="Filter by Mixture Profile"
            className="h-8 rounded-md border border-input bg-card px-2 text-xs"
          >
            <option value="ALL">All Profiles</option>
            <option value="STABILIZED_CLAY">Stabilized Clay</option>
            <option value="TERRACOTTA_KILN">Terracotta Kiln</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          {canRecordDeployment && (
            <>
              <Button
                type="button"
                size="sm"
                variant={pickMode ? 'coral' : 'outline'}
                onClick={() => {
                  const next = !pickMode;
                  setPickMode(next);
                  if (next) {
                    toast.info('Click anywhere on Pujada Bay map to pick GPS coordinates.');
                  }
                }}
              >
                <Crosshair className="h-3.5 w-3.5" />
                {pickMode ? 'Cancel Pin Pick' : 'Pick on Map'}
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  if (deployableBatches[0] && !batchId) {
                    setBatchId(deployableBatches[0].id);
                  }
                  setAddModalOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" /> Record Deployment
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Map + Site Detail Dossier Grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-3">
          <div className="relative h-[430px] w-full overflow-hidden rounded-xl border border-border shadow-xs">
            <MapContainer
              center={MATI_CENTER}
              zoom={zoom}
              scrollWheelZoom
              className="h-full w-full"
            >
              {baseLayer === 'satellite' ? (
                <TileLayer
                  attribution="Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics"
                  url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                />
              ) : (
                <TileLayer
                  attribution="&copy; OpenStreetMap contributors, SRTM | Map style: OpenTopoMap"
                  url="https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png"
                />
              )}

              {showBoundary && (
                <Polygon
                  positions={PUJADA_BAY_MPA_POLYGON}
                  pathOptions={{
                    color: '#DF583B',
                    weight: 2,
                    dashArray: '6 5',
                    fillColor: '#5F95A3',
                    fillOpacity: 0.16,
                  }}
                />
              )}

              <MapClickPinHelper
                enabled={pickMode}
                onPick={(lat, lng) => {
                  setLatitude(String(lat));
                  setLongitude(String(lng));
                  setPickMode(false);
                  if (deployableBatches[0] && !batchId) {
                    setBatchId(deployableBatches[0].id);
                  }
                  setAddModalOpen(true);
                  toast.success(`Picked coordinates: ${lat}, ${lng}`);
                }}
              />

              {deployments.map((dep) => {
                const latestLog = dep.monitoringLogs[0];
                const isSelected = selectedDeployment?.id === dep.id;
                return (
                  <CircleMarker
                    key={dep.id}
                    center={[dep.latitude, dep.longitude]}
                    radius={isSelected ? 12 : 9}
                    pathOptions={{
                      color: '#FFFFFF',
                      weight: isSelected ? 3 : 2,
                      fillColor: markerColor(latestLog?.reefHealthStatus),
                      fillOpacity: 0.92,
                    }}
                    eventHandlers={{
                      click: () => setSelectedId(dep.id),
                    }}
                  >
                    <Popup>
                      <div className="min-w-[180px] text-xs space-y-1">
                        <div className="font-mono font-bold text-[#1d6f82]">
                          {dep.batch.batchCode}
                        </div>
                        <div className="font-semibold text-[#132b3a]">{dep.siteName}</div>
                        <div>
                          {dep.unitsDeployed} reef units · {formatShortDate(dep.deploymentDate)}
                        </div>
                        {latestLog && (
                          <div className="text-emerald-700 font-medium">
                            Health: {latestLog.reefHealthStatus} ({latestLog.coralRecruitCount}{' '}
                            recruits · {latestLog.avgCoralGrowthCm} cm)
                          </div>
                        )}
                      </div>
                    </Popup>
                  </CircleMarker>
                );
              })}
            </MapContainer>

            {pickMode && (
              <div className="pointer-events-none absolute left-1/2 top-3 z-[400] -translate-x-1/2 rounded-full bg-[#df583b] px-4 py-1.5 text-xs font-semibold text-white shadow-lg">
                Click anywhere on Pujada Bay to set deployment coordinates
              </div>
            )}
          </div>

          {/* Bottom GIS KPI Strip (Matches Figs. 15 & 22) */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Municipalities', value: `${municipalitiesCount} (Mati)` },
              { label: 'Reef Units Plotted', value: String(totalUnitsOnMap) },
              {
                label: 'Active Layers',
                value: `${baseLayer === 'satellite' ? 'Satellite' : 'Terrain'}${showBoundary ? ' + MPA' : ''}`,
              },
              { label: 'Deployment Sites', value: String(deployments.length) },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-lg border border-border bg-card px-3.5 py-2.5"
              >
                <div className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {stat.label}
                </div>
                <div className="mt-0.5 font-mono text-sm font-bold text-foreground">
                  {stat.value}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right-Hand Selected Site Detail Card */}
        <Card className="lg:col-span-4 flex flex-col justify-between">
          {selectedDeployment ? (
            <>
              <CardHeader className="pb-3 border-b border-border">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-[#1d6f82]">
                      <MapPin className="h-3.5 w-3.5 text-[#df583b]" />
                      {selectedDeployment.batch.batchCode}
                    </div>
                    <CardTitle className="mt-1 text-base leading-snug">
                      {selectedDeployment.siteName}
                    </CardTitle>
                    <div className="mt-1 font-mono text-[11px] text-muted-foreground">
                      {selectedDeployment.latitude.toFixed(5)}° N,{' '}
                      {selectedDeployment.longitude.toFixed(5)}° E
                    </div>
                  </div>
                  <Badge variant="emerald">
                    {selectedDeployment.monitoringLogs[0]?.reefHealthStatus ?? 'DEPLOYED'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="pt-4 space-y-4 flex-1">
                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="rounded-lg bg-muted/60 p-2.5">
                    <div className="text-[10px] uppercase text-muted-foreground">Reef Units</div>
                    <div className="font-mono text-lg font-extrabold">
                      {selectedDeployment.unitsDeployed}
                    </div>
                  </div>
                  <div className="rounded-lg bg-muted/60 p-2.5">
                    <div className="text-[10px] uppercase text-muted-foreground">Water Depth</div>
                    <div className="font-mono text-lg font-extrabold">
                      {selectedDeployment.waterDepthMeters ?? '—'} m
                    </div>
                  </div>
                  <div className="rounded-lg bg-muted/60 p-2.5">
                    <div className="text-[10px] uppercase text-muted-foreground">
                      Coral Recruits
                    </div>
                    <div className="font-mono text-lg font-extrabold text-[#1d6f82]">
                      {selectedDeployment.monitoringLogs[0]?.coralRecruitCount ?? 0}
                    </div>
                  </div>
                  <div className="rounded-lg bg-muted/60 p-2.5">
                    <div className="text-[10px] uppercase text-muted-foreground">
                      Avg Growth / Bio
                    </div>
                    <div className="font-mono text-sm font-extrabold text-[#df583b]">
                      {selectedDeployment.monitoringLogs[0]?.avgCoralGrowthCm ?? 0} cm ·{' '}
                      {selectedDeployment.monitoringLogs[0]?.biocolonizationPercent ?? 0}%
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="font-semibold text-foreground">Latest Monitoring Log</div>
                  {selectedDeployment.monitoringLogs[0] ? (
                    <p className="rounded-lg border border-border bg-muted/30 p-3 text-muted-foreground leading-relaxed">
                      <span className="font-semibold text-foreground">
                        {formatShortDate(selectedDeployment.monitoringLogs[0].monitoringDate)}:
                      </span>{' '}
                      {selectedDeployment.monitoringLogs[0].fieldNotes}
                    </p>
                  ) : (
                    <p className="text-muted-foreground">
                      No post-deployment transects logged yet.
                    </p>
                  )}
                </div>

                <div className="pt-2 space-y-2">
                  {onOpenBatch ? (
                    <Button
                      className="w-full"
                      variant={accentTone === 'coral' ? 'coral' : 'default'}
                      onClick={() => onOpenBatch(selectedDeployment.batch.batchCode)}
                    >
                      <Layers className="h-4 w-4" /> Open Batch Dossier
                    </Button>
                  ) : (
                    <Button
                      className="w-full"
                      variant={accentTone === 'coral' ? 'coral' : 'default'}
                      asChild
                    >
                      <Link href={`/scan/${selectedDeployment.batch.batchCode}`}>
                        <ExternalLink className="h-4 w-4" /> Open Batch Record
                      </Link>
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={handleExportSiteJson}
                  >
                    <Download className="h-4 w-4" /> Export Geo Archive (JSON)
                  </Button>
                </div>
              </CardContent>
            </>
          ) : (
            <CardContent className="p-6 text-center text-sm text-muted-foreground">
              Select a Pujada Bay deployment pin to inspect reef site telemetry.
            </CardContent>
          )}
        </Card>
      </div>

      {/* Record GPS Deployment Modal */}
      <Dialog open={addModalOpen} onOpenChange={setAddModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Record GPS Artificial Reef Deployment</DialogTitle>
            <DialogDescription>
              Assign validated reef units to exact Pujada Bay coordinates. Partial-batch deployments are supported automatically.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              createDeploymentMutation.mutate();
            }}
            className="space-y-3.5"
          >
            {depRestoredAt && siteName && (
              <div className="flex items-center justify-between rounded-md border border-cyan-200 bg-[#e4f3f6] dark:border-cyan-900 dark:bg-cyan-950/40 px-3 py-2 text-[11px] text-[#155a6a] dark:text-cyan-200">
                <span>Coastal offline draft auto-saved locally.</span>
                <button
                  type="button"
                  onClick={clearDepDraft}
                  className="font-semibold underline cursor-pointer"
                >
                  Clear Draft
                </button>
              </div>
            )}
            <div className="space-y-1">
              <Label htmlFor="dep-batch">Validated Ready Batch</Label>
              <select
                id="dep-batch"
                required
                value={batchId}
                onChange={(e) => setBatchId(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Select deployable batch...</option>
                {deployableBatches.map(
                  (b: {
                    id: string;
                    batchCode: string;
                    title: string;
                    totalUnits: number;
                    deployedUnits: number;
                  }) => (
                    <option key={b.id} value={b.id}>
                      {b.batchCode} — {b.title} ({b.totalUnits - b.deployedUnits} units left)
                    </option>
                  )
                )}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="dep-site">Site Name</Label>
                <Input
                  id="dep-site"
                  required
                  placeholder="Pujada Bay — Brgy. Bobon North"
                  value={siteName}
                  onChange={(e) => setSiteName(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="dep-muni">Municipality</Label>
                <Input
                  id="dep-muni"
                  required
                  value={municipality}
                  onChange={(e) => setMunicipality(e.target.value)}
                />
              </div>
            </div>

            <div className="rounded-lg border border-border bg-muted/35 p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">GPS Coordinates (WGS84)</span>
                <Button
                  type="button"
                  size="sm"
                  variant="soft"
                  onClick={handleFetchBrowserGps}
                >
                  <Crosshair className="h-3.5 w-3.5" /> Fetch Browser GPS
                </Button>
              </div>
              {gpsStatus && (
                <div className="text-[11px] font-mono text-[#1d6f82]">{gpsStatus}</div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="dep-lat">Latitude</Label>
                  <Input
                    id="dep-lat"
                    type="number"
                    step="0.000001"
                    required
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    className="font-mono text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="dep-lng">Longitude</Label>
                  <Input
                    id="dep-lng"
                    type="number"
                    step="0.000001"
                    required
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    className="font-mono text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label htmlFor="dep-units">Units Deployed</Label>
                <Input
                  id="dep-units"
                  type="number"
                  min={1}
                  required
                  value={unitsDeployed}
                  onChange={(e) => setUnitsDeployed(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="dep-depth">Depth (m)</Label>
                <Input
                  id="dep-depth"
                  type="number"
                  step="0.1"
                  value={waterDepthMeters}
                  onChange={(e) => setWaterDepthMeters(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="dep-date">Date</Label>
                <Input
                  id="dep-date"
                  type="date"
                  required
                  value={deploymentDate}
                  onChange={(e) => setDeploymentDate(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="dep-notes">Seabed Substrate &amp; Placement Notes</Label>
              <Textarea
                id="dep-notes"
                placeholder="Sandy-rubble slope, anchored in triangular cluster..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={createDeploymentMutation.isPending || !batchId}
            >
              {createDeploymentMutation.isPending
                ? 'Saving Deployment...'
                : 'Save GPS Deployment & Plot Marker'}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
