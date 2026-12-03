'use client';

import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { sanitizeSpreadsheetCell } from '@/lib/security';
import { formatDateTime } from '@/lib/utils';
import { apiFetchJson } from '@/lib/api-client';

export function FacultyActivityLogsTab() {
  const [activityCategory, setActivityCategory] = useState('ALL');

  const activityQuery = useQuery({
    queryKey: ['activity-logs', activityCategory],
    queryFn: () =>
      apiFetchJson<{
        logs?: {
          id: string;
          action: string;
          category: string;
          summary: string;
          createdAt: string;
          user?: { fullName: string; role: string };
        }[];
      }>(
        `/api/activity-logs${activityCategory !== 'ALL' ? `?category=${activityCategory}` : ''}`
      ),
  });

  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-gradient-to-r from-[#132b3a] to-[#1d6f82] p-5 text-white flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-extrabold">Activity Logs Workspace</h1>
          <p className="text-xs text-[#cde7ee]">
            Immutable audit trail across daily ACRPF operations, batch production, rule calibration, exports, and BFAR compliance stamps.
          </p>
        </div>
        <Button variant="soft" size="sm" asChild>
          <a href="/api/reports/export/backup">
            <Download className="h-3.5 w-3.5" /> Export Archive
          </a>
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {['ALL', 'OPERATIONS', 'CATALOG', 'REPORTS', 'ARCHIVE'].map((cat) => (
          <Button
            key={cat}
            size="sm"
            variant={activityCategory === cat ? 'default' : 'outline'}
            onClick={() => setActivityCategory(cat)}
          >
            {cat === 'ALL' ? 'All Events' : cat}
          </Button>
        ))}
      </div>

      <Card>
        <CardContent className="p-0 divide-y divide-border">
          {(activityQuery.data?.logs ?? []).map(
            (log: {
              id: string;
              action: string;
              category: string;
              summary: string;
              createdAt: string;
              user?: { fullName: string; role: string };
            }) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant="teal">{log.action}</Badge>
                    <span className="font-semibold text-foreground">
                      {log.user?.fullName || 'System'}
                    </span>
                  </div>
                  <p className="mt-1 text-muted-foreground">{log.summary}</p>
                </div>
                <div className="font-mono text-[11px] text-muted-foreground">
                  {formatDateTime(log.createdAt)}
                </div>
              </div>
            )
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function FacultyLoginHistoryTab() {
  const loginHistoryQuery = useQuery({
    queryKey: ['login-history'],
    queryFn: () =>
      apiFetchJson<{
        records?: {
          id: string;
          emailAttempted: string;
          roleSnapshot: string | null;
          createdAt: string;
          deviceLabel: string;
          ipAddress: string | null;
          status: string;
          user?: { fullName: string };
        }[];
      }>('/api/login-history'),
  });

  const handleExportLoginCsv = () => {
    const rows = loginHistoryQuery.data?.records ?? [];
    const header = 'User,Email,Role,Status,Device,IP,Timestamp\n';
    const body = rows
      .map(
        (r: {
          user?: { fullName: string };
          emailAttempted: string;
          roleSnapshot: string | null;
          status: string;
          deviceLabel: string;
          ipAddress: string | null;
          createdAt: string;
        }) =>
          [
            sanitizeSpreadsheetCell(r.user?.fullName || 'Unknown'),
            sanitizeSpreadsheetCell(r.emailAttempted),
            sanitizeSpreadsheetCell(r.roleSnapshot || ''),
            sanitizeSpreadsheetCell(r.status),
            sanitizeSpreadsheetCell(r.deviceLabel),
            sanitizeSpreadsheetCell(r.ipAddress || ''),
            r.createdAt,
          ]
            .map((c) => `"${c.replace(/"/g, '""')}"`)
            .join(',')
      )
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reeftrack-login-history-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl bg-gradient-to-r from-[#132b3a] to-[#1d6f82] p-5 text-white flex items-center justify-between">
        <div>
          <h1 className="font-display text-xl font-extrabold">Login History Workspace</h1>
          <p className="text-xs text-[#cde7ee]">
            Authentication telemetry with device labels, IP addresses, and pending-access block records.
          </p>
        </div>
        <Button size="sm" variant="soft" onClick={handleExportLoginCsv}>
          <Download className="h-3.5 w-3.5" /> Export CSV
        </Button>
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-muted/40 text-[11px] uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">User / Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Login Time</th>
                <th className="px-4 py-3">Device</th>
                <th className="px-4 py-3">IP Address</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(loginHistoryQuery.data?.records ?? []).map(
                (r: {
                  id: string;
                  emailAttempted: string;
                  roleSnapshot: string | null;
                  createdAt: string;
                  deviceLabel: string;
                  ipAddress: string | null;
                  status: string;
                  user?: { fullName: string };
                }) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold">{r.user?.fullName || 'Unregistered'}</div>
                      <div className="font-mono text-[11px] text-muted-foreground">
                        {r.emailAttempted}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-[11px]">{r.roleSnapshot || '—'}</td>
                    <td className="px-4 py-3 font-mono text-[11px]">
                      {formatDateTime(r.createdAt)}
                    </td>
                    <td className="px-4 py-3">{r.deviceLabel}</td>
                    <td className="px-4 py-3 font-mono text-[11px]">{r.ipAddress || '—'}</td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          r.status === 'SUCCESS'
                            ? 'emerald'
                            : r.status === 'PENDING_BLOCKED'
                              ? 'amber'
                              : 'coral'
                        }
                      >
                        {r.status}
                      </Badge>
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
