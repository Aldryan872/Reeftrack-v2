'use client';

import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatShortDate } from '@/lib/utils';

export function FacultyDatabaseTab({
  onInspectBatch,
}: {
  onInspectBatch: (batchCode: string) => void;
}) {
  const queryClient = useQueryClient();

  const monitoringQuery = useQuery({
    queryKey: ['monitoring'],
    queryFn: async () => (await fetch('/api/monitoring')).json(),
  });

  const validateMonitoringMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/monitoring/${id}/validate`, { method: 'PATCH' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      return data;
    },
    onSuccess: () => {
      toast.success('Monitoring log validated!');
      queryClient.invalidateQueries({ queryKey: ['monitoring'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const monitoringLogs = monitoringQuery.data?.monitoringLogs ?? [];

  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-gradient-to-r from-[#132b3a] to-[#1d6f82] p-5 text-white">
        <h1 className="font-display text-xl font-extrabold">
          Faculty / Researcher Research Database
        </h1>
        <p className="mt-0.5 text-xs text-[#cde7ee]">
          Unified relational archive of production batches and post-deployment ecological monitoring surveys.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Post-Deployment Ecological Monitoring Logs</CardTitle>
          <CardDescription>
            Validate field transects submitted by Student Technicians so they become visible to BFAR / LGU regulatory auditors.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/40 text-[11px] uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Batch &amp; Site</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Recruits / Growth / Bio</th>
                <th className="px-4 py-3">Health</th>
                <th className="px-4 py-3">Validation</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {monitoringLogs.map(
                (m: {
                  id: string;
                  monitoringDate: string;
                  coralRecruitCount: number;
                  avgCoralGrowthCm: number;
                  biocolonizationPercent: number;
                  reefHealthStatus: string;
                  validationStatus: string;
                  deployment: { siteName: string; batch: { batchCode: string } };
                }) => (
                  <tr key={m.id}>
                    <td className="px-4 py-3">
                      <span className="font-mono font-bold text-[#1d6f82]">
                        {m.deployment.batch.batchCode}
                      </span>
                      <div className="text-[11px] text-muted-foreground">
                        {m.deployment.siteName}
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono">{formatShortDate(m.monitoringDate)}</td>
                    <td className="px-4 py-3 font-mono">
                      {m.coralRecruitCount} recruits · {m.avgCoralGrowthCm} cm ·{' '}
                      {m.biocolonizationPercent}%
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          m.reefHealthStatus === 'EXCELLENT' ||
                          m.reefHealthStatus === 'GOOD'
                            ? 'emerald'
                            : 'amber'
                        }
                      >
                        {m.reefHealthStatus}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={m.validationStatus === 'VALIDATED' ? 'emerald' : 'amber'}>
                        {m.validationStatus}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {m.validationStatus === 'PENDING_REVIEW' ? (
                        <Button
                          size="sm"
                          onClick={() => validateMonitoringMutation.mutate(m.id)}
                        >
                          Validate
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => onInspectBatch(m.deployment.batch.batchCode)}
                        >
                          View
                        </Button>
                      )}
                    </td>
                  </tr>
                )
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
