import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide transition-colors',
  {
    variants: {
      variant: {
        default:
          'border-transparent bg-[var(--ocean-teal)]/12 text-[var(--ocean-teal)] dark:bg-[#39a9bf]/20 dark:text-[#7dd3e8]',
        emerald:
          'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300',
        amber:
          'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-300',
        coral:
          'border-orange-200 bg-[#fdece8] text-[#b93b21] dark:border-orange-900/60 dark:bg-orange-950/60 dark:text-orange-300',
        teal: 'border-cyan-200 bg-[#e4f3f6] text-[#155a6a] dark:border-cyan-800/60 dark:bg-cyan-950/60 dark:text-cyan-300',
        slate:
          'border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300',
        outline: 'border-border text-foreground',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
