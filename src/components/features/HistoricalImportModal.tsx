'use client';

import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Download, FileSpreadsheet, Upload, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface PreviewRow {
  rowNumber: number;
  batchCode: string;
  title: string;
  profileKey: string;
  totalUnits: number;
  score: number;
  suitability: string;
  valid: boolean;
  error?: string;
}

export function HistoricalImportModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [previewRows, setPreviewRows] = useState<PreviewRow[] | null>(null);
  const [validCount, setValidCount] = useState(0);
  const [invalidCount, setInvalidCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const runDryPreview = async (selectedFile: File) => {
    setLoading(true);
    setFile(selectedFile);
    try {
      const fd = new FormData();
      fd.append('file', selectedFile);
      fd.append('dryRun', 'true');
      const res = await fetch('/api/batches/import', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Failed to parse file.');
        setPreviewRows(null);
        return;
      }
      setPreviewRows(data.rows);
      setValidCount(data.validCount);
      setInvalidCount(data.invalidCount);
    } finally {
      setLoading(false);
    }
  };

  const handleCommitImport = async () => {
    if (!file) return;
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('dryRun', 'false');
      const res = await fetch('/api/batches/import', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Import failed.');
        return;
      }
      toast.success(
        `Imported ${data.importedCount} historical ACRPF logbook batch(es)!`
      );
      queryClient.invalidateQueries({ queryKey: ['batches'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      queryClient.invalidateQueries({ queryKey: ['activity-logs'] });
      setPreviewRows(null);
      setFile(null);
      onOpenChange(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="h-5 w-5 text-[#1d6f82]" />
            Import Historical ACRPF Physical Logbooks (2022–Present)
          </DialogTitle>
          <DialogDescription>
            Bulk migrate historical batch formulations from `.csv` or `.xlsx` spreadsheets. Every row is automatically evaluated by the Rule Engine and checked for duplicate Batch IDs before saving.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-[#9cc2cf] bg-muted/30 p-4">
            <div className="space-y-1">
              <div className="text-xs font-bold text-foreground">
                Step 1: Download Template &amp; Upload Filled Logbook
              </div>
              <input
                type="file"
                accept=".csv,.xlsx"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) runDryPreview(f);
                }}
                className="text-xs file:mr-2 file:rounded-md file:border-0 file:bg-[#1d6f82] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white cursor-pointer"
              />
            </div>
            <Button variant="outline" size="sm" asChild>
              <a
                href="/api/batches/import/template"
                download="ReefTrack-ACRPF-Logbook-Import-Template.csv"
              >
                <Download className="h-3.5 w-3.5" /> CSV Template
              </a>
            </Button>
          </div>

          {loading && (
            <div className="py-6 text-center text-xs text-muted-foreground">
              Validating rows against Rule Engine &amp; checking Batch ID uniqueness...
            </div>
          )}

          {previewRows && !loading && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <Badge variant="emerald">{validCount} Valid Rows</Badge>
                  {invalidCount > 0 && (
                    <Badge variant="coral">{invalidCount} Skipped / Errors</Badge>
                  )}
                </div>
                <Button
                  size="sm"
                  disabled={validCount === 0 || loading}
                  onClick={handleCommitImport}
                >
                  <Upload className="h-3.5 w-3.5" /> Import {validCount} Valid Batch(es)
                </Button>
              </div>

              <div className="max-h-64 overflow-y-auto rounded-lg border border-border">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-muted text-[10px] uppercase text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2">Row</th>
                      <th className="px-3 py-2">Batch Code</th>
                      <th className="px-3 py-2">Title</th>
                      <th className="px-3 py-2">Mix Score</th>
                      <th className="px-3 py-2">Validation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {previewRows.map((row) => (
                      <tr key={`${row.rowNumber}-${row.batchCode}`}>
                        <td className="px-3 py-2 font-mono">{row.rowNumber}</td>
                        <td className="px-3 py-2 font-mono font-bold">{row.batchCode}</td>
                        <td className="px-3 py-2 truncate max-w-[180px]">{row.title}</td>
                        <td className="px-3 py-2 font-mono">
                          {row.score}/100 ({row.suitability})
                        </td>
                        <td className="px-3 py-2">
                          {row.valid ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Ready
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[#c44328]">
                              <XCircle className="h-3.5 w-3.5 shrink-0" /> {row.error}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
