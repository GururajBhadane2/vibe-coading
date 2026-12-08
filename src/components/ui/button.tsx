import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
  {
    variants: {
      variant: {
        default:
          'bg-gradient-to-b from-emerald-500 to-emerald-600 text-white shadow-[0_1px_2px_rgba(5,150,105,0.35),inset_0_1px_0_rgba(255,255,255,0.2)] hover:from-emerald-600 hover:to-emerald-700 active:scale-[0.985]',
        navy: 'bg-gradient-to-b from-slate-800 to-[#0B1220] text-white shadow-[0_2px_6px_rgba(11,18,32,0.25),inset_0_1px_0_rgba(255,255,255,0.12)] hover:from-slate-900 hover:to-slate-950 active:scale-[0.985]',
        outline:
          'border border-slate-200/90 bg-white text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:bg-slate-50 hover:border-slate-300 hover:text-slate-900',
        secondary: 'bg-emerald-50 text-emerald-700 border border-emerald-200/60 hover:bg-emerald-100',
        ghost: 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900',
        destructive: 'bg-gradient-to-b from-rose-500 to-rose-600 text-white shadow-xs hover:from-rose-600 hover:to-rose-700',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-8 rounded-lg px-3 text-xs',
        lg: 'h-11 rounded-xl px-6 text-base',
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
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
);
Button.displayName = 'Button';
