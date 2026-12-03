'use client';

import React from 'react';
import { motion } from 'framer-motion';

function FacetFrame({
  side,
  children,
}: {
  side: 'left' | 'right';
  children: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
      className="relative mx-auto w-full max-w-[540px]"
    >
      <div
        className={
          side === 'right'
            ? 'facet-clip-right overflow-hidden bg-[#eef4f7] dark:bg-[#102736] shadow-xs'
            : 'facet-clip-left overflow-hidden bg-[#eef4f7] dark:bg-[#102736] shadow-xs'
        }
      >
        {children}
      </div>
    </motion.div>
  );
}

/** 1. Clay Mixture Formulation */
export function ClayMixScene() {
  return (
    <FacetFrame side="right">
      <svg viewBox="0 0 440 280" fill="none" className="w-full h-auto block">
        <rect width="440" height="170" fill="#EFF4F7" className="dark:fill-[#0e222f]" />
        <rect y="170" width="440" height="110" fill="#A6CFD9" className="dark:fill-[#183e4f]" />
        <path d="M0 218H440V280H0V218Z" fill="#6AA1B1" className="dark:fill-[#123140]" />

        {/* Ingredient Silos: Taguibo 67%, Water 25.2%, Calapagan 3.9%, Fine Sand 3.9% */}
        <g stroke="#132B3A" strokeWidth="1.6">
          <rect x="54" y="66" width="60" height="116" rx="4" fill="#DF583B" />
          <rect x="54" y="138" width="60" height="44" fill="#C44328" />
          <rect x="126" y="96" width="54" height="86" rx="4" fill="#D7ECF0" />
          <rect x="126" y="140" width="54" height="42" fill="#5F95A3" />
          <rect x="192" y="122" width="48" height="60" rx="4" fill="#FFFFFF" />
          <rect x="252" y="122" width="48" height="60" rx="4" fill="#E89E68" />
        </g>

        {/* Ratio labels on silos */}
        <g fontFamily="var(--font-jetbrains), monospace" fontSize="10" fontWeight="700" textAnchor="middle">
          <text x="84" y="96" fill="#FFFFFF">67%</text>
          <text x="84" y="110" fill="#FDECE8" fontSize="7.5">TAGUIBO</text>
          <text x="153" y="120" fill="#132B3A">25.2%</text>
          <text x="153" y="133" fill="#1D6F82" fontSize="7.5">WATER</text>
          <text x="216" y="148" fill="#132B3A">3.9%</text>
          <text x="216" y="160" fill="#556B7A" fontSize="7">CALAP.</text>
          <text x="276" y="148" fill="#132B3A">3.9%</text>
          <text x="276" y="160" fill="#132B3A" fontSize="7">SAND</text>
        </g>

        {/* Mixing hopper funnel + Score Badge */}
        <polygon points="315,96 392,96 376,174 331,174" fill="#132B3A" />
        <polygon points="325,108 382,108 370,164 337,164" fill="#1D6F82" />
        <rect x="312" y="54" width="86" height="28" rx="14" fill="#132B3A" />
        <text x="355" y="72" textAnchor="middle" fill="#7DD3E8" fontSize="10.5" fontFamily="var(--font-jetbrains), monospace" fontWeight="700">
          1040°C · 100
        </text>
        <line x1="70" y1="242" x2="150" y2="242" stroke="#EBF6F9" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
        <line x1="250" y1="254" x2="350" y2="254" stroke="#EBF6F9" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
      </svg>
    </FacetFrame>
  );
}

