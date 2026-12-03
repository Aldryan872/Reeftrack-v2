'use client';

import React from 'react';
import { motion } from 'framer-motion';

export function HeroPujadaPanorama() {
  return (
    <div className="relative w-full overflow-hidden rounded-sm border border-[#d6e4ea] bg-[#eef4f7] dark:border-[#1f3d4e] dark:bg-[#0d212d]">
      <svg
        viewBox="0 0 1080 340"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-auto w-full block"
        role="img"
        aria-label="Panoramic flat-vector maritime illustration of DOrSU Artificial Clay Reef Production Facility and Pujada Bay deployment vessels"
      >
        {/* Sky gradient band */}
        <rect width="1080" height="175" fill="#EFF4F7" className="dark:fill-[#0e222f]" />

        {/* Soft geometric clouds (reference style) */}
        <motion.g
          animate={{ x: [0, 8, 0] }}
          transition={{ duration: 16, repeat: Infinity, ease: 'easeInOut' }}
        >
          <path
            d="M42 74H268C268 58 250 48 232 50C224 30 194 22 174 36C162 20 128 20 116 40C96 36 74 48 70 62C54 60 42 66 42 74Z"
            fill="#FFFFFF"
            className="dark:fill-[#163242]"
          />
          <path
            d="M415 58H640C640 44 622 36 604 38C594 20 562 14 544 28C532 18 504 22 496 36C474 32 454 42 448 50C430 48 415 52 415 58Z"
            fill="#FFFFFF"
            className="dark:fill-[#163242]"
          />
          <path
            d="M790 80H1048C1048 64 1030 56 1010 58C998 38 964 30 944 46C928 34 894 38 884 54C858 50 832 60 826 70C808 68 790 74 790 80Z"
            fill="#FFFFFF"
            className="dark:fill-[#163242]"
          />
        </motion.g>

        {/* Distant Pujada Bay / Mati City coastal mountains */}
        <path
          d="M0 165L95 130L188 148L298 118L395 152L480 144L565 165H0Z"
          fill="#D2E3EA"
          className="dark:fill-[#143040]"
        />
        <path
          d="M520 165L635 126L742 146L868 112L995 142L1080 132V165H520Z"
          fill="#C3D9E2"
          className="dark:fill-[#173647]"
        />

        {/* Upper ocean horizon band */}
        <rect y="165" width="1080" height="58" fill="#A4CDD8" className="dark:fill-[#194052]" />
        {/* Mid bay water band */}
        <path
          d="M0 223L1080 215V275L0 282V223Z"
          fill="#78AEBD"
          className="dark:fill-[#133545]"
        />
        {/* Deep bay foreground water band */}
        <rect y="274" width="1080" height="66" fill="#4E7E8F" className="dark:fill-[#0d2836]" />

        {/* Subtle geometric underwater reef silhouettes in deep foreground */}
        <g opacity="0.32">
          <polygon points="150,335 174,300 198,308 220,335" fill="#DF583B" />
          <polygon points="184,335 204,310 228,314 246,335" fill="#132B3A" />
          <polygon points="485,335 512,296 544,304 568,335" fill="#DF583B" />
          <polygon points="528,335 552,306 580,312 602,335" fill="#B8DCE3" />
          <polygon points="815,335 842,304 872,312 894,335" fill="#DF583B" />
        </g>

        {/* Crisp horizontal maritime water dashes */}
        <g stroke="#EBF6F9" strokeWidth="1.6" strokeLinecap="round" opacity="0.65">
          <line x1="48" y1="186" x2="110" y2="186" />
          <line x1="255" y1="196" x2="320" y2="196" />
          <line x1="490" y1="184" x2="565" y2="184" />
          <line x1="680" y1="204" x2="735" y2="204" />
          <line x1="88" y1="246" x2="158" y2="246" />
          <line x1="365" y1="252" x2="438" y2="252" />
          <line x1="628" y1="242" x2="710" y2="242" />
          <line x1="910" y1="260" x2="995" y2="260" />
          <line x1="260" y1="302" x2="345" y2="302" />
          <line x1="670" y1="312" x2="758" y2="312" />
        </g>

        {/* RIGHT SHORE: DOrSU ACRPF Coastal Pier, Kiln Shed & Loading Gantry */}
        <g>
          {/* Concrete quay / seawall */}
          <polygon points="745,165 1080,154 1080,185 730,185" fill="#D9E5EA" stroke="#132B3A" strokeWidth="1.5" />
          <rect x="735" y="185" width="345" height="10" fill="#648896" />

          {/* ACRPF Kiln & Clay Curing Shed */}
          <rect x="920" y="114" width="132" height="48" fill="#FFFFFF" stroke="#132B3A" strokeWidth="1.6" />
          <polygon points="914,114 986,92 1058,114" fill="#1D6F82" stroke="#132B3A" strokeWidth="1.6" />
          {/* Kiln chimney */}
          <rect x="1024" y="74" width="16" height="38" fill="#DF583B" stroke="#132B3A" strokeWidth="1.5" />
          <rect x="1021" y="70" width="22" height="6" fill="#132B3A" />
          {/* Curing bay windows */}
          <rect x="936" y="128" width="22" height="16" fill="#B8DCE3" stroke="#132B3A" strokeWidth="1.2" />
          <rect x="968" y="128" width="22" height="16" fill="#B8DCE3" stroke="#132B3A" strokeWidth="1.2" />
          <rect x="1000" y="128" width="32" height="34" fill="#132B3A" />

          {/* Stacked Terracotta Clay Reef Modules on pier */}
          <g>
            <rect x="850" y="146" width="18" height="16" rx="2" fill="#DF583B" stroke="#132B3A" strokeWidth="1.3" />
            <rect x="870" y="146" width="18" height="16" rx="2" fill="#E87A61" stroke="#132B3A" strokeWidth="1.3" />
            <rect x="890" y="146" width="18" height="16" rx="2" fill="#DF583B" stroke="#132B3A" strokeWidth="1.3" />
            <rect x="860" y="130" width="18" height="16" rx="2" fill="#C9482E" stroke="#132B3A" strokeWidth="1.3" />
            <rect x="880" y="130" width="18" height="16" rx="2" fill="#DF583B" stroke="#132B3A" strokeWidth="1.3" />
          </g>

          {/* Harbor Reef-Hoist Crane Gantry (matches reference crane geometry) */}
          <g stroke="#1D6F82" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <line x1="785" y1="164" x2="796" y2="82" />
            <line x1="835" y1="164" x2="824" y2="82" />
            <line x1="791" y1="122" x2="829" y2="122" />
            <line x1="794" y1="100" x2="826" y2="100" />
            <line x1="744" y1="90" x2="875" y2="80" stroke="#DF583B" strokeWidth="3" />
            <line x1="796" y1="82" x2="744" y2="90" stroke="#132B3A" strokeWidth="1.4" />
            <line x1="824" y1="82" x2="875" y2="80" stroke="#132B3A" strokeWidth="1.4" />
          </g>
          {/* Suspended modular clay reef unit */}
          <line x1="756" y1="91" x2="756" y2="132" stroke="#132B3A" strokeWidth="1.4" strokeDasharray="3 2" />
          <polygon points="746,144 756,130 766,144" fill="#DF583B" stroke="#132B3A" strokeWidth="1.4" />
        </g>

        {/* VESSEL 1 (LEFT-CENTER): DOrSU Artificial Reef Barge / Carrier */}
        <motion.g
          animate={{ y: [0, -2.5, 0] }}
          transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
        >
          {/* Hull shadow on water */}
          <ellipse cx="222" cy="236" rx="115" ry="6" fill="#3C6B7C" opacity="0.45" />
          {/* Terracotta lower hull */}
          <path d="M108 214L126 234H316L330 212L108 214Z" fill="#DF583B" stroke="#132B3A" strokeWidth="1.8" />
          {/* Dark navy upper deck hull */}
          <path d="M104 206L108 216H330L334 202H104Z" fill="#132B3A" />
          {/* Deck cargo: clay reef crates & domes */}
          <rect x="136" y="191" width="30" height="14" fill="#E87A61" stroke="#132B3A" strokeWidth="1.3" />
          <rect x="170" y="191" width="30" height="14" fill="#5F95A3" stroke="#132B3A" strokeWidth="1.3" />
          <rect x="204" y="191" width="30" height="14" fill="#DF583B" stroke="#132B3A" strokeWidth="1.3" />
          <rect x="152" y="178" width="28" height="13" fill="#B8DCE3" stroke="#132B3A" strokeWidth="1.3" />
          <rect x="184" y="178" width="28" height="13" fill="#DF583B" stroke="#132B3A" strokeWidth="1.3" />
          {/* Aft bridge & wheelhouse */}
          <rect x="258" y="168" width="44" height="36" fill="#FFFFFF" stroke="#132B3A" strokeWidth="1.6" />
          <rect x="266" y="156" width="26" height="12" fill="#FFFFFF" stroke="#132B3A" strokeWidth="1.5" />
          <rect x="264" y="175" width="32" height="7" fill="#1D6F82" />
          <rect x="280" y="144" width="8" height="12" fill="#DF583B" stroke="#132B3A" strokeWidth="1.3" />
          <line x1="274" y1="156" x2="274" y2="136" stroke="#132B3A" strokeWidth="1.5" />
        </motion.g>

        {/* VESSEL 2 (CENTER): Marine Science Survey & GPS Deployment Boat */}
        <motion.g
          animate={{ y: [0, 3, 0] }}
          transition={{ duration: 3.9, repeat: Infinity, ease: 'easeInOut', delay: 0.6 }}
        >
          <ellipse cx="478" cy="264" rx="58" ry="5" fill="#2A5363" opacity="0.45" />
          <path d="M424 246L436 262H518L532 244H424Z" fill="#132B3A" stroke="#132B3A" strokeWidth="1.6" />
          <path d="M428 255H524L518 262H436L428 255Z" fill="#DF583B" />
          {/* Cabin */}
          <path d="M448 244V218H498L508 244H448Z" fill="#FFFFFF" stroke="#132B3A" strokeWidth="1.6" />
          <polygon points="455,224 494,224 499,233 455,233" fill="#1D6F82" />
          {/* GPS Radar Mast */}
          <line x1="472" y1="218" x2="472" y2="196" stroke="#132B3A" strokeWidth="1.8" />
          <line x1="462" y1="204" x2="482" y2="204" stroke="#132B3A" strokeWidth="1.5" />
          <circle cx="472" cy="194" r="3.5" fill="#DF583B" />
          {/* A-frame stern deploying a reef dome into Pujada Bay */}
          <line x1="432" y1="244" x2="416" y2="218" stroke="#1D6F82" strokeWidth="2.2" />
          <line x1="416" y1="218" x2="416" y2="260" stroke="#132B3A" strokeWidth="1.2" strokeDasharray="3 2" />
        </motion.g>

        {/* VESSEL 3 (MID-RIGHT): BFAR / DOrSU Patrol & Ecological Monitoring Cutter */}
        <motion.g
          animate={{ y: [0, -2, 0] }}
          transition={{ duration: 4.3, repeat: Infinity, ease: 'easeInOut', delay: 1.1 }}
        >
          <ellipse cx="676" cy="226" rx="68" ry="5" fill="#3C6B7C" opacity="0.4" />
          <path d="M614 210L626 224H726L740 206H614Z" fill="#FFFFFF" stroke="#132B3A" strokeWidth="1.6" />
          <path d="M620 218H731L726 224H626L620 218Z" fill="#DF583B" />
          <rect x="646" y="191" width="54" height="17" fill="#FFFFFF" stroke="#132B3A" strokeWidth="1.5" />
          <rect x="653" y="195" width="38" height="6" fill="#1D6F82" />
          <rect x="664" y="182" width="18" height="9" fill="#5F95A3" stroke="#132B3A" strokeWidth="1.3" />
          <line x1="673" y1="182" x2="673" y2="167" stroke="#132B3A" strokeWidth="1.4" />
        </motion.g>

        {/* Subtle GPS Coordinate Tag Overlay inside Hero Frame */}
        <g>
          <rect x="20" y="294" width="314" height="28" rx="4" fill="#132B3A" fillOpacity="0.88" />
          <circle cx="36" cy="308" r="4" fill="#DF583B" />
          <text
            x="48"
            y="312"
            fill="#EBF6F9"
            fontSize="11"
            fontFamily="var(--font-jetbrains), monospace"
            fontWeight="600"
          >
            PUJADA BAY · 6.9124° N, 126.2248° E
          </text>
        </g>
      </svg>
    </div>
  );
}
