'use client';

import React from 'react';
import Link from 'next/link';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ReefTrackLogo } from '@/components/icons/AnimatedIcons';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen bg-[#eef5f7] dark:bg-[#08151f] px-4 py-12 flex items-center justify-center">
      <div className="w-full max-w-md rounded-2xl border border-border bg-white dark:bg-[#0b1b26] p-8 text-center shadow-2xl space-y-4">
        <div className="flex justify-center">
          <ReefTrackLogo />
        </div>
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#fdece8] text-[#df583b]">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h1 className="font-display text-xl font-extrabold text-foreground">
          Unexpected Workspace Error
        </h1>
        <p className="text-xs text-muted-foreground leading-relaxed">
          An unexpected interruption occurred while communicating with ReefTrack services. Please
          try again or return to the workspace overview.
        </p>
        {error.digest && (
          <p className="font-mono text-[11px] text-muted-foreground">
            Reference ID: {error.digest}
          </p>
        )}
        <div className="flex justify-center gap-2 pt-2">
          <Button onClick={reset} size="sm">
            <RefreshCw className="h-3.5 w-3.5" /> Try Again
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href="/">Return Home</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