/** 2. Molding, Curing & Kiln Firing */
export function CuringKilnScene() {
  return (
    <FacetFrame side="left">
      <svg viewBox="0 0 440 280" fill="none" className="w-full h-auto block">
        <rect width="440" height="176" fill="#EFF4F7" className="dark:fill-[#0e222f]" />
        <rect y="176" width="440" height="104" fill="#9BC8D4" className="dark:fill-[#163a4a]" />

        {/* Curing gantry + Terracotta Kiln */}
        <g stroke="#132B3A" strokeWidth="1.7">
          {/* Facility frame */}
          <line x1="58" y1="184" x2="58" y2="66" stroke="#DF583B" strokeWidth="3.2" />
          <line x1="234" y1="184" x2="234" y2="66" stroke="#DF583B" strokeWidth="3.2" />
          <line x1="46" y1="74" x2="252" y2="74" stroke="#DF583B" strokeWidth="3.5" />
          <line x1="58" y1="98" x2="234" y2="98" stroke="#1D6F82" strokeWidth="2" />

          {/* Stacked modular reef domes curing */}
          <path d="M84 184C84 156 128 156 128 184H84Z" fill="#DF583B" />
          <circle cx="106" cy="173" r="5" fill="#132B3A" />
          <path d="M142 184C142 156 186 156 186 184H142Z" fill="#E67A60" />
          <circle cx="164" cy="173" r="5" fill="#132B3A" />
          <path d="M112 154C112 128 156 128 156 154H112Z" fill="#C44328" />
          <circle cx="134" cy="144" r="4.5" fill="#132B3A" />

          {/* Electric/Gas Ceramic Kiln on right */}
          <rect x="276" y="96" width="110" height="88" rx="6" fill="#FFFFFF" />
          <rect x="292" y="114" width="78" height="48" rx="3" fill="#132B3A" />
          {/* Glowing kiln coils */}
          <rect x="304" y="124" width="54" height="28" rx="2" fill="#DF583B" />
          <rect x="352" y="64" width="16" height="32" fill="#5F95A3" />
        </g>

        {/* Temperature & Curing pills */}
        <rect x="282" y="204" width="106" height="24" rx="4" fill="#132B3A" />
        <text x="292" y="220" fill="#F9C5B9" fontSize="10" fontFamily="var(--font-jetbrains), monospace" fontWeight="700">
          24d / 1040°C
        </text>
        <line x1="60" y1="224" x2="178" y2="224" stroke="#EBF6F9" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
        <line x1="115" y1="248" x2="245" y2="248" stroke="#EBF6F9" strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
      </svg>
    </FacetFrame>
  );
}

/** 3. Quality Inspection & Revision Loop */
export function QualityCheckScene() {
  return (
    <FacetFrame side="right">
      <svg viewBox="0 0 440 280" fill="none" className="w-full h-auto block">
        <rect width="440" height="175" fill="#EFF4F7" className="dark:fill-[#0e222f]" />
        <rect y="175" width="440" height="105" fill="#89BCC9" className="dark:fill-[#153949]" />

        {/* Inspection Table + Reef Block */}
        <rect x="78" y="160" width="284" height="16" fill="#132B3A" />
        <rect x="96" y="176" width="14" height="46" fill="#1D6F82" />
        <rect x="330" y="176" width="14" height="46" fill="#1D6F82" />

        {/* Reef Module under Compression & Porosity Gauge */}
        <path d="M138 160C138 108 214 108 214 160H138Z" fill="#DF583B" stroke="#132B3A" strokeWidth="1.8" />
        <circle cx="164" cy="142" r="6" fill="#132B3A" />
        <circle cx="188" cy="142" r="6" fill="#132B3A" />
        <circle cx="176" cy="126" r="5" fill="#132B3A" />

        {/* Pass / Revise Card Stack */}
        <rect x="242" y="72" width="112" height="78" rx="6" fill="#FFFFFF" stroke="#132B3A" strokeWidth="1.6" />
        <circle cx="264" cy="96" r="10" fill="#1D6F82" />
        <path d="M259 96L263 100L270 92" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="282" y="90" width="58" height="6" rx="3" fill="#132B3A" />
        <rect x="282" y="102" width="42" height="5" rx="2.5" fill="#89BCC9" />
        <rect x="256" y="122" width="84" height="16" rx="3" fill="#E4F3F6" />
        <text x="266" y="133" fill="#155A6A" fontSize="9.5" fontFamily="var(--font-jetbrains), monospace" fontWeight="700">
          QC PASSED · v2
        </text>
      </svg>
    </FacetFrame>
  );
}

