'use client';

import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Download,
  KeyRound,
  ShieldAlert,
  Sliders,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { ChangePasswordCard } from '@/components/features/ChangePasswordCard';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Label } from '@/components/ui/input';
import { Switch } from '@/components/ui/primitives';
import { useThemeMode } from '@/components/providers/AppProviders';
import type { RuleProfileDefinition, RuleProfileKey } from '@/lib/rule-engine/types';

export function FacultySettingsTab({ currentUserId }: { currentUserId?: string }) {
  const queryClient = useQueryClient();
  const { darkMode, setDarkMode } = useThemeMode();

  const [issuedResetInfo, setIssuedResetInfo] = useState<{
    email: string;
    resetUrl: string;
    emailed: boolean;
  } | null>(null);

  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('ReefTrack2026!');
  const [newUserRole, setNewUserRole] = useState<
    'STUDENT_TECHNICIAN' | 'BFAR_LGU_OFFICIAL' | 'FACULTY_RESEARCHER'
  >('STUDENT_TECHNICIAN');
  const [newUserOrg, setNewUserOrg] = useState('DOrSU ACRPF');

  const [editingRuleKey, setEditingRuleKey] = useState<RuleProfileKey>('TERRACOTTA_KILN');
  const [ruleDraft, setRuleDraft] = useState<RuleProfileDefinition | null>(null);
  const [engineerName, setEngineerName] = useState('');
  const [engineerPrc, setEngineerPrc] = useState('');
  const [engineerDate, setEngineerDate] = useState('');
  const [engineerNotes, setEngineerNotes] = useState('');

  const usersQuery = useQuery({
    queryKey: ['users'],
    queryFn: async () => (await fetch('/api/users')).json(),
  });
  const profilesQuery = useQuery({
    queryKey: ['rule-profiles'],
    queryFn: async () => (await fetch('/api/rules/profiles')).json(),
  });
  const susQuery = useQuery({
    queryKey: ['sus-evaluations'],
    queryFn: async () => (await fetch('/api/evaluations/sus')).json(),
  });

  useEffect(() => {
    const found = profilesQuery.data?.profiles?.find(
      (p: { key: string }) => p.key === editingRuleKey
    );
    if (found?.rulesJson) {
      setRuleDraft(structuredClone(found.rulesJson as RuleProfileDefinition));
      setEngineerName(found.validatedByEngineerName || '');
      setEngineerPrc(found.engineerPrcLicenseNo || '');
      setEngineerDate(
        found.engineerValidatedAt ? String(found.engineerValidatedAt).slice(0, 10) : ''
      );
      setEngineerNotes(found.engineeringBasisNotes || '');
    }
  }, [profilesQuery.data, editingRuleKey]);

  const updateUserStatusMutation = useMutation({
    mutationFn: async ({ id, accountStatus }: { id: string; accountStatus: string }) => {
      const res = await fetch(`/api/users/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountStatus }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      return data;
    },
    onSuccess: () => {
      toast.success('Account status updated!');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      queryClient.invalidateQueries({ queryKey: ['activity-logs'] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const provisionUserMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: newUserName,
          email: newUserEmail,
          password: newUserPassword,
          role: newUserRole,
          organization: newUserOrg,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      return data;
    },
    onSuccess: () => {
      toast.success(`Provisioned active account for ${newUserEmail}!`);
      setNewUserName('');
      setNewUserEmail('');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['activity-logs'] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const issueResetLinkMutation = useMutation({
    mutationFn: async ({ id, email }: { id: string; email: string }) => {
      const res = await fetch(`/api/users/${id}/reset-link`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      return { email, resetUrl: data.resetUrl as string, emailed: Boolean(data.emailed) };
    },
    onSuccess: (info) => {
      setIssuedResetInfo(info);
      toast.success(`1-hour password reset link generated for ${info.email}!`);
      queryClient.invalidateQueries({ queryKey: ['activity-logs'] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const saveRuleCalibrationMutation = useMutation({
    mutationFn: async () => {
      if (!ruleDraft) return;
      const res = await fetch(`/api/rules/profiles/${editingRuleKey}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: ruleDraft.name,
          description: ruleDraft.description,
          drySumMinOptimal: ruleDraft.drySumMinOptimal,
          drySumMaxOptimal: ruleDraft.drySumMaxOptimal,
          drySumMinAcceptable: ruleDraft.drySumMinAcceptable,
          drySumMaxAcceptable: ruleDraft.drySumMaxAcceptable,
          validatedByEngineerName: engineerName,
          engineerPrcLicenseNo: engineerPrc,
          engineerValidatedAt: engineerDate || null,
          engineeringBasisNotes: engineerNotes,
          parameters: ruleDraft.parameters,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      return data;
    },
    onSuccess: (data) => {
      toast.success(
        `Saved calibrated rules for ${editingRuleKey} (now v${data?.profile?.version}) and logged to Audit Trail!`
      );
      queryClient.invalidateQueries({ queryKey: ['rule-profiles'] });
      queryClient.invalidateQueries({ queryKey: ['activity-logs'] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-gradient-to-r from-[#132b3a] to-[#1d6f82] p-5 text-white">
        <h1 className="font-display text-xl font-extrabold">
          Research Settings, Rule Calibration &amp; Account Administration
        </h1>
        <p className="text-xs text-[#cde7ee]">
          Calibrate civil-engineer-validated clay mixture rules, approve pending access requests, provision technician accounts, and configure workspace preferences.
        </p>
      </div>

      {/* 1. User Provisioning & Pending Approval Queue */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <UserCheck className="h-4 w-4 text-[#1d6f82]" />
              Facility Accounts &amp; Pending Access Requests
            </CardTitle>
            <CardDescription>
              Approve self-registered requests or suspend inactive accounts.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {(usersQuery.data?.users ?? []).map(
              (u: {
                id: string;
                fullName: string;
                email: string;
                role: string;
                accountStatus: string;
                organization: string;
              }) => (
                <div
                  key={u.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3 text-xs"
                >
                  <div>
                    <div className="font-bold">
                      {u.fullName}{' '}
                      <Badge
                        variant={
                          u.accountStatus === 'ACTIVE'
                            ? 'emerald'
                            : u.accountStatus === 'PENDING_APPROVAL'
                              ? 'amber'
                              : 'coral'
                        }
                        className="ml-1"
                      >
                        {u.accountStatus}
                      </Badge>
                    </div>
                    <div className="font-mono text-[11px] text-muted-foreground">
                      {u.email} · {u.role}
                    </div>
                  </div>
                  {u.id !== currentUserId && (
                    <div className="flex flex-wrap gap-1.5">
                      <Button
                        size="sm"
                        variant="soft"
                        onClick={() =>
                          issueResetLinkMutation.mutate({ id: u.id, email: u.email })
                        }
                        title="Generate 1-hour password reset link"
                      >
                        <KeyRound className="h-3.5 w-3.5" /> Reset Link
                      </Button>
                      {u.accountStatus !== 'ACTIVE' && (
                        <Button
                          size="sm"
                          onClick={() =>
                            updateUserStatusMutation.mutate({
                              id: u.id,
                              accountStatus: 'ACTIVE',
                            })
                          }
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                        </Button>
                      )}
                      {u.accountStatus === 'ACTIVE' && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            updateUserStatusMutation.mutate({
                              id: u.id,
                              accountStatus: 'SUSPENDED',
                            })
                          }
                        >
                          <ShieldAlert className="h-3.5 w-3.5" /> Suspend
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              )
            )}

            {issuedResetInfo && (
              <div className="rounded-lg border border-cyan-300 bg-[#e4f3f6] dark:border-cyan-800 dark:bg-cyan-950/40 p-3 text-xs space-y-1.5">
                <div className="font-bold text-[#155a6a] dark:text-cyan-200">
                  One-Time Reset Link for {issuedResetInfo.email} (Expires in 1 Hour)
                </div>
                <div className="flex items-center gap-2">
                  <code className="flex-1 truncate rounded bg-white/80 dark:bg-black/30 px-2 py-1 font-mono text-[11px]">
                    {issuedResetInfo.resetUrl}
                  </code>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      navigator.clipboard.writeText(issuedResetInfo.resetUrl);
                      toast.success('Reset URL copied to clipboard!');
                    }}
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <UserPlus className="h-4 w-4 text-[#df583b]" />
              Directly Provision User Account
            </CardTitle>
            <CardDescription>
              Create an immediately active Student Technician or BFAR/LGU account.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                provisionUserMutation.mutate();
              }}
              className="space-y-3"
            >
              <Input
                required
                placeholder="Full Name"
                value={newUserName}
                onChange={(e) => setNewUserName(e.target.value)}
              />
              <Input
                required
                type="email"
                placeholder="Institutional Email"
                value={newUserEmail}
                onChange={(e) => setNewUserEmail(e.target.value)}
              />
              <Input
                required
                minLength={8}
                placeholder="Initial Password"
                value={newUserPassword}
                onChange={(e) => setNewUserPassword(e.target.value)}
              />
              <select
                value={newUserRole}
                onChange={(e) =>
                  setNewUserRole(
                    e.target.value as
                      | 'STUDENT_TECHNICIAN'
                      | 'BFAR_LGU_OFFICIAL'
                      | 'FACULTY_RESEARCHER'
                  )
                }
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-xs"
              >
                <option value="STUDENT_TECHNICIAN">Student Technician</option>
                <option value="BFAR_LGU_OFFICIAL">BFAR / LGU Official</option>
                <option value="FACULTY_RESEARCHER">Faculty / Researcher</option>
              </select>
              <Input
                required
                placeholder="Organization"
                value={newUserOrg}
                onChange={(e) => setNewUserOrg(e.target.value)}
              />
              <Button
                type="submit"
                className="w-full"
                disabled={provisionUserMutation.isPending}
              >
                Create Active Account
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* 2. Editable Rule-Based Engine Threshold Calibration */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Sliders className="h-4 w-4 text-[#1d6f82]" />
              Calibrate Rule-Based Mixture Thresholds
            </CardTitle>
            <CardDescription>
              Update civil-engineer-validated optimal ranges &amp; scoring weights. Every update increments profile version and writes to Activity Logs.
            </CardDescription>
          </div>
          <div className="flex gap-1.5">
            {(['TERRACOTTA_KILN', 'STABILIZED_CLAY'] as const).map((k) => (
              <Button
                key={k}
                size="sm"
                variant={editingRuleKey === k ? 'default' : 'outline'}
                onClick={() => setEditingRuleKey(k)}
              >
                {k === 'TERRACOTTA_KILN' ? 'ACRPF Terracotta RTP' : 'Stabilized Clay (Ref)'}
              </Button>
            ))}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {ruleDraft && (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border bg-muted/40 text-[10px] uppercase text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2">Parameter</th>
                      <th className="px-3 py-2">Min Opt</th>
                      <th className="px-3 py-2">Max Opt</th>
                      <th className="px-3 py-2">Min Acc</th>
                      <th className="px-3 py-2">Max Acc</th>
                      <th className="px-3 py-2">Weight</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {ruleDraft.parameters.map((param, idx) => (
                      <tr key={param.key}>
                        <td className="px-3 py-2 font-semibold">
                          {param.label} ({param.unit})
                        </td>
                        {(
                          [
                            'minOptimal',
                            'maxOptimal',
                            'minAcceptable',
                            'maxAcceptable',
                            'weight',
                          ] as const
                        ).map((field) => (
                          <td key={field} className="px-2 py-2">
                            <Input
                              type="number"
                              step={param.step}
                              value={param[field]}
                              onChange={(e) => {
                                const val = Number(e.target.value);
                                setRuleDraft((prev) => {
                                  if (!prev) return prev;
                                  const copy = structuredClone(prev);
                                  copy.parameters[idx][field] = val;
                                  return copy;
                                });
                              }}
                              className="h-8 w-20 font-mono text-xs"
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 dark:border-emerald-900 dark:bg-emerald-950/20 p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-900 dark:text-emerald-300">
                  <Award className="h-4 w-4" />
                  Licensed Civil Engineer Validation Certificate
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <Label>Validating Civil Engineer</Label>
                    <Input
                      placeholder="e.g., Engr. Nico D. Dajao, CE"
                      value={engineerName}
                      onChange={(e) => setEngineerName(e.target.value)}
                      className="h-9 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>PRC License No.</Label>
                    <Input
                      placeholder="e.g., PRC-CE-0148291"
                      value={engineerPrc}
                      onChange={(e) => setEngineerPrc(e.target.value)}
                      className="h-9 font-mono text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Validation Date</Label>
                    <Input
                      type="date"
                      value={engineerDate}
                      onChange={(e) => setEngineerDate(e.target.value)}
                      className="h-9 text-xs"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label>Engineering Basis &amp; Remarks</Label>
                  <Input
                    placeholder="Taguibo-Calapagan sintering, porosity retention, marine durability..."
                    value={engineerNotes}
                    onChange={(e) => setEngineerNotes(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <Button
                  onClick={() => saveRuleCalibrationMutation.mutate()}
                  disabled={saveRuleCalibrationMutation.isPending}
                >
                  Save Calibrated Rules &amp; Civil Engineer Sign-Off
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* 3. Chapter IV SUS Summary */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-sm">
              <ClipboardCheck className="h-4 w-4 text-[#df583b]" />
              Chapter IV Usability Evaluation — System Usability Scale (SUS)
            </CardTitle>
            <CardDescription>
              Brooke (1996) 10-item SUS benchmark tracking across Faculty, Technicians, and BFAR/LGU testers (Target ≥ 75).
            </CardDescription>
          </div>
          <Button size="sm" variant="outline" asChild>
            <a href="/api/evaluations/sus?format=csv">
              <Download className="h-3.5 w-3.5" /> Export SUS CSV
            </a>
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {susQuery.data?.summary ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
              <div className="rounded-lg border border-border p-3">
                <div className="text-muted-foreground">Mean SUS Score</div>
                <div className="mt-1 font-mono text-2xl font-extrabold text-[#1d6f82]">
                  {susQuery.data.summary.meanScore}
                </div>
                <Badge
                  variant={susQuery.data.summary.meetsTarget ? 'emerald' : 'amber'}
                  className="mt-1"
                >
                  {susQuery.data.summary.meetsTarget ? 'Meets ≥ 75 Target' : 'Below 75 Target'}
                </Badge>
              </div>
              <div className="rounded-lg border border-border p-3">
                <div className="text-muted-foreground">Responses / SD</div>
                <div className="mt-1 font-mono text-xl font-extrabold">
                  n = {susQuery.data.summary.count}
                </div>
                <div className="text-[11px] font-mono text-muted-foreground">
                  SD ± {susQuery.data.summary.stdDev}
                </div>
              </div>
              {susQuery.data.summary.roleBreakdown.slice(0, 2).map(
                (rb: { role: string; count: number; meanScore: number }) => (
                  <div key={rb.role} className="rounded-lg border border-border p-3">
                    <div className="text-muted-foreground truncate">
                      {rb.role.replace(/_/g, ' ')}
                    </div>
                    <div className="mt-1 font-mono text-xl font-extrabold">
                      {rb.meanScore || '—'}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {rb.count} response(s)
                    </div>
                  </div>
                )
              )}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Loading SUS statistics...</p>
          )}
        </CardContent>
      </Card>

      {/* 4. Self-Service Change Password */}
      <ChangePasswordCard />

      {/* 5. Workspace Appearance & Backup */}
      <Card>
        <CardContent className="p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Switch
              checked={darkMode}
              onCheckedChange={(checked) => {
                setDarkMode(checked);
                fetch('/api/auth/preferences', {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ darkMode: checked }),
                });
              }}
            />
            <div>
              <Label className="text-xs font-bold normal-case text-foreground">
                Deep Ocean Dark Mode
              </Label>
              <p className="text-[11px] text-muted-foreground">
                Switch between crisp coastal light canvas and low-glare ocean night mode.
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" asChild>
            <a href="/api/reports/export/backup">
              <Download className="h-4 w-4" /> Download Full Backup (.json)
            </a>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
