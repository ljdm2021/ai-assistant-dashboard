import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

/**
 * 空状态组件：首次使用引导（自查清单硬性要求）。
 */
export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'border-border flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed px-6 py-16 text-center',
        className,
      )}
    >
      <div className="bg-accent flex size-14 items-center justify-center rounded-2xl">
        <Icon className="text-accent-foreground size-7" aria-hidden />
      </div>
      <div className="space-y-1">
        <p className="font-medium">{title}</p>
        {description && <p className="text-muted-foreground max-w-xs text-sm">{description}</p>}
      </div>
      {action}
    </div>
  );
}

/** 骨架块：固定尺寸占位，防止加载后布局抖动（CLS） */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('bg-muted animate-pulse rounded-lg', className)} aria-hidden />;
}
