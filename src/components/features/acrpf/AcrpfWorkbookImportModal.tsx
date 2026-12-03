'use client';

import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  Sparkles,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface RepairItem {
  sheet: string;
  rowNumber: number;
  category: string;
  detail: string;
}

interface PreviewResponse {
  mode: 'preview';
  fileName: string;
  sheetsFound: string[];
  summary: {
    totalBrickDays: number;
    totalClayDays: number;
    totalKilnRuns: number;
    reyesRuns: number;
    chinaRuns: number;
    totalDispatches: number;
    totalRepairs: number;
    dateRangeStart: string | null;
    dateRangeEnd: string | null;
    latestAirDried: number;
    latestFiredUsable: number;
    latestOverallTotal: number;
    latestRemainingRtpKg: number;
  };
  repairs: RepairItem[];
}

export function AcrpfWorkbookImportModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);

  const previewMutation = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('mode', 'preview');
      const res = await fetch('/api/acrpf/import-workbook', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to preview workbook');
      return data as PreviewResponse;
    },
    onSuccess: (data) => {
      setPreview(data);
      toast.success(
        `Analyzed ${data.fileName}: ${data.summary.totalBrickDays} brick days, ${data.summary.totalRepairs} anomalies auto-repaired.`
      );
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const commitMutation = useMutation({
    mutationFn: async () => {
      if (!selectedFile) throw new Error('Select a workbook file first');
      const fd = new FormData();
      fd.append('file', selectedFile);
      fd.append('mode', 'commit');
      const res = await fetch('/api/acrpf/import-workbook', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to commit workbook');
      return data;
    },
    onSuccess: (data) => {
      toast.success(
        `Imported ${data.imported.bricksUpserted} brick days, ${data.imported.clayUpserted} clay days, and ${data.imported.kilnsUpserted} kiln runs!`
      );
      queryClient.invalidateQueries({ queryKey: ['acrpf-brick-logs'] });
      queryClient.invalidateQueries({ queryKey: ['acrpf-clay-logs'] });
      queryClient.invalidateQueries({ queryKey: ['acrpf-kiln-runs'] });
      queryClient.invalidateQueries({ queryKey: ['acrpf-analytics'] });
      setPreview(null);
      setSelectedFile(null);
      onClose();
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#08151f]/65 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-white shadow-2xl dark:bg-[#0d2230]">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-white/95 px-6 py-4 backdrop-blur-sm dark:bg-[#0d2230]/95">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#e4f3f6] text-[#1d6f82] dark:bg-[#143444]">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-extrabold text-foreground">
                Import Multi-Sheet ACRPF Excel Journal (.xlsx)
              </h2>
              <p className="text-[11px] text-muted-foreground">
                Auto-repairs year typos, #VALUE! errors, date-coerced deficits &amp; overlapping tabs before committing.
              </p>
            </div>
          </div>
          <Button size="icon" variant="ghost" onClick={onClose} aria-label="Close modal">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="space-y-5 p-6">
          <div className="rounded-xl border-2 border-dashed border-[#5f95a3]/40 bg-[#f4f9fa] p-5 text-center dark:bg-[#132b3a]/40">
            <Upload className="mx-auto h-7 w-7 text-[#1d6f82]" />
            <p className="mt-2 text-xs font-semibold text-foreground">
              Select DOrSU ACRPF Production Facility Schedule &amp; Journal (.xlsx)
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              Supports 2025/2026 Inventory of Bricks, 2026 Clay Mix RTP, and Schedule of Activities tabs.
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <input
                type="file"
                accept=".xlsx"
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  setSelectedFile(file);
                  setPreview(null);
                  if (file) previewMutation.mutate(file);
                }}
                className="block max-w-xs text-xs text-muted-foreground file:mr-3 file:rounded-md file:border-0 file:bg-[#1d6f82] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-[#155a6a] cursor-pointer"
              />
            </div>
            {previewMutation.isPending && (
              <p className="mt-3 text-xs font-medium text-[#1d6f82]">
                Inspecting worksheets and running spreadsheet auto-repair checks...
              </p>
            )}
          </div>

          {preview && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-muted-foreground">
                  Sheets Detected:
                </span>
                {preview.sheetsFound.map((s) => (
                  <Badge key={s} variant="teal">
                    {s}
                  </Badge>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: 'Brick Days', value: preview.summary.totalBrickDays },
                  { label: 'Clay RTP Days', value: preview.summary.totalClayDays },
                  {
                    label: 'Kiln Runs',
                    value: `${preview.summary.totalKilnRuns} (${preview.summary.reyesRuns}R / ${preview.summary.chinaRuns}C)`,
                  },
                  {
                    label: 'End Stock',
                    value: `${preview.summary.latestAirDried} Air · ${preview.summary.latestFiredUsable} Fired`,
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-lg border border-border bg-muted/30 p-3"
                  >
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                      {stat.label}
                    </p>
                    <p className="mt-1 font-mono text-sm font-extrabold text-foreground">
                      {stat.value}
                    </p>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-amber-500/30 bg-amber-50/70 p-4 dark:bg-amber-950/20">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-300">
                    <Wrench className="h-4 w-4" />
                    Auto-Repair Diagnostics ({preview.repairs.length} fixes queued)
                  </div>
                  <Badge variant="amber">Zero #VALUE! Guarantee</Badge>
                </div>
                {preview.repairs.length === 0 ? (
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="h-4 w-4" /> Workbook is clean — no spreadsheet defects detected.
                  </p>
                ) : (
                  <ul className="mt-2.5 max-h-44 space-y-1.5 overflow-y-auto pr-1 text-[11px] text-amber-950 dark:text-amber-200">
                    {preview.repairs.slice(0, 25).map((r, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 rounded-md bg-white/75 px-2.5 py-1.5 dark:bg-black/25"
                      >
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                        <span>
                          <strong className="font-mono">[{r.category}]</strong> ({r.sheet} R
                          {r.rowNumber}): {r.detail}
                        </span>
                      </li>
                    ))}
                    {preview.repairs.length > 25 && (
                      <li className="text-center font-medium text-muted-foreground">
                        + {preview.repairs.length - 25} more overlap/deduplication repairs ready
                      </li>
                    )}
                  </ul>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button variant="outline" onClick={onClose}>
                  Cancel
                </Button>
                <Button
                  onClick={() => commitMutation.mutate()}
                  disabled={commitMutation.isPending}
                >
                  <Sparkles className="h-4 w-4" />
                  {commitMutation.isPending
                    ? 'Committing & Recalculating Balances...'
                    : 'Commit Clean Data to ReefTrack'}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
