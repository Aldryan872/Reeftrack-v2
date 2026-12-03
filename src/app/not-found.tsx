import Link from 'next/link';
import { Compass } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ReefTrackLogo } from '@/components/icons/AnimatedIcons';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#5f95a3] dark:bg-[#081720] px-4 py-12 flex items-center justify-center">
      <div className="w-full max-w-md rounded-xl border border-border bg-white dark:bg-[#0b1b26] p-8 text-center shadow-2xl space-y-4">
        <div className="flex justify-center">
          <ReefTrackLogo />
        </div>
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#e4f3f6] text-[#1d6f82]">
          <Compass className="h-6 w-6" />
        </div>
        <div className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-[#df583b]">
          404 · Uncharted Coordinates
        </div>
        <h1 className="font-display text-xl font-extrabold text-foreground">
          Page or Batch Dossier Not Found
        </h1>
        <p className="text-xs text-muted-foreground leading-relaxed">
          The ReefTrack route or QR batch record you requested could not be located in the DOrSU ACRPF registry.
        </p>
        <div className="flex justify-center gap-2 pt-2">
          <Button asChild size="sm">
            <Link href="/">Overview</Link>
          </Button>
          <Button variant="outline" asChild size="sm">
            <Link href="/login">Sign In</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
