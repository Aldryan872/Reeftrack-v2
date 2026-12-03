'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Edit3, Printer, Users } from 'lucide-react';
import { toast } from 'sonner';
import type { RotationTaskCategory, ScheduleTemplateType } from '@prisma/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Label } from '@/components/ui/input';

interface RosterSlot {
  id: string;
  taskCategory: RotationTaskCategory;
  dayOfWeek: number;
  assignedNames: string;
  backupNames: string | null;
  isWfh: boolean;
  targetText: string;
  remarks: string | null;
}

interface RosterSchedule {
  id: string;
  name: string;
  templateType: ScheduleTemplateType;
  isActive: boolean;
  dailyBrickTarget: number;
  dailyClayTargetKg: number;
  dryMixFormulaNote: string;
  slots: RosterSlot[];
}

const TASK_META: Record<RotationTaskCategory, { number: string; title: string; subtitle: string }> = {
  PRINTING: {
    number: '1',
    title: 'Printing of Bricks',
    subtitle: '3D terracotta extrusion & base-board staging',
  },
  WET_MIXING_KNEADING: {
    number: '2',
    title: 'Wet Mixing / Kneading of Clay',
    subtitle: 'Soaking & vacuum kneading into Ready-to-Print (RTP) paste',
  },
  DRY_GRINDING_MIXING: {
    number: '3',
    title: 'Dry Grinding & Mixing of Clay',
    subtitle: 'Taguibo clay, Calapagan clay, and fine sand dry preparation',
  },
};

const DAYS = [
  { dow: 1, label: 'Monday', short: 'Mon' },
  { dow: 2, label: 'Tuesday', short: 'Tue' },
  { dow: 3, label: 'Wednesday', short: 'Wed' },
  { dow: 4, label: 'Thursday', short: 'Thu' },
  { dow: 5, label: 'Friday', short: 'Fri' },
];

