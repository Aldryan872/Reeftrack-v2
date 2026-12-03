import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { BatchStatus, UserRole } from '@prisma/client';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getRoleHomePath(role: UserRole): string {
  switch (role) {
    case 'FACULTY_RESEARCHER':
      return '/faculty';
    case 'STUDENT_TECHNICIAN':
      return '/technician';
    case 'BFAR_LGU_OFFICIAL':
      return '/bfar';
  }
}

export function getRoleDisplayLabel(role: UserRole): string {
  switch (role) {
    case 'FACULTY_RESEARCHER':
      return 'Faculty / Researcher';
    case 'STUDENT_TECHNICIAN':
      return 'Student Technician';
    case 'BFAR_LGU_OFFICIAL':
      return 'BFAR / LGU Official';
  }
}

export const BATCH_STATUS_META: Record<
  BatchStatus,
  { label: string; shortLabel: string; tone: 'teal' | 'amber' | 'coral' | 'emerald' | 'slate' }
> = {
  DRAFT_PENDING_REVIEW: { label: 'Pending Review', shortLabel: 'Draft', tone: 'amber' },
  REVISION_REQUIRED: { label: 'Revision Required', shortLabel: 'Revise', tone: 'coral' },
  CURING: { label: 'Curing / Firing', shortLabel: 'Curing', tone: 'teal' },
  QC_INSPECTION: { label: 'QC Inspection', shortLabel: 'QC Queue', tone: 'amber' },
  QC_FAILED: { label: 'QC Failed — Revise Mix', shortLabel: 'QC Failed', tone: 'coral' },
  VALIDATED_READY: { label: 'Validated & Ready', shortLabel: 'Ready', tone: 'emerald' },
  PARTIALLY_DEPLOYED: { label: 'Partially Deployed', shortLabel: 'Partial', tone: 'teal' },
  FULLY_DEPLOYED: { label: 'Fully Deployed', shortLabel: 'Deployed', tone: 'emerald' },
  ARCHIVED: { label: 'Archived', shortLabel: 'Archived', tone: 'slate' },
};

export function formatShortDate(input: string | Date | null | undefined): string {
  if (!input) return '—';
  const d = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(input: string | Date | null | undefined): string {
  if (!input) return '—';
  const d = typeof input === 'string' ? new Date(input) : input;
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