/** 4. QR-Enabled Batch Traceability */
export function QrBatchScene() {
  return (
    <FacetFrame side="left">
      <svg viewBox="0 0 440 280" fill="none" className="w-full h-auto block">
        <rect width="440" height="280" fill="#EAF3F7" className="dark:fill-[#0f2431]" />
        <polygon points="0,196 440,164 440,280 0,280" fill="#77AEBC" className="dark:fill-[#153848]" />

        {/* Waterproof QR Tag Card */}
        <rect x="92" y="50" width="256" height="176" rx="10" fill="#FFFFFF" stroke="#132B3A" strokeWidth="2" />
        <rect x="92" y="50" width="256" height="36" rx="8" fill="#132B3A" />
        <text x="112" y="73" fill="#FFFFFF" fontSize="12" fontFamily="var(--font-jetbrains), monospace" fontWeight="700">
          RT-2026-001 · DOrSU ACRPF
        </text>

        {/* Stylized QR Matrix */}
        <g fill="#132B3A">
          <rect x="114" y="104" width="26" height="26" rx="2" fill="none" stroke="#132B3A" strokeWidth="4" />
          <rect x="121" y="111" width="12" height="12" />
          <rect x="172" y="104" width="26" height="26" rx="2" fill="none" stroke="#132B3A" strokeWidth="4" />
          <rect x="179" y="111" width="12" height="12" />
          <rect x="114" y="162" width="26" height="26" rx="2" fill="none" stroke="#132B3A" strokeWidth="4" />
          <rect x="121" y="169" width="12" height="12" />
          <rect x="150" y="110" width="10" height="10" />
          <rect x="150" y="136" width="14" height="14" />
          <rect x="172" y="144" width="12" height="12" />
          <rect x="188" y="164" width="12" height="24" />
          <rect x="152" y="166" width="14" height="14" />
        </g>

        {/* Scanning laser sweep */}
        <motion.line
          x1="108"
          x2="206"
          y1="145"
          y2="145"
          stroke="#DF583B"
          strokeWidth="2.6"
          animate={{ y: [-38, 38, -38] }}
          transition={{ duration: 2.8, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* Metadata lines right of QR */}
        <rect x="224" y="106" width="96" height="10" rx="3" fill="#1D6F82" />
        <rect x="224" y="126" width="76" height="8" rx="3" fill="#B8DCE3" />
        <rect x="224" y="144" width="88" height="8" rx="3" fill="#B8DCE3" />
        <rect x="224" y="168" width="96" height="22" rx="4" fill="#FDECE8" />
        <text x="234" y="182" fill="#C44328" fontSize="10" fontFamily="var(--font-jetbrains), monospace" fontWeight="700">
          SCORE: 100 · QR
        </text>
      </svg>
    </FacetFrame>
  );
}

/** 5. Pujada Bay GPS Deployment Vessel */
export function DeploymentBoatScene() {
  return (
    <FacetFrame side="right">
      <svg viewBox="0 0 440 280" fill="none" className="w-full h-auto block">
        <rect width="440" height="162" fill="#EFF4F7" className="dark:fill-[#0e222f]" />
        <path d="M0 162H440V220H0V162Z" fill="#90C2CE" className="dark:fill-[#163c4d]" />
        <path d="M0 218H440V280H0V218Z" fill="#528697" className="dark:fill-[#0f2c3a]" />

        {/* Offshore Research / Deployment Vessel (directly echoes reference Offshore Vessel #5) */}
        <g stroke="#132B3A" strokeWidth="1.7">
          <path d="M78 192L98 214H336L358 188H78Z" fill="#1D6F82" />
          <path d="M88 205H344L336 214H98L88 205Z" fill="#DF583B" />
          {/* Superstructure tower */}
          <rect x="196" y="118" width="90" height="70" fill="#FFFFFF" />
          <rect x="206" y="96" width="66" height="22" fill="#FFFFFF" />
          <rect x="210" y="102" width="58" height="9" fill="#132B3A" />
          <rect x="206" y="132" width="68" height="8" fill="#5F95A3" />
          <rect x="206" y="150" width="68" height="8" fill="#5F95A3" />
          {/* GPS mast */}
          <line x1="238" y1="96" x2="238" y2="62" stroke="#132B3A" strokeWidth="2" />
          <circle cx="238" cy="58" r="5" fill="#DF583B" />
          {/* Aft deck reef crane */}
          <line x1="122" y1="188" x2="104" y2="146" stroke="#DF583B" strokeWidth="3.2" />
          <line x1="104" y1="146" x2="72" y2="162" stroke="#DF583B" strokeWidth="2.8" />
          <line x1="74" y1="162" x2="74" y2="232" stroke="#132B3A" strokeWidth="1.4" strokeDasharray="3 2" />
          <path d="M58 248C58 228 90 228 90 248H58Z" fill="#DF583B" />
        </g>

        {/* GPS Pin Pill */}
        <rect x="242" y="238" width="170" height="24" rx="4" fill="#132B3A" fillOpacity="0.88" />
        <text x="252" y="254" fill="#EBF6F9" fontSize="9.5" fontFamily="var(--font-jetbrains), monospace" fontWeight="700">
          6.9124° N, 126.2248° E
        </text>
      </svg>
    </FacetFrame>
  );
}

/** 6. Ecological Reef Monitoring */
export function ReefMonitoringScene() {
  return (
    <FacetFrame side="left">
      <svg viewBox="0 0 440 280" fill="none" className="w-full h-auto block">
        <rect width="440" height="280" fill="#7AB1C0" className="dark:fill-[#133545]" />
        <path d="M0 198C120 184 280 212 440 194V280H0V198Z" fill="#4B7B8C" className="dark:fill-[#0c2430]" />

        {/* Seabed sand floor */}
        <path d="M0 236C130 226 300 244 440 230V280H0V236Z" fill="#D4C5AE" className="dark:fill-[#2a3b42]" />

        {/* Colonized Clay Reef Domes */}
        <g stroke="#132B3A" strokeWidth="1.7">
          <path d="M96 244C96 178 192 178 192 244H96Z" fill="#DF583B" />
          <circle cx="128" cy="218" r="9" fill="#132B3A" />
          <circle cx="160" cy="218" r="9" fill="#132B3A" />
          <circle cx="144" cy="196" r="7" fill="#132B3A" />

          <path d="M214 244C214 192 296 192 296 244H214Z" fill="#C94B30" />
          <circle cx="242" cy="222" r="7" fill="#132B3A" />
          <circle cx="268" cy="222" r="7" fill="#132B3A" />
        </g>

        {/* Growing Branching Corals (Coral Recruits!) */}
        <g stroke="#FDE2C8" strokeWidth="4" strokeLinecap="round">
          <path d="M126 184V160M126 172L116 162M126 168L136 158" />
          <path d="M168 188V166M168 176L178 168" stroke="#99E2D0" />
          <path d="M254 198V176M254 186L244 176M254 184L264 174" stroke="#F7A072" />
        </g>

        {/* Schooling reef fish silhouettes */}
        <motion.g
          animate={{ x: [0, 14, 0] }}
          transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
          fill="#FFFFFF"
          opacity="0.92"
        >
          <path d="M286 96C296 90 308 90 318 96C308 102 296 102 286 96ZM318 96L326 90V102L318 96Z" />
          <path d="M328 122C336 117 346 117 354 122C346 127 336 127 328 122ZM354 122L360 117V127L354 122Z" />
          <path d="M242 126C250 121 260 121 268 126C260 131 250 131 242 126ZM268 126L274 121V131L268 126Z" />
        </motion.g>

        {/* Growth metric badge */}
        <rect x="26" y="28" width="166" height="44" rx="6" fill="#132B3A" fillOpacity="0.88" />
        <text x="38" y="46" fill="#7DD3E8" fontSize="10" fontFamily="var(--font-jetbrains), monospace" fontWeight="700">
          +84 CORAL RECRUITS
        </text>
        <text x="38" y="62" fill="#FFFFFF" fontSize="9.5" fontFamily="var(--font-jetbrains), monospace">
          AVG GROWTH: 5.4 cm · 74% BIO
        </text>
      </svg>
    </FacetFrame>
  );
}
