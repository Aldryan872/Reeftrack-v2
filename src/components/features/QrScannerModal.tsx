'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, Search, StopCircle } from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { AnimatedQrScanIcon } from '@/components/icons/AnimatedIcons';

export function QrScannerModal({
  open,
  onOpenChange,
  onScannedBatchCode,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onScannedBatchCode?: (code: string) => void;
}) {
  const router = useRouter();
  const [manualCode, setManualCode] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const scannerRef = useRef<{ stop: () => Promise<void>; clear: () => void } | null>(
    null
  );
  const resolvedRef = useRef(false);

  const extractBatchCode = (raw: string): string => {
    const trimmed = raw.trim();
    const scanMatch = trimmed.match(/\/scan\/([A-Za-z0-9_-]+)/i);
    if (scanMatch) return scanMatch[1].toUpperCase();
    return trimmed.toUpperCase();
  };

  const handleResolvedCode = (
    raw: string,
    source: 'CAMERA' | 'MANUAL' = 'MANUAL'
  ) => {
    const code = extractBatchCode(raw);
    if (!code || resolvedRef.current) return;
    resolvedRef.current = true;
    stopCamera();
    onOpenChange(false);
    // Log authenticated QR scan telemetry asynchronously
    fetch(`/api/batches/${encodeURIComponent(code)}/scan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source }),
    }).catch(() => {});
    toast.success(`Resolved QR batch code: ${code}`);
    if (onScannedBatchCode) {
      onScannedBatchCode(code);
    } else {
      router.push(`/scan/${encodeURIComponent(code)}`);
    }
  };

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {
        // ignore stop errors when already stopped
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    setCameraError(null);
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      const instance = new Html5Qrcode('reeftrack-qr-reader');
      scannerRef.current = instance;
      setCameraActive(true);
      await instance.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          handleResolvedCode(decodedText, 'CAMERA');
        },
        () => {}
      );
    } catch (err) {
      setCameraActive(false);
      setCameraError(
        err instanceof Error
          ? `Camera unavailable (${err.message}). Use Manual Batch Lookup below.`
          : 'Camera permission unavailable. Use Manual Batch Lookup below.'
      );
    }
  };

  useEffect(() => {
    if (open) {
      resolvedRef.current = false;
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AnimatedQrScanIcon active={cameraActive} className="h-5 w-5 text-[#1d6f82]" />
            Scan Batch QR Code
          </DialogTitle>
          <DialogDescription>
            Use your phone/laptop camera or type a batch code (e.g., RT-2026-001) to jump directly to its traceability dossier.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="overflow-hidden rounded-xl border border-border bg-[#0c1e2a] p-3">
            <div
              id="reeftrack-qr-reader"
              className={`w-full ${cameraActive ? 'min-h-[240px]' : 'hidden'}`}
            />
            {!cameraActive && (
              <div className="flex flex-col items-center justify-center py-8 text-center text-[#b7d3de]">
                <Camera className="h-9 w-9 text-[#4db8cc]" />
                <p className="mt-2 text-xs max-w-xs">
                  Point your device camera at any printed ReefTrack batch QR label.
                </p>
                <Button
                  type="button"
                  size="sm"
                  className="mt-4"
                  onClick={startCamera}
                >
                  <Camera className="h-3.5 w-3.5" /> Start Camera Scanner
                </Button>
              </div>
            )}
            {cameraActive && (
              <Button
                type="button"
                variant="coral"
                size="sm"
                className="mt-3 w-full"
                onClick={stopCamera}
              >
                <StopCircle className="h-3.5 w-3.5" /> Stop Camera
              </Button>
            )}
          </div>

          {cameraError && (
            <p className="rounded-md bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-900 p-2.5 text-xs text-amber-800 dark:text-amber-300">
              {cameraError}
            </p>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleResolvedCode(manualCode);
            }}
            className="space-y-2 border-t border-border pt-4"
          >
            <Label htmlFor="manual-qr">Manual Batch Code Lookup</Label>
            <div className="flex gap-2">
              <Input
                id="manual-qr"
                placeholder="RT-2026-001"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                className="font-mono uppercase"
              />
              <Button type="submit" disabled={!manualCode.trim()}>
                <Search className="h-4 w-4" /> Lookup
              </Button>
            </div>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {['RT-2026-001', 'RT-2026-004', 'RT-2026-005'].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => handleResolvedCode(sample)}
                  className="rounded border border-border bg-muted/60 px-2 py-0.5 font-mono text-[11px] hover:bg-muted cursor-pointer"
                >
                  {sample}
                </button>
              ))}
            </div>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
