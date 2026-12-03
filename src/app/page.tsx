'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  QrCode,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Wrench,
} from 'lucide-react';
import {
  Anchor,
  Compass,
  Flask,
  FishSimple,
  QrCode as PhQrCode,
  ShieldCheck as PhShieldCheck,
} from '@phosphor-icons/react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  AnimatedCompassIcon,
  AnimatedFlaskIcon,
  AnimatedQrScanIcon,
  AnimatedShieldCheckIcon,
  ReefTrackLogo,
} from '@/components/icons/AnimatedIcons';
import { HeroPujadaPanorama } from '@/components/illustrations/HeroPujadaPanorama';
import {
  ClayMixScene,
  CuringKilnScene,
  DeploymentBoatScene,
  QrBatchScene,
  QualityCheckScene,
  ReefMonitoringScene,
} from '@/components/illustrations/WorkflowIllustrations';
import {
  DEFAULT_MIXTURE_INPUTS,
  DEFAULT_RULE_PROFILES,
} from '@/lib/rule-engine/defaults';
import { evaluateMixture } from '@/lib/rule-engine/evaluateMixture';
import type { MixtureInputs, RuleProfileKey } from '@/lib/rule-engine/types';

const WORKFLOW_STAGES = [
  {
    number: '1.',
    title: 'ACRPF Terracotta RTP Mixture Engine',
    lead: 'Standardized around DOrSU ACRPF’s 67% Taguibo / 3.9% Calapagan / 3.9% Sand / 25.2% Water mix.',
    body: 'Score every Ready-to-Print (RTP) clay batch (~8 kg/brick) and 1,040 °C / 13 hr kiln curve before printing begins, complete with a live 100/200/250 kg weigh-out scaler—while retaining the capstone Stabilized Clay reference profile for comparative research.',
    side: 'right' as const,
    Illustration: ClayMixScene,
    icon: Flask,
  },
  {
    number: '2.',
    title: 'Daily Ledgers, Reyes & China Kilns',
    lead: 'Auto-computed air-dried & fired balances, RTP mass-balance, and dual-kiln firing runs.',
    body: 'Replaces error-prone spreadsheets with deterministic daily brick & clay RTP ledgers, physical inventory audits (Sika infill, cracked, porosity, display), Reyes (29–30 cap) & China (105–164 cap) kiln lot logging, and a Mon–Fri staff rotation roster.',
    side: 'left' as const,
    Illustration: CuringKilnScene,
    icon: Anchor,
  },
  {
    number: '3.',
    title: 'Quality Inspection & Revision',
    lead: 'Built-in QC gates with versioned mixture revision loops.',
    body: 'If a batch fails structural or surface integrity inspection, ReefTrack preserves the failed mix as Revision 1, guides formulation adjustments, and tracks Revision 2 through Faculty validation before any reef unit leaves the facility.',
    side: 'right' as const,
    Illustration: QualityCheckScene,
    icon: PhShieldCheck,
  },
  {
    number: '4.',
    title: 'QR-Enabled Batch Traceability',
    lead: 'Every batch carries a unique scannable identity from yard to sea.',
    body: 'Approved batches automatically generate printable, waterproof-ready QR labels (e.g., RT-2026-001). Scanning via mobile camera or desktop lookup retrieves mixture composition, curing logs, QC history, and deployment sites in seconds.',
    side: 'left' as const,
    Illustration: QrBatchScene,
    icon: PhQrCode,
  },
  {
    number: '5.',
    title: 'Pujada Bay GPS Deployment',
    lead: 'Plot exact seabed coordinates across Mati City marine sanctuaries.',
    body: 'Record partial or full batch deployments with browser GPS fetching or interactive map pin-drops. Visualize reef clusters over Esri Satellite, Terrain, and Pujada Bay MPA boundaries across Manguihay, Bobon, Tamisan, and Dahican.',
    side: 'right' as const,
    Illustration: DeploymentBoatScene,
    icon: Compass,
  },
  {
    number: '6.',
    title: 'Ecological Reef Monitoring',
    lead: 'Correlate clay recipes with real coral recruitment and growth.',
    body: 'Capture post-deployment coral recruit counts, average coral growth (cm), biocolonization percentage, structural integrity, and underwater photo attachments—backed by immutable BFAR / LGU compliance attestations and PDF/Excel reporting.',
    side: 'left' as const,
    Illustration: ReefMonitoringScene,
    icon: FishSimple,
  },
];

