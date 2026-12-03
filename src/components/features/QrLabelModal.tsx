'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, ExternalLink, Grid, Printer, QrCode, Square } from 'lucide-react';
import Link from 'next/link';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export function QrLabelModal({
  batchCode,
  open,
  onOpenChange,
}: {
  batchCode: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [sheetMode, setSheetMode] = useState<'single' | 'sheet'>('single');
  const [stickerCount, setStickerCount] = useState(6);

  const qrQuery = useQuery({
    queryKey: ['batch-qr', batchCode],
    enabled: Boolean(open && batchCode),
    queryFn: async () => {
      const res = await fetch(`/api/batches/${encodeURIComponent(batchCode!)}/qr`);
      if (!res.ok) throw new Error('Unable to generate QR label.');
      return res.json();
    },
  });

  const handleDownloadPng = () => {
    if (!qrQuery.data?.dataUrl) return;
    const link = document.createElement('a');
    link.href = qrQuery.data.dataUrl;
    link.download = `${qrQuery.data.batchCode}-QR-Label.png`;
    link.click();
  };

  const maxUnits = Math.min(24, Math.max(1, qrQuery.data?.totalUnits ?? 12));
  const labelsToRender = Math.min(stickerCount, maxUnits);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <QrCode className="h-5 w-5 text-[#1d6f82]" />
            Waterproof Batch QR Labels
          </DialogTitle>
          <DialogDescription>
            Print a master curing-crate card or a multi-label batch sticker sheet (`U01..UN`) for pre-deployment staging.
          </DialogDescription>
        </DialogHeader>

        {qrQuery.isLoading && (
          <div className="py-12 text-center text-sm text-muted-foreground">
            Generating high-error-correction QR code...
          </div>
        )}

        {qrQuery.data && (
          <>
            {/* Mode Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
              <div className="inline-flex rounded-lg border border-border bg-muted/60 p-1">
                <button
                  type="button"
                  onClick={() => setSheetMode('single')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold cursor-pointer ${
                    sheetMode === 'single'
                      ? 'bg-[#1d6f82] text-white'
                      : 'text-muted-foreground'
                  }`}
                >
                  <Square className="h-3.5 w-3.5" /> Master Crate Card
                </button>
                <button
                  type="button"
                  onClick={() => setSheetMode('sheet')}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold cursor-pointer ${
                    sheetMode === 'sheet'
                      ? 'bg-[#1d6f82] text-white'
                      : 'text-muted-foreground'
                  }`}
                >
                  <Grid className="h-3.5 w-3.5" /> Multi-Label Sticker Sheet
                </button>
              </div>

              {sheetMode === 'sheet' && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-muted-foreground">Stickers:</span>
                  {[6, 8, Math.min(12, maxUnits)].map((n, i) => (
                    <button
                      key={`${n}-${i}`}
                      type="button"
                      onClick={() => setStickerCount(n)}
                      className={`rounded border px-2 py-0.5 font-mono text-xs cursor-pointer ${
                        labelsToRender === n
                          ? 'border-[#1d6f82] bg-[#e4f3f6] font-bold text-[#155a6a]'
                          : 'border-border'
                      }`}
                    >
                      {n}-up
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Printable Label Sheet */}
            <div id="qr-print-sheet">
              {sheetMode === 'single' ? (
                <div className="rounded-xl border-2 border-[#132b3a] bg-white p-5 text-[#132b3a]">
                  <div className="flex items-center justify-between border-b border-[#d6e4ea] pb-3">
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#1d6f82]">
                        DOrSU · Artificial Clay Reefs Production Facility
                      </div>
                      <div className="font-mono text-xl font-extrabold">
                        {qrQuery.data.batchCode}
                      </div>
                    </div>
                    <Badge variant="emerald">
                      Score {qrQuery.data.latestMixScore}/100
                    </Badge>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-12 items-center">
                    <div className="sm:col-span-5 flex justify-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={qrQuery.data.dataUrl}
                        alt={`QR code for ${qrQuery.data.batchCode}`}
                        className="h-40 w-40 rounded-lg border border-[#d6e4ea] p-1 bg-white"
                      />
                    </div>
                    <div className="sm:col-span-7 space-y-2 text-xs">
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-[#556b7a]">
                          Batch Title
                        </div>
                        <div className="font-semibold">{qrQuery.data.title}</div>
                      </div>
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-[#556b7a]">
                          Profile &amp; Units
                        </div>
                        <div className="font-mono font-semibold">
                          {qrQuery.data.profileLabel} · {qrQuery.data.totalUnits} Reef Units
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-[#556b7a]">
                          Formulation
                        </div>
                        <div className="font-mono text-[11px] text-[#3c5463]">
                          {qrQuery.data.mixSummaryText}
                        </div>
                      </div>
                      <div className="pt-1 text-[10px] font-mono text-[#5f95a3] break-all">
                        {qrQuery.data.scanUrl}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-white p-3 rounded-xl border border-border text-[#132b3a]">
                  {Array.from({ length: labelsToRender }, (_, idx) => {
                    const unitTag = `U${String(idx + 1).padStart(2, '0')}`;
                    return (
                      <div
                        key={unitTag}
                        className="rounded-lg border border-dashed border-[#132b3a] p-2.5 text-center space-y-1 bg-white"
                      >
                        <div className="text-[8px] font-bold uppercase tracking-widest text-[#1d6f82]">
                          DOrSU ACRPF
                        </div>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={qrQuery.data.dataUrl}
                          alt={`${qrQuery.data.batchCode}-${unitTag}`}
                          className="mx-auto h-24 w-24"
                        />
                        <div className="font-mono text-xs font-extrabold">
                          {qrQuery.data.batchCode}-{unitTag}
                        </div>
                        <div className="font-mono text-[9px] text-[#556b7a]">
                          {qrQuery.data.profileLabel} · {qrQuery.data.latestMixScore}/100
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
              <Button variant="outline" size="sm" asChild>
                <Link href={`/scan/${qrQuery.data.batchCode}`}>
                  <ExternalLink className="h-3.5 w-3.5" /> Open Dossier
                </Link>
              </Button>
              <Button variant="outline" size="sm" onClick={handleDownloadPng}>
                <Download className="h-3.5 w-3.5" /> Download PNG
              </Button>
              <Button size="sm" onClick={() => window.print()}>
                <Printer className="h-3.5 w-3.5" /> Print{' '}
                {sheetMode === 'sheet' ? `${labelsToRender}-Up Sheet` : 'Label'}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
