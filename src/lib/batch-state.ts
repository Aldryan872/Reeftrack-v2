import type { BatchStatus } from '@prisma/client';

export const TERMINAL_OR_DEPLOYED_STATUSES = new Set<BatchStatus>([
  'PARTIALLY_DEPLOYED',
  'FULLY_DEPLOYED',
  'ARCHIVED',
]);

export const REVISABLE_STATUSES = new Set<BatchStatus>([
  'DRAFT_PENDING_REVIEW',
  'REVISION_REQUIRED',
  'CURING',
  'QC_INSPECTION',
  'QC_FAILED',
]);

export const QC_ELIGIBLE_STATUSES = new Set<BatchStatus>([
  'CURING',
  'QC_INSPECTION',
  'QC_FAILED',
]);

export const DEPLOYABLE_STATUSES = new Set<BatchStatus>([
  'VALIDATED_READY',
  'PARTIALLY_DEPLOYED',
]);

export function safeDecodeUriComponent(raw: string): string | null {
  try {
    return decodeURIComponent(raw).trim();
  } catch {
    return null;
  }
}

export function isValidIsoDateString(value: string): boolean {
  const trimmed = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/.exec(trimmed);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return false;
  }
  return !Number.isNaN(Date.parse(trimmed));
}

export function parseSafePagination(
  searchParams: URLSearchParams,
  options: { defaultPageSize?: number; maxPageSize?: number; limitParamName?: 'pageSize' | 'limit' } = {}
):
  | { ok: true; page: number; pageSize: number }
  | { ok: false; error: string } {
  const defaultPageSize = options.defaultPageSize ?? 50;
  const maxPageSize = options.maxPageSize ?? 100;
  const limitKey = options.limitParamName ?? 'pageSize';

  const rawPage = searchParams.get('page');
  const rawLimit = searchParams.get(limitKey);

  let page = 1;
  if (rawPage !== null && rawPage.trim() !== '') {
    if (!/^\d+$/.test(rawPage.trim())) {
      return { ok: false, error: 'Invalid "page" query parameter; expected positive integer.' };
    }
    const parsedPage = Number(rawPage.trim());
    if (!Number.isSafeInteger(parsedPage) || parsedPage < 1) {
      return { ok: false, error: '"page" query parameter must be >= 1.' };
    }
    page = parsedPage;
  }

  let pageSize = defaultPageSize;
  if (rawLimit !== null && rawLimit.trim() !== '') {
    if (!/^\d+$/.test(rawLimit.trim())) {
      return {
        ok: false,
        error: `Invalid "${limitKey}" query parameter; expected positive integer.`,
      };
    }
    const parsedLimit = Number(rawLimit.trim());
    if (!Number.isSafeInteger(parsedLimit) || parsedLimit < 1) {
      return { ok: false, error: `"${limitKey}" query parameter must be >= 1.` };
    }
    pageSize = Math.min(maxPageSize, parsedLimit);
  }

  return { ok: true, page, pageSize };
}