export default function LandingPage() {
  const [profileKey, setProfileKey] = useState<RuleProfileKey>('TERRACOTTA_KILN');
  const [inputs, setInputs] = useState<MixtureInputs>(
    DEFAULT_MIXTURE_INPUTS.TERRACOTTA_KILN
  );

  const activeProfile = DEFAULT_RULE_PROFILES[profileKey];
  const evaluation = useMemo(
    () => evaluateMixture(inputs, activeProfile),
    [inputs, activeProfile]
  );

  const handleProfileSwitch = (next: RuleProfileKey) => {
    setProfileKey(next);
    setInputs({ ...DEFAULT_MIXTURE_INPUTS[next] });
  };

  return (
    <div className="min-h-screen bg-white dark:bg-[#0b1b26] transition-colors">
      {/* Signature Maritime Top Accent Bar */}
      <div
        className="h-1.5 w-full bg-gradient-to-r from-[#132b3a] via-[#1d6f82] to-[#5f95a3]"
        aria-hidden="true"
      />

      {/* Full-Bleed Sticky Editorial Top Header */}
      <header className="sticky top-0 z-30 border-b border-[#e5eef2] dark:border-[#1a3444] bg-white/95 dark:bg-[#0b1b26]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1380px] items-center justify-between px-5 sm:px-8 lg:px-10">
          <Link href="/" className="focus:outline-none">
            <ReefTrackLogo />
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-[#4a6270] dark:text-[#9cb6c4]">
            <a
              href="#overview"
              className="text-[#1890d5] dark:text-[#4db8cc] font-semibold"
            >
              Overview
            </a>
            <a
              href="#workflow"
              className="hover:text-[#132b3a] dark:hover:text-white transition-colors"
            >
              Production Flow
            </a>
            <a
              href="#sandbox"
              className="hover:text-[#132b3a] dark:hover:text-white transition-colors"
            >
              Mixture Sandbox
            </a>
            <a
              href="#access"
              className="hover:text-[#132b3a] dark:hover:text-white transition-colors"
            >
              Access Roles
            </a>
            <Link
              href="/scan/RT-2026-001"
              className="inline-flex items-center gap-1 hover:text-[#132b3a] dark:hover:text-white transition-colors"
            >
              <QrCode className="h-3.5 w-3.5 text-[#1d6f82]" />
              Sample QR
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            <Button variant="soft" size="sm" asChild>
              <Link href="/login">Log in</Link>
            </Button>
            <Button variant="sky" size="sm" asChild>
              <Link href="/login?tab=register">Request Access</Link>
            </Button>
          </div>
        </div>
      </header>

      {/* HERO SECTION — Centered Editorial Title + Wide Panoramic Maritime Illustration */}
      <section
        id="overview"
        className="relative bg-gradient-to-b from-[#f6fafb] via-white to-white dark:from-[#0d202d] dark:via-[#0b1b26] dark:to-[#0b1b26]"
      >
        <div className="mx-auto max-w-[1380px] px-5 pt-10 pb-8 sm:px-8 lg:px-10 lg:pt-12">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="mx-auto max-w-3xl text-center"
          >
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#d4e6ed] bg-white dark:border-[#1e3d4f] dark:bg-[#112836] px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1d6f82] dark:text-[#7dd3e8] shadow-2xs">
              <Sparkles className="h-3.5 w-3.5 text-[#df583b]" />
              Davao Oriental State University · Artificial Clay Reefs Production Facility
            </div>

            <h1 className="font-display text-3xl sm:text-4xl lg:text-[3.05rem] font-extrabold tracking-tight text-[#132b3a] dark:text-white leading-[1.1]">
              Artificial reefs we craft &amp; track
            </h1>

            <p className="mx-auto mt-3.5 max-w-2xl text-sm sm:text-base text-[#526a79] dark:text-[#9ab4c2] leading-relaxed">
              A rule-based clay mixture optimization, daily ledger, and QR-enabled batch traceability
              platform guiding every 3D-printed terracotta reef module from DOrSU&apos;s production yard
              to living coral restoration sites in Pujada Bay.
            </p>
          </motion.div>

          {/* Wide Panoramic Flat-Vector Maritime Scene */}
          <motion.div
            initial={{ opacity: 0, scale: 0.99 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.65, delay: 0.12 }}
            className="mt-8"
          >
            <HeroPujadaPanorama />
          </motion.div>

          {/* Crisp Maritime Telemetry Strip */}
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 border-y border-[#e7f0f4] dark:border-[#1a3444] py-4">
            {[
              {
                label: 'ACRPF Terracotta Mix',
                value: '67 : 3.9 : 3.9 : 25.2',
                icon: AnimatedFlaskIcon,
              },
              {
                label: 'Kiln & QR Lot Tracking',
                value: 'Reyes & China · 1,040 °C',
                icon: AnimatedQrScanIcon,
              },
              {
                label: 'Pujada Bay GIS Map',
                value: 'Satellite + MPA',
                icon: AnimatedCompassIcon,
              },
              {
                label: 'BFAR / LGU Compliance',
                value: 'Immutable Audits',
                icon: AnimatedShieldCheckIcon,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="flex items-center gap-3 px-2 py-1"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#edf6f9] dark:bg-[#132d3d] text-[#1d6f82] dark:text-[#66c5d8]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium text-muted-foreground truncate">
                      {item.label}
                    </div>
                    <div className="font-mono text-xs font-bold text-[#132b3a] dark:text-white truncate">
                      {item.value}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ALTERNATING NUMBERED GEOMETRIC-FACET EDITORIAL SECTIONS (1. - 6.) */}
      <section id="workflow" className="relative divide-y divide-[#ebf2f5] dark:divide-[#173040]">
        {WORKFLOW_STAGES.map((stage, idx) => {
          const StageIllustration = stage.Illustration;
          const PhIcon = stage.icon;
          const imageLeft = stage.side === 'left';

          return (
            <div
              key={stage.number}
              className={`relative overflow-hidden ${
                idx % 2 === 1
                  ? 'bg-[#f8fbfc] dark:bg-[#0d1f2b]'
                  : 'bg-white dark:bg-[#0b1b26]'
              }`}
            >
              {/* Signature subtle diagonal geometric background accent line */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-x-0 top-0 h-px opacity-70 ${
                  idx % 2 === 0
                    ? 'bg-gradient-to-r from-transparent via-[#c7dce4] to-transparent -rotate-[0.4deg]'
                    : 'bg-gradient-to-r from-transparent via-[#c7dce4] to-transparent rotate-[0.4deg]'
                }`}
              />

              <div className="mx-auto max-w-[1380px] px-5 py-12 sm:px-8 lg:px-10 lg:py-16">
                <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
                  {/* Editorial Copy Column */}
                  <motion.div
                    initial={{ opacity: 0, x: imageLeft ? 20 : -20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, amount: 0.25 }}
                    transition={{ duration: 0.5 }}
                    className={`lg:col-span-6 ${
                      imageLeft ? 'lg:order-2 lg:pl-6' : 'lg:order-1 lg:pr-6'
                    }`}
                  >
                    <div className="mb-3 inline-flex items-center gap-2 text-[#1d6f82] dark:text-[#66c5d8]">
                      <PhIcon size={22} weight="duotone" />
                      <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em]">
                        ACRPF Lifecycle Stage
                      </span>
                    </div>

                    <h2 className="font-display text-2xl sm:text-[2.1rem] font-extrabold tracking-tight text-[#132b3a] dark:text-white">
                      <span className="mr-1.5 text-[#132b3a] dark:text-[#7dd3e8]">
                        {stage.number}
                      </span>
                      {stage.title}
                    </h2>

                    <p className="mt-4 flex items-start gap-2 text-sm font-bold text-[#132b3a] dark:text-[#e1eff5] leading-snug">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#df583b]" />
                      <span>{stage.lead}</span>
                    </p>

                    <p className="mt-3 text-sm sm:text-[15px] text-[#556b7a] dark:text-[#9bb4c2] leading-[1.75]">
                      {stage.body}
                    </p>
                  </motion.div>

                  {/* Faceted Maritime Vector Illustration Column */}
                  <div
                    className={`lg:col-span-6 ${
                      imageLeft ? 'lg:order-1' : 'lg:order-2'
                    }`}
                  >
                    <StageIllustration />
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* INTERACTIVE LIVE MIXTURE RULE-ENGINE SANDBOX */}
      <section
        id="sandbox"
        className="border-t border-[#e2edf2] dark:border-[#1a3444] bg-[#f4f9fb] dark:bg-[#0e212e]"
      >
        <div className="mx-auto max-w-[1380px] px-5 py-14 sm:px-8 lg:px-10 lg:py-16">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#1d6f82] dark:text-[#66c5d8]">
                <SlidersHorizontal className="h-4 w-4 text-[#df583b]" />
                Interactive Rule-Based Preview
              </div>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#132b3a] dark:text-white">
                Test the Clay Mixture Optimization Engine
              </h2>
              <p className="mt-1 text-sm text-muted-foreground max-w-2xl">
                Test DOrSU ACRPF&apos;s primary 67% Taguibo / 3.9% Calapagan / 3.9% Sand / 25.2% Water
                terracotta kiln profile (1,040 °C / 13 hrs) or switch to the capstone Stabilized Clay reference profile.
              </p>
            </div>

            <div className="inline-flex rounded-lg border border-border bg-card p-1 self-start">
              {(['TERRACOTTA_KILN', 'STABILIZED_CLAY'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleProfileSwitch(key)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    profileKey === key
                      ? 'bg-[#1d6f82] text-white shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {key === 'TERRACOTTA_KILN'
                    ? 'ACRPF Terracotta RTP (Primary)'
                    : 'Stabilized Clay (Capstone Ref)'}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-7 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Sliders */}
            <div className="lg:col-span-7 rounded-xl border border-border bg-card p-5 sm:p-6 space-y-5">
              {activeProfile.parameters.map((param) => {
                const evalParam = evaluation.parameters.find(
                  (p) => p.key === param.key
                );
                const val = inputs[param.key] ?? param.minOptimal;
                return (
                  <div key={param.key} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-foreground">
                        {param.label}{' '}
                        <span className="font-normal text-muted-foreground">
                          (Optimal {param.minOptimal}–{param.maxOptimal}
                          {param.unit === '%' ? '%' : ` ${param.unit}`})
                        </span>
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-bold tabular-nums text-[#132b3a] dark:text-white">
                          {val}
                          {param.unit === '%' ? '%' : ` ${param.unit}`}
                        </span>
                        <Badge
                          variant={
                            evalParam?.status === 'PASS'
                              ? 'emerald'
                              : evalParam?.status === 'WARN'
                                ? 'amber'
                                : 'coral'
                          }
                        >
                          {evalParam?.status}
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
                      aria-label={param.label}
                      className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-[#dce9ee] dark:bg-[#1b3a4c] accent-[#1d6f82]"
                    />
                  </div>
                );
              })}

              <div className="flex items-center justify-between rounded-lg bg-muted/70 px-3.5 py-2.5 text-xs">
                <span className="font-medium text-muted-foreground">
                  {activeProfile.drySumLabel}
                </span>
                <span className="font-mono font-bold tabular-nums">
                  {evaluation.dryMixSum}% ({evaluation.dryMixStatus})
                </span>
              </div>
            </div>

            {/* Live Score Card */}
            <div className="lg:col-span-5 flex flex-col justify-between rounded-xl border border-border bg-card p-6">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Evaluated Suitability
                  </span>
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

                <div className="mt-5 flex items-baseline gap-2">
                  <motion.span
                    key={evaluation.totalScore}
                    initial={{ scale: 0.9, opacity: 0.7 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                    className="font-mono text-5xl font-extrabold tabular-nums text-[#132b3a] dark:text-white"
                  >
                    {evaluation.totalScore}
                  </motion.span>
                  <span className="font-mono text-lg font-semibold text-muted-foreground">
                    / 100
                  </span>
                </div>

                <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-muted">
                  <motion.div
                    className={`h-full rounded-full ${
                      evaluation.suitability === 'OPTIMAL'
                        ? 'bg-[#1d6f82]'
                        : evaluation.suitability === 'ACCEPTABLE'
                          ? 'bg-amber-500'
                          : 'bg-[#df583b]'
                    }`}
                    animate={{ width: `${evaluation.totalScore}%` }}
                    transition={{ duration: 0.35 }}
                  />
                </div>

                <div className="mt-5 space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Rule Engine Recommendations
                  </div>
                  {evaluation.summaryRecommendations.slice(0, 3).map((rec, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-2 rounded-md border border-border/70 bg-muted/40 p-2.5 text-xs text-foreground leading-relaxed"
                    >
                      <CheckCircle2
                        className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                          evaluation.suitability === 'OPTIMAL'
                            ? 'text-emerald-600'
                            : 'text-[#df583b]'
                        }`}
                      />
                      <span>{rec}</span>
                    </div>
                  ))}
                </div>
              </div>

              <Button asChild className="mt-6 w-full" variant="default">
                <Link href="/login">
                  Save &amp; Create Tracked Batch
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* CHOOSE USER ACCESS TYPE (3 Role-Coded Gateways) */}
      <section
        id="access"
        className="border-t border-[#e5eef2] dark:border-[#1a3444] bg-white dark:bg-[#0b1b26]"
      >
        <div className="mx-auto max-w-[1380px] px-5 py-14 sm:px-8 lg:px-10 lg:py-16">
          <div className="text-center">
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#132b3a] dark:text-white">
              Choose User Access Type
            </h2>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Role-Based Access Control (NIST RBAC) tailored to DOrSU ACRPF operations and regulatory oversight.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                role: 'FACULTY_RESEARCHER',
                title: 'Faculty / Researcher',
                subtitle: 'Full Facility & Rule Administration',
                desc: 'Validate batches & QC inspections, manage daily brick & clay RTP ledgers, schedule staff rotations, calibrate mixture thresholds, and export research analytics.',
                accent: 'border-t-[#1d6f82]',
                iconBg: 'bg-[#e6f3f6] text-[#1d6f82] dark:bg-[#143444] dark:text-[#7dd3e8]',
                Icon: FlaskConical,
              },
              {
                role: 'STUDENT_TECHNICIAN',
                title: 'Student Technician',
                subtitle: 'Mobile-First Production & Field App',
                desc: 'View Today’s ACRPF Shift, log daily printed bricks, clay RTP mixes, and Reyes/China kiln runs, scan QR labels, and plot Pujada Bay GPS deployments.',
                accent: 'border-t-[#2a7b88]',
                iconBg: 'bg-[#e9f5f3] text-[#1f6a63] dark:bg-[#143638] dark:text-[#6ee7b7]',
                Icon: Wrench,
              },
              {
                role: 'BFAR_LGU_OFFICIAL',
                title: 'BFAR / LGU Officials',
                subtitle: 'Read-Only Inspection & Compliance Audit',
                desc: 'Inspect validated batches, Reyes & China kiln yields, Pujada Bay deployment maps, and stamp immutable compliance audits without altering production records.',
                accent: 'border-t-[#df583b]',
                iconBg: 'bg-[#fdece8] text-[#c44328] dark:bg-[#3a1d19] dark:text-[#fca5a5]',
                Icon: ShieldCheck,
              },
            ].map((card) => {
              const Icon = card.Icon;
              return (
                <Link
                  key={card.role}
                  href={`/login?role=${card.role}`}
                  className={`group flex flex-col justify-between rounded-xl border border-border border-t-4 ${card.accent} bg-card p-6 transition-all hover:-translate-y-1 hover:shadow-md`}
                >
                  <div>
                    <div
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-lg ${card.iconBg}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 font-display text-lg font-bold text-foreground">
                      {card.title}
                    </h3>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {card.subtitle}
                    </div>
                    <p className="mt-2.5 text-xs text-muted-foreground leading-relaxed">
                      {card.desc}
                    </p>
                  </div>
                  <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#1d6f82] dark:text-[#66c5d8] group-hover:gap-2.5 transition-all">
                    Enter Workspace <ArrowRight className="h-3.5 w-3.5" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Full-Bleed Editorial Footer */}
      <footer className="border-t border-[#e5eef2] dark:border-[#1a3444] bg-[#132b3a] text-xs text-[#b9d4df]">
        <div className="mx-auto flex max-w-[1380px] flex-col gap-3 px-5 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-10">
          <div>
            <div className="font-display text-sm font-bold text-white">
              ReefTrack V2 · Davao Oriental State University
            </div>
            <div className="mt-0.5 text-[11px] text-[#8eb2c2]">
              Artificial Clay Reefs Production Facility (ACRPF) · Guang-guang, Dahican, City of Mati, Davao Oriental
            </div>
          </div>
          <div className="font-mono text-[11px] text-[#8eb2c2]">
            Next.js · Framer Motion · Prisma PostgreSQL · Leaflet GIS
          </div>
        </div>
      </footer>
    </div>
  );
}
