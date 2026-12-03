'use client';

import React from 'react';
import { BookOpen, FlaskConical, Printer, ShieldCheck, Wrench } from 'lucide-react';
import type { UserRole } from '@prisma/client';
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
import { Button } from '@/components/ui/button';

export function UserManualModal({
  role,
  open,
  onOpenChange,
}: {
  role: UserRole;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const defaultTab =
    role === 'STUDENT_TECHNICIAN'
      ? 'technician'
      : role === 'BFAR_LGU_OFFICIAL'
        ? 'bfar'
        : 'faculty';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <div className="flex items-center justify-between pr-6">
            <div>
              <DialogTitle className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-[#1d6f82]" />
                ReefTrack V2 — DOrSU ACRPF User Manual
              </DialogTitle>
              <DialogDescription>
                Role-based standard operating guide for artificial clay reef production, QR batch tracking, and Pujada Bay compliance.
              </DialogDescription>
            </div>
            <Button size="sm" variant="outline" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" /> Print Guide
            </Button>
          </div>
        </DialogHeader>

        <Tabs defaultValue={defaultTab}>
          <TabsList className="w-full justify-start">
            <TabsTrigger value="faculty">
              <FlaskConical className="h-3.5 w-3.5" /> Faculty / Researcher
            </TabsTrigger>
            <TabsTrigger value="technician">
              <Wrench className="h-3.5 w-3.5" /> Student Technician
            </TabsTrigger>
            <TabsTrigger value="bfar">
              <ShieldCheck className="h-3.5 w-3.5" /> BFAR / LGU Official
            </TabsTrigger>
          </TabsList>

          <TabsContent value="faculty" className="space-y-3 text-xs leading-relaxed">
            <div className="rounded-lg border border-border p-3.5 space-y-1.5">
              <div className="font-bold text-foreground">1. Rule Calibration &amp; Civil Engineer Certification</div>
              <p className="text-muted-foreground">
                Open <strong>Research Settings → Calibrate Rule-Based Mixture Thresholds</strong> to update ranges or weights for <code>Stabilized Clay</code> or <code>Terracotta Kiln</code>, and record the validating licensed Civil Engineer&apos;s name &amp; PRC License #. Every save increments rule version and logs to the immutable Activity Trail.
              </p>
            </div>
            <div className="rounded-lg border border-border p-3.5 space-y-1.5">
              <div className="font-bold text-foreground">2. Draft Approval, QC Validation &amp; Logbook Import</div>
              <p className="text-muted-foreground">
                Review Student Technician draft batches and pending QC inspections inside <strong>Batch Management → Inspect</strong>. Use <strong>Import Historical Logbooks</strong> to migrate 2022–present CSV/Excel production records cleanly.
              </p>
            </div>
            <div className="rounded-lg border border-border p-3.5 space-y-1.5">
              <div className="font-bold text-foreground">3. Accounts, Reset Links &amp; Chapter IV SUS Exports</div>
              <p className="text-muted-foreground">
                Approve pending registration requests or issue 1-hour single-use password reset links in <strong>Research Settings</strong>. Export PDF/Excel reports and Chapter IV SUS usability CSV data anytime.
              </p>
            </div>
          </TabsContent>

          <TabsContent value="technician" className="space-y-3 text-xs leading-relaxed">
            <div className="rounded-lg border border-border p-3.5 space-y-1.5">
              <div className="font-bold text-foreground">1. Encode Batches &amp; Print Waterproof QR Labels</div>
              <p className="text-muted-foreground">
                Tap <strong>Batches → New Batch</strong> to evaluate your clay mixture score before mixing. Submit for Faculty approval, then tap <strong>QR Label</strong> to print either a crate card or a 6-up/8-up batch sticker sheet.
              </p>
            </div>
            <div className="rounded-lg border border-border p-3.5 space-y-1.5">
              <div className="font-bold text-foreground">2. Scan QR Codes for Curing, QC &amp; Revision Loops</div>
              <p className="text-muted-foreground">
                Tap the top-right <strong>QR Scanner</strong> button to open a batch instantly via camera or code lookup. Log wet curing / kiln firing stages and encode QC results (if QC fails, submit Revision v2 directly in the QC tab).
              </p>
            </div>
            <div className="rounded-lg border border-border p-3.5 space-y-1.5">
              <div className="font-bold text-foreground">3. Coastal GPS Pin-Drop &amp; Offline Draft Safety</div>
              <p className="text-muted-foreground">
                In <strong>Map → Record Deployment</strong>, tap <strong>Fetch Browser GPS</strong> or drop a pin on Pujada Bay. Unsaved GPS and dive monitoring entries auto-save locally so weak boat LTE signal never loses your notes.
              </p>
            </div>
          </TabsContent>

          <TabsContent value="bfar" className="space-y-3 text-xs leading-relaxed">
            <div className="rounded-lg border border-border p-3.5 space-y-1.5">
              <div className="font-bold text-foreground">1. Read-Only Validated Inspection Scope</div>
              <p className="text-muted-foreground">
                Your portal displays only Faculty-validated batches, GPS coordinates, and verified dive monitoring records. Production and mixture records are protected read-only at the API layer.
              </p>
            </div>
            <div className="rounded-lg border border-border p-3.5 space-y-1.5">
              <div className="font-bold text-foreground">2. Verify MPA Boundaries &amp; Stamp Compliance</div>
              <p className="text-muted-foreground">
                Use <strong>Deployment Locations</strong> to inspect reef sites against the Pujada Bay Protected Landscape &amp; Seascape MPA overlay. Open <strong>Verified Records → Review &amp; Verify</strong> to write an immutable <code>COMPLIANT_VERIFIED</code> or <code>FLAGGED_FOR_REVIEW</code> audit stamp to the Compliance Trail.
              </p>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
