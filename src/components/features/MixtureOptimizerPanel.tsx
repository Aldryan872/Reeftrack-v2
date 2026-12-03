'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { CheckCircle2, AlertTriangle, PlusCircle, RotateCcw, Scale } from 'lucide-react';
import { Flask } from '@phosphor-icons/react';
import { toast } from 'sonner';
import {
  ACRPF_KG_PER_MINI_BRICK,
  ACRPF_KG_PER_STANDARD_BRICK,
  DEFAULT_MIXTURE_INPUTS,
  DEFAULT_PRIMARY_PROFILE_KEY,
  DEFAULT_RULE_PROFILES,
} from '@/lib/rule-engine/defaults';
import { evaluateMixture } from '@/lib/rule-engine/evaluateMixture';
import type {
  MixtureInputs,
  RuleProfileDefinition,
  RuleProfileKey,
} from '@/lib/rule-engine/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input, Label, Textarea } from '@/components/ui/input';

export function MixtureOptimizerPanel({
  allowCreateBatch = true,
  onBatchCreated,
}: {
  allowCreateBatch?: boolean;
  onBatchCreated?: (batchCode: string) => void;
}) {
  const queryClient = useQueryClient();
  const [profileKey, setProfileKey] = useState<RuleProfileKey>(DEFAULT_PRIMARY_PROFILE_KEY);
  const [inputs, setInputs] = useState<MixtureInputs>({
    ...DEFAULT_MIXTURE_INPUTS[DEFAULT_PRIMARY_PROFILE_KEY],
  });
  const [batchWeightKg, setBatchWeightKg] = useState<number>(200);
  const [title, setTitle] = useState('');
  const [totalUnits, setTotalUnits] = useState(29);
  const [notes, setNotes] = useState('');

  const profilesQuery = useQuery({
    queryKey: ['rule-profiles'],
    queryFn: async () => {
      const res = await fetch('/api/rules/profiles');
      return res.json();
    },
  });

  const activeProfile: RuleProfileDefinition = useMemo(() => {
    const dbMatch = profilesQuery.data?.profiles?.find(
      (p: { key: string; rulesJson: RuleProfileDefinition }) => p.key === profileKey
    );
    return (dbMatch?.rulesJson as RuleProfileDefinition) || DEFAULT_RULE_PROFILES[profileKey];
  }, [profilesQuery.data, profileKey]);

  const activeVersion =
    profilesQuery.data?.profiles?.find((p: { key: string }) => p.key === profileKey)
      ?.version ?? 1;

  const evaluation = useMemo(
    () => evaluateMixture(inputs, activeProfile),
    [inputs, activeProfile]
  );

  const createBatchMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/batches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          profileKey,
          totalUnits,
          inputs,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create batch');
      return data;
    },
    onSuccess: (data) => {
      toast.success(
        `Batch ${data.batch.batchCode} registered (Score ${data.evaluation.totalScore}/100)!`
      );
      setTitle('');
      setNotes('');
      queryClient.invalidateQueries({ queryKey: ['batches'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      onBatchCreated?.(data.batch.batchCode);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const switchProfile = (next: RuleProfileKey) => {
    setProfileKey(next);
    setInputs({ ...DEFAULT_MIXTURE_INPUTS[next] });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 font-display text-lg font-bold">
            <Flask size={22} weight="duotone" className="text-[#1d6f82]" />
            Rule-Based Clay Mixture Optimizer
          </h3>
          <p className="text-xs text-muted-foreground">
            Active rule profile v{activeVersion} · {activeProfile.description}
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-border bg-muted/60 p-1">
          {(['TERRACOTTA_KILN', 'STABILIZED_CLAY'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => switchProfile(k)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                profileKey === k
                  ? 'bg-[#1d6f82] text-white shadow-xs'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {k === 'TERRACOTTA_KILN'
                ? 'ACRPF Terracotta RTP (Primary)'
                : 'Stabilized Clay (Capstone Ref)'}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Parameter Inputs */}
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-sm">Mixture Parameters &amp; Thresholds</CardTitle>
              <CardDescription>
                Adjust proportions or enter exact measured values to run real-time evaluation.
              </CardDescription>
            </div>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setInputs({ ...DEFAULT_MIXTURE_INPUTS[profileKey] })}
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset Optimal
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {activeProfile.parameters.map((param) => {
              const pEval = evaluation.parameters.find((p) => p.key === param.key);
              const val = inputs[param.key] ?? param.minOptimal;
              return (
                <div
                  key={param.key}
                  className="rounded-lg border border-border/80 bg-muted/25 p-3.5 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold text-foreground">
                        {param.label}
                      </span>
                      <span className="ml-2 text-[11px] text-muted-foreground">
                        Optimal {param.minOptimal}–{param.maxOptimal}
                        {param.unit === '%' ? '%' : ` ${param.unit}`} · Wt {param.weight}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        step={param.step}
                        value={val}
                        onChange={(e) =>
                          setInputs((prev) => ({
                            ...prev,
                            [param.key]: Number(e.target.value),
                          }))
                        }
                        className="h-7 w-20 font-mono text-xs text-right tabular-nums"
                      />
                      <span className="text-xs font-mono text-muted-foreground w-8">
                        {param.unit}
                      </span>
                      <Badge
                        variant={
                          pEval?.status === 'PASS'
                            ? 'emerald'
                            : pEval?.status === 'WARN'
                              ? 'amber'
                              : 'coral'
                        }
                      >
                        {pEval?.status}
                      </Badge>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={param.sliderMin}
                    max={param.sliderMax}
                    step={param.step}
                    value={val}
                    onChange={(e) =>
                      setInputs((prev) => ({
                        ...prev,
                        [param.key]: Number(e.target.value),
                      }))
                    }
                    className="h-1.5 w-full cursor-pointer accent-[#1d6f82]"
                  />
                  {pEval && pEval.status !== 'PASS' && (
                    <p className="text-[11px] text-[#c44328] dark:text-orange-300">
                      {pEval.recommendation}
                    </p>
                  )}
                </div>
              );
            })}

            <div className="flex items-center justify-between rounded-lg border border-border bg-muted/50 px-4 py-2.5 text-xs">
              <span className="font-medium">{activeProfile.drySumLabel}</span>
              <Badge
                variant={
                  evaluation.dryMixStatus === 'PASS'
                    ? 'emerald'
                    : evaluation.dryMixStatus === 'WARN'
                      ? 'amber'
                      : 'coral'
                }
              >
                {evaluation.dryMixSum}% · {evaluation.dryMixStatus}
              </Badge>
            </div>

            {profileKey === 'TERRACOTTA_KILN' && (
              <div className="rounded-xl border border-[#1d6f82]/25 bg-[#f0f7f9] p-4 space-y-3 dark:bg-[#132b3a]/40">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Scale className="h-4 w-4 text-[#1d6f82]" />
                    <span className="text-xs font-bold text-[#132b3a] dark:text-white">
                      Shop-Floor RTP Batch Weight Scaler (Taguibo / Calapagan / Sand / Water)
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {[100, 200, 250].map((kg) => (
                      <button
                        key={kg}
                        type="button"
                        onClick={() => setBatchWeightKg(kg)}
                        className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-bold transition-colors cursor-pointer ${
                          batchWeightKg === kg
                            ? 'bg-[#1d6f82] text-white'
                            : 'bg-white text-[#132b3a] border border-border hover:bg-muted dark:bg-card dark:text-foreground'
                        }`}
                      >
                        {kg} kg
                      </button>
                    ))}
                    <Input
                      type="number"
                      min={10}
                      max={2000}
                      step={10}
                      value={batchWeightKg}
                      onChange={(e) => setBatchWeightKg(Math.max(10, Number(e.target.value) || 100))}
                      className="h-7 w-20 font-mono text-xs text-right bg-white dark:bg-card"
                      aria-label="Custom batch weight in kg"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    { label: 'Taguibo Clay', pct: inputs.taguiboClayPct ?? 67.0 },
                    { label: 'Calapagan Clay', pct: inputs.calapaganClayPct ?? 3.9 },
                    { label: 'Fine Sand', pct: inputs.fineSandPct ?? 3.9 },
                    { label: 'Soaking Water', pct: inputs.waterPct ?? 25.2 },
                  ].map((ing) => (
                    <div
                      key={ing.label}
                      className="rounded-lg border border-border/70 bg-white/90 px-3 py-2 dark:bg-card"
                    >
                      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                        {ing.label}
                      </p>
                      <p className="font-mono text-sm font-extrabold text-[#132b3a] dark:text-white tabular-nums">
                        {((batchWeightKg * ing.pct) / 100).toFixed(1)} kg
                      </p>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                  <span>
                    Estimated Yield:{' '}
                    <strong className="font-mono text-[#132b3a] dark:text-white">
                      ~{Math.floor(batchWeightKg / ACRPF_KG_PER_STANDARD_BRICK)} standard bricks
                    </strong>{' '}
                    (@ 8.0 kg/brick) or{' '}
                    <strong className="font-mono text-[#132b3a] dark:text-white">
                      ~{Math.round(batchWeightKg / ACRPF_KG_PER_MINI_BRICK)} mini display bricks
                    </strong>
                  </span>
                  <span className="font-mono text-[10px]">
                    DOrSU Ref: 67 : 3.9 : 3.9 : 25.2
                  </span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Score Result & Create Batch Form */}
        <div className="lg:col-span-5 space-y-5">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm">Suitability Evaluation</CardTitle>
                <Badge
                  variant={
                    evaluation.suitability === 'OPTIMAL'
                      ? 'emerald'
                      : evaluation.suitability === 'ACCEPTABLE'
                        ? 'amber'
                        : 'coral'
                  }
                >
                  {evaluation.suitability.replace('_', ' ')}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-baseline gap-2">
                <motion.span
                  key={evaluation.totalScore}
                  initial={{ scale: 0.92 }}
                  animate={{ scale: 1 }}
                  className="font-mono text-4xl font-extrabold tabular-nums text-[#132b3a] dark:text-white"
                >
                  {evaluation.totalScore}
                </motion.span>
                <span className="font-mono text-sm text-muted-foreground">/ 100 pts</span>
              </div>

              <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                <motion.div
                  className={`h-full rounded-full ${
                    evaluation.suitability === 'OPTIMAL'
                      ? 'bg-[#1d6f82]'
                      : evaluation.suitability === 'ACCEPTABLE'
                        ? 'bg-amber-500'
                        : 'bg-[#df583b]'
                  }`}
                  animate={{ width: `${evaluation.totalScore}%` }}
                />
              </div>

              <div className="space-y-2">
                {evaluation.summaryRecommendations.map((tip, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-2 rounded-md border border-border bg-muted/40 p-2.5 text-xs leading-relaxed"
                  >
                    {evaluation.suitability === 'OPTIMAL' ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#df583b]" />
                    )}
                    <span>{tip}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {allowCreateBatch && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Register Production Batch</CardTitle>
                <CardDescription>
                  Automatically assigns a unique RT-2026-XXX batch ID and scannable QR code.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    createBatchMutation.mutate();
                  }}
                  className="space-y-3"
                >
                  <div className="space-y-1">
                    <Label htmlFor="batch-title">Batch Title / Target Site</Label>
                    <Input
                      id="batch-title"
                      required
                      placeholder="e.g., Pujada Bay — Brgy. Bobon Cluster C"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="batch-units">Planned Reef Units</Label>
                    <Input
                      id="batch-units"
                      type="number"
                      min={1}
                      max={1000}
                      value={totalUnits}
                      onChange={(e) => setTotalUnits(Number(e.target.value))}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="batch-notes">Production Notes</Label>
                    <Textarea
                      id="batch-notes"
                      placeholder="Mold type, curing bay assignment, clay source..."
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                    />
                  </div>
                  <Button
                    type="submit"
                    className="w-full"
                    disabled={createBatchMutation.isPending || !title.trim()}
                  >
                    <PlusCircle className="h-4 w-4" />
                    {createBatchMutation.isPending
                      ? 'Saving Batch & Generating QR...'
                      : 'Create Batch & Generate QR'}
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
