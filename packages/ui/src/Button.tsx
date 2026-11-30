import { cva, type VariantProps } from 'class-variance-authority';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cn } from './utils';

export const buttonVariants = cva(
  [
    'inline-flex cursor-pointer select-none items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold',
    'transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-out',
    'hover:-translate-y-0.5 hover:shadow-lg active:translate-y-0 active:scale-[0.97]',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 focus-visible:ring-offset-2',
    'disabled:pointer-events-none disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:shadow-sm',
    'dark:focus-visible:ring-offset-slate-900',
  ].join(' '),
  {
    variants: {
      variant: {
        primary:
          'bg-teal-700 text-white shadow-md shadow-teal-900/20 hover:bg-teal-800 hover:shadow-teal-900/30 focus-visible:ring-teal-500 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400',
        secondary:
          'border border-slate-300 bg-white text-slate-800 shadow-sm hover:-translate-y-0.5 hover:border-teal-500 hover:text-teal-700 focus-visible:ring-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-teal-400 dark:hover:text-teal-300',
        ghost: 'text-slate-700 hover:bg-slate-100 focus-visible:ring-slate-400 dark:text-slate-200 dark:hover:bg-slate-800',
        coral:
          'bg-coral-600 text-white shadow-md shadow-coral-900/20 hover:bg-coral-700 hover:shadow-coral-900/30 focus-visible:ring-coral-400 dark:bg-coral-500 dark:text-slate-950 dark:hover:bg-coral-400',
        danger: 'bg-rose-600 text-white shadow-md shadow-rose-900/20 hover:bg-rose-700 focus-visible:ring-rose-400',
        outlineLight:
          'rounded-xl border border-white/50 bg-white/10 text-white backdrop-blur-sm hover:bg-white/20 focus-visible:ring-white/60',
      },
      size: {
        xs: 'h-8 px-2.5 text-xs',
        sm: 'h-9 px-3',
        md: 'min-h-11 px-5',
        lg: 'min-h-12 px-6 text-base',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  children?: ReactNode;
}

export function Button({ className, variant, size, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
