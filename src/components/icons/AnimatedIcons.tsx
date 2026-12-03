'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface AnimatedIconProps {
  className?: string;
  active?: boolean;
}

/**
 * Geometric Maritime ReefTrack Emblem (echoing minimal ARS nautical brand mark)
 */
export function ReefTrackLogo({
  className,
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <svg
        width="34"
        height="34"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-hidden="true"
      >
        <polygon points="4,8 26,4 32,20 14,32 4,24" fill="#E4F2F6" />
        <polygon points="8,14 18,6 28,14 24,26 12,26" fill="#1D6F82" />
        <polygon points="13,18 18,12 23,18 20,25 16,25" fill="#DF583B" />
        <path
          d="M5 27.5C9 25.5 13 29.5 18 27.5C23 25.5 27 29.5 31 27.5"
          stroke="#132B3A"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
      {!compact && (
        <div className="leading-none">
          <div className="font-display text-base font-extrabold tracking-tight text-[#132B3A] dark:text-white">
            REEF<span className="text-[#1D6F82] dark:text-[#4DB8CC]">TRACK</span>
          </div>
          <div className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#5F95A3]">
            DOrSU · ACRPF
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Motion-driven QR Scanner icon (shadcn directory pqoqubbw / lucide-animated pattern)
 */
export function AnimatedQrScanIcon({ className, active }: AnimatedIconProps) {
  return (
    <motion.svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('h-5 w-5', className)}
      whileHover="hover"
      animate={active ? 'hover' : 'rest'}
    >
      <path d="M3 7V5a2 2 0 0 1 2-2h2" />
      <path d="M17 3h2a2 2 0 0 1 2 2v2" />
      <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
      <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
      <rect x="7" y="7" width="4" height="4" rx="0.6" />
      <rect x="13" y="7" width="4" height="4" rx="0.6" />
      <rect x="7" y="13" width="4" height="4" rx="0.6" />
      <motion.line
        x1="4"
        x2="20"
        y1="12"
        y2="12"
        stroke="#DF583B"
        strokeWidth="2"
        variants={{
          rest: { y: 0, opacity: 0.7 },
          hover: {
            y: [-5, 5, -5],
            opacity: 1,
            transition: { duration: 1.4, repeat: Infinity, ease: 'easeInOut' },
          },
        }}
      />
    </motion.svg>
  );
}

/**
 * Motion-driven GPS Compass icon
 */
export function AnimatedCompassIcon({ className, active }: AnimatedIconProps) {
  return (
    <motion.svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('h-5 w-5', className)}
      whileHover="hover"
      animate={active ? 'hover' : 'rest'}
    >
      <circle cx="12" cy="12" r="9.5" />
      <motion.polygon
        points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"
        fill="currentColor"
        fillOpacity="0.18"
        variants={{
          rest: { rotate: 0 },
          hover: {
            rotate: [0, 35, -15, 0],
            transition: { duration: 0.85, ease: 'easeInOut' },
          },
        }}
        style={{ originX: '12px', originY: '12px' }}
      />
    </motion.svg>
  );
}

/**
 * Motion-driven Compliance Shield Check icon
 */
export function AnimatedShieldCheckIcon({ className, active }: AnimatedIconProps) {
  return (
    <motion.svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('h-5 w-5', className)}
      whileHover="hover"
      animate={active ? 'hover' : 'rest'}
    >
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" fill="currentColor" fillOpacity="0.1" />
      <motion.path
        d="M9 12.2l2.1 2.1L15.4 10"
        variants={{
          rest: { pathLength: 1 },
          hover: {
            pathLength: [0, 1],
            transition: { duration: 0.45, ease: 'easeOut' },
          },
        }}
      />
    </motion.svg>
  );
}

/**
 * Motion-driven Mixture Flask icon
 */
export function AnimatedFlaskIcon({ className, active }: AnimatedIconProps) {
  return (
    <motion.svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('h-5 w-5', className)}
      whileHover="hover"
      animate={active ? 'hover' : 'rest'}
    >
      <path d="M10 2v6.3L4.7 17.5A2.5 2.5 0 0 0 6.9 21h10.2a2.5 2.5 0 0 0 2.2-3.5L14 8.3V2" />
      <path d="M8.5 2h7" />
      <path d="M6.5 15.5h11" />
      <motion.circle
        cx="10.5"
        cy="18"
        r="1"
        fill="currentColor"
        variants={{
          rest: { y: 0, opacity: 0.6 },
          hover: {
            y: [-1, -4, -1],
            opacity: [0.4, 1, 0.4],
            transition: { duration: 1.1, repeat: Infinity },
          },
        }}
      />
      <motion.circle
        cx="14"
        cy="17"
        r="0.8"
        fill="#DF583B"
        variants={{
          rest: { y: 0, opacity: 0.8 },
          hover: {
            y: [0, -3.5, 0],
            transition: { duration: 0.9, repeat: Infinity, delay: 0.25 },
          },
        }}
      />
    </motion.svg>
  );
}

/**
 * Motion-driven Ocean Waves icon
 */
export function AnimatedWavesIcon({ className }: AnimatedIconProps) {
  return (
    <motion.svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn('h-5 w-5', className)}
      whileHover="hover"
    >
      <motion.path
        d="M2 8c2-2 4-2 6 0s4 2 6 0 4-2 6 0"
        variants={{
          hover: { x: [0, 2, 0], transition: { duration: 1.1, repeat: Infinity } },
        }}
      />
      <motion.path
        d="M2 14c2-2 4-2 6 0s4 2 6 0 4-2 6 0"
        variants={{
          hover: { x: [0, -2, 0], transition: { duration: 1.1, repeat: Infinity } },
        }}
      />
      <motion.path
        d="M2 20c2-2 4-2 6 0s4 2 6 0 4-2 6 0"
        variants={{
          hover: { x: [0, 2, 0], transition: { duration: 1.1, repeat: Infinity } },
        }}
      />
    </motion.svg>
  );
}
