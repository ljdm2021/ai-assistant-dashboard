import type { ButtonHTMLAttributes, ComponentProps, TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

/**
 * 轻量 UI 基础组件（阶段二所需最小集）。
 * shadcn/ui 全量引入推迟到组件需求变多时，避免与现有语义 token 体系冲突。
 */

const buttonVariants = {
  base: 'inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors disabled:pointer-events-none disabled:opacity-50',
  variant: {
    primary: 'bg-primary text-primary-foreground hover:opacity-90',
    outline: 'border border-border hover:bg-accent hover:text-accent-foreground',
    ghost: 'hover:bg-accent hover:text-accent-foreground',
    destructive: 'bg-destructive text-white hover:opacity-90',
  },
  size: {
    default: '',
    sm: 'px-2.5 py-1.5 text-xs',
    icon: 'size-8 p-0',
  },
} as const;

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof buttonVariants.variant;
  size?: keyof typeof buttonVariants.size;
}

export function Button({
  className,
  variant = 'primary',
  size = 'default',
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        buttonVariants.base,
        buttonVariants.variant[variant],
        buttonVariants.size[size],
        className,
      )}
      {...props}
    />
  );
}

// ComponentProps 含 ref：React 19 下 ref 可作为普通 prop 透传到原生 input
export function Input({ className, ...props }: ComponentProps<'input'>) {
  return (
    <input
      className={cn(
        'border-border bg-background placeholder:text-muted-foreground focus-visible:border-primary w-full rounded-lg border px-3 py-2 text-sm transition-colors outline-none',
        className,
      )}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        'border-border bg-background placeholder:text-muted-foreground focus-visible:border-primary w-full rounded-lg border px-3 py-2 text-sm transition-colors outline-none',
        className,
      )}
      {...props}
    />
  );
}

export const selectClassName =
  'rounded-lg border border-border bg-background px-2.5 py-2 text-sm outline-none focus-visible:border-primary';
