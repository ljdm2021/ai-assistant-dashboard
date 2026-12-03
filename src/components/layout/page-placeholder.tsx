import type { LucideIcon } from 'lucide-react';

interface PagePlaceholderProps {
  title: string;
  description: string;
  icon: LucideIcon;
  phase: string;
}

/**
 * 阶段占位页：统一视觉，后续阶段用真实功能替换。
 */
export function PagePlaceholder({ title, description, icon: Icon, phase }: PagePlaceholderProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 px-6 py-24 text-center">
      <div className="bg-accent flex size-16 items-center justify-center rounded-2xl">
        <Icon className="text-accent-foreground size-8" aria-hidden />
      </div>
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">{title}</h1>
        <p className="text-muted-foreground max-w-sm text-sm">{description}</p>
      </div>
      <span className="border-border text-muted-foreground rounded-full border px-3 py-1 text-xs">
        {phase}
      </span>
    </div>
  );
}