export function StaffRosterPanel({ readOnly = false }: { readOnly?: boolean }) {
  const queryClient = useQueryClient();
  const [editingSlot, setEditingSlot] = useState<RosterSlot | null>(null);
  const [editAssigned, setEditAssigned] = useState('');
  const [editBackup, setEditBackup] = useState('');
  const [editIsWfh, setEditIsWfh] = useState(false);
  const [editTarget, setEditTarget] = useState('');
  const [editRemarks, setEditRemarks] = useState('');

  const rosterQuery = useQuery({
    queryKey: ['acrpf-roster'],
    queryFn: async () => (await fetch('/api/acrpf/roster')).json(),
  });

  const switchTemplateMutation = useMutation({
    mutationFn: async (templateType: ScheduleTemplateType) => {
      const res = await fetch('/api/acrpf/roster', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ templateType }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to switch schedule');
      return data;
    },
    onSuccess: (data) => {
      toast.success(`Switched active roster to ${data.activeSchedule.name}`);
      queryClient.invalidateQueries({ queryKey: ['acrpf-roster'] });
      queryClient.invalidateQueries({ queryKey: ['acrpf-brick-logs'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updateSlotMutation = useMutation({
    mutationFn: async () => {
      if (!editingSlot) return;
      const res = await fetch('/api/acrpf/roster', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slotId: editingSlot.id,
          assignedNames: editAssigned,
          backupNames: editBackup || null,
          isWfh: editIsWfh,
          targetText: editTarget,
          remarks: editRemarks || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to update slot');
      return data;
    },
    onSuccess: () => {
      toast.success('Staff rotation slot updated!');
      setEditingSlot(null);
      queryClient.invalidateQueries({ queryKey: ['acrpf-roster'] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const activeSchedule: RosterSchedule | null = rosterQuery.data?.activeSchedule ?? null;
  const todayDow: number = rosterQuery.data?.today?.dayOfWeek ?? 1;
  const todayLabel: string = rosterQuery.data?.today?.effectiveDayName ?? 'Monday';
  const isWeekend: boolean = Boolean(rosterQuery.data?.today?.isWeekend);

  const openEditor = (slot: RosterSlot) => {
    if (readOnly) return;
    setEditingSlot(slot);
    setEditAssigned(slot.assignedNames);
    setEditBackup(slot.backupNames || '');
    setEditIsWfh(slot.isWfh);
    setEditTarget(slot.targetText);
    setEditRemarks(slot.remarks || '');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-extrabold text-foreground">
            Weekly Staff Task Rotation Roster
          </h2>
          <p className="text-xs text-muted-foreground">
            DOrSU ACRPF 5-person production rotation (Niño, Ross, Edward, Carlo, Aljon) synchronized directly to Technicians&apos; mobile &ldquo;Today&apos;s Shift&rdquo; view.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!readOnly && activeSchedule && (
            <div className="inline-flex rounded-lg border border-border bg-muted/60 p-1">
              {(
                [
                  { key: 'FOUR_DAY_WFH_20', label: '4-Day + Fri WFH (20 / 250kg)' },
                  { key: 'FIVE_DAY_16', label: '5-Day Standard (16 / 200kg)' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  disabled={switchTemplateMutation.isPending}
                  onClick={() => switchTemplateMutation.mutate(opt.key)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    activeSchedule.templateType === opt.key
                      ? 'bg-[#1d6f82] text-white shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
          <Button size="sm" variant="outline" onClick={() => window.print()}>
            <Printer className="h-3.5 w-3.5" /> Print Wall Roster
          </Button>
        </div>
      </div>

      {activeSchedule && (
        <Card className="border-[#1d6f82]/30">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <CalendarDays className="h-4 w-4 text-[#1d6f82]" />
                  {activeSchedule.name}
                </CardTitle>
                <CardDescription className="mt-0.5 font-mono text-[11px]">
                  {activeSchedule.dryMixFormulaNote}
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="teal">
                  <Users className="mr-1 h-3 w-3" /> {activeSchedule.dailyBrickTarget} bricks/day
                </Badge>
                <Badge variant="emerald">{activeSchedule.dailyClayTargetKg} kg clay/day</Badge>
                <Badge variant="amber">
                  {isWeekend ? `Next Shift: ${todayLabel}` : `Today: ${todayLabel}`}
                </Badge>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-y border-border bg-muted/50 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-3 py-3 min-w-[175px]">Production Task</th>
                  {DAYS.map((d) => (
                    <th
                      key={d.dow}
                      className={`px-2 py-3 text-center min-w-[96px] ${
                        d.dow === todayDow
                          ? 'bg-[#e4f3f6] text-[#132b3a] dark:bg-[#143444] dark:text-[#7dd3e8]'
                          : ''
                      }`}
                    >
                      {d.label}
                      {d.dow === todayDow && (
                        <span className="ml-1 inline-block rounded bg-[#1d6f82] px-1 py-0.5 text-[9px] text-white">
                          {isWeekend ? 'NEXT' : 'TODAY'}
                        </span>
                      )}
                    </th>
                  ))}
                  <th className="px-3 py-3 min-w-[155px]">Daily Target &amp; Formula</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(
                  ['PRINTING', 'WET_MIXING_KNEADING', 'DRY_GRINDING_MIXING'] as RotationTaskCategory[]
                ).map((cat) => {
                  const meta = TASK_META[cat];
                  const rowSlots = activeSchedule.slots.filter((s) => s.taskCategory === cat);
                  const sampleTarget = rowSlots.find((s) => !s.isWfh)?.targetText || '—';
                  const sampleRemark = rowSlots.find((s) => s.remarks)?.remarks;
                  return (
                    <tr key={cat} className="hover:bg-muted/20">
                      <td className="px-4 py-3.5 align-top">
                        <div className="flex items-start gap-2.5">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#132b3a] font-mono text-xs font-bold text-white">
                            {meta.number}
                          </span>
                          <div>
                            <div className="font-bold text-foreground">{meta.title}</div>
                            <div className="text-[11px] text-muted-foreground">{meta.subtitle}</div>
                          </div>
                        </div>
                      </td>
                      {DAYS.map((d) => {
                        const slot = rowSlots.find((s) => s.dayOfWeek === d.dow);
                        const isToday = d.dow === todayDow;
                        return (
                          <td
                            key={d.dow}
                            className={`px-2.5 py-3 text-center align-middle ${
                              isToday ? 'bg-[#f1f8fa] dark:bg-[#102938]/55' : ''
                            }`}
                          >
                            {slot ? (
                              <button
                                type="button"
                                disabled={readOnly}
                                onClick={() => openEditor(slot)}
                                className={`group w-full rounded-lg border px-2.5 py-2 text-center transition-all ${
                                  slot.isWfh
                                    ? 'border-amber-400/50 bg-amber-50/80 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200'
                                    : 'border-border/70 bg-white/85 text-foreground hover:border-[#1d6f82] dark:bg-card'
                                } ${readOnly ? 'cursor-default' : 'cursor-pointer'}`}
                                title={readOnly ? undefined : 'Click to edit staff assignment'}
                              >
                                <div className="font-semibold text-xs leading-snug flex items-center justify-center gap-1">
                                  <span>{slot.assignedNames}</span>
                                  {!readOnly && (
                                    <Edit3 className="h-2.5 w-2.5 opacity-0 group-hover:opacity-70 text-[#1d6f82]" />
                                  )}
                                </div>
                                {slot.backupNames && (
                                  <div className="mt-0.5 text-[10px] font-medium text-[#1d6f82] dark:text-[#7dd3e8]">
                                    Alt: ({slot.backupNames})
                                  </div>
                                )}
                                {slot.isWfh && (
                                  <div className="mt-0.5 text-[9px] font-bold uppercase tracking-wider">
                                    Work From Home
                                  </div>
                                )}
                              </button>
                            ) : (
                              '—'
                            )}
                          </td>
                        );
                      })}
                      <td className="px-4 py-3.5 align-middle">
                        <div className="font-mono text-xs font-bold text-[#132b3a] dark:text-white">
                          {sampleTarget}
                        </div>
                        {sampleRemark && (
                          <div className="mt-0.5 font-mono text-[10px] text-[#1d6f82] dark:text-[#7dd3e8]">
                            {sampleRemark}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* Inline Slot Edit Drawer */}
      {editingSlot && !readOnly && (
        <Card className="border-[#1d6f82] bg-[#f4f9fa] dark:bg-[#102533]">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">
              Edit Assignment — {TASK_META[editingSlot.taskCategory].title} (
              {DAYS.find((d) => d.dow === editingSlot.dayOfWeek)?.label})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateSlotMutation.mutate();
              }}
              className="grid grid-cols-1 gap-3 sm:grid-cols-4"
            >
              <div>
                <Label className="text-[11px]">Primary Assigned Staff</Label>
                <Input
                  required
                  value={editAssigned}
                  onChange={(e) => setEditAssigned(e.target.value)}
                />
              </div>
              <div>
                <Label className="text-[11px]">Alternate / Rotation Partner</Label>
                <Input
                  value={editBackup}
                  onChange={(e) => setEditBackup(e.target.value)}
                  placeholder="Optional (e.g. Aljon)"
                />
              </div>
              <div>
                <Label className="text-[11px]">Target Text</Label>
                <Input
                  value={editTarget}
                  onChange={(e) => setEditTarget(e.target.value)}
                />
              </div>
              <div>
                <Label className="text-[11px]">Remarks / Ratio Note</Label>
                <Input
                  value={editRemarks}
                  onChange={(e) => setEditRemarks(e.target.value)}
                />
              </div>
              <div className="sm:col-span-4 flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editIsWfh}
                    onChange={(e) => setEditIsWfh(e.target.checked)}
                    className="h-4 w-4 accent-[#1d6f82]"
                  />
                  Mark day as Work-From-Home (WFH)
                </label>
                <div className="flex gap-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => setEditingSlot(null)}>
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" disabled={updateSlotMutation.isPending}>
                    Save Assignment
                  </Button>
                </div>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
