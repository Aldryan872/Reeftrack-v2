import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] cursor-pointer',
  {
    variants: {
      variant: {
        default:
          'bg-[var(--ocean-teal)] text-white shadow-xs hover:bg-[#175b6b]',
        sky: 'bg-[#1890d5] text-white shadow-xs hover:bg-[#147bb8]',
        coral:
          'bg-[var(--terracotta)] text-white shadow-xs hover:bg-[var(--terracotta-deep)]',
        navy: 'bg-[var(--ocean-navy)] text-white shadow-xs hover:opacity-90 dark:bg-[#39a9bf] dark:text-[#07131c]',
        soft: 'bg-[#e7f4fa] text-[#146c94] hover:bg-[#d7ecf6] dark:bg-[#163445] dark:text-[#7dd3e8]',
        outline:
          'border border-border bg-background hover:bg-muted text-foreground',
        secondary:
          'bg-secondary text-secondary-foreground hover:bg-secondary/80',
        ghost: 'hover:bg-muted text-foreground',
        destructive:
          'bg-destructive text-destructive-foreground shadow-xs hover:bg-[var(--terracotta-deep)]',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-8 rounded-md px-3 text-xs',
        lg: 'h-11 rounded-md px-6 text-sm font-semibold',
        icon: 'h-9 w-9',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot : 'button';
  return (
    <Comp className={cn(buttonVariants({ variant, size, className }))} {...props} />
  );
}
