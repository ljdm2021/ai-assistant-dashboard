'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bot } from 'lucide-react';
import { navItems } from '@/lib/nav-items';
import { ThemeToggle } from '@/components/theme-toggle';

/**
 * 桌面侧边导航：
 * - md（768~1023px）：折叠为图标栏（w-14），平板保留更多内容空间
 * - lg（≥1024px）：完整展开（w-56），显示图标 + 文字
 * sticky + h-dvh：自身固定，不随页面滚动。
 */
export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="border-border bg-card sticky top-0 hidden h-dvh w-14 shrink-0 flex-col border-r md:flex lg:w-56">
      <div className="border-border flex h-14 items-center gap-2 border-b px-3 lg:px-4">
        <Bot className="text-primary size-6 shrink-0" aria-hidden />
        <span className="hidden font-semibold lg:inline">AI 助理</span>
      </div>

      <nav aria-label="主导航" className="flex-1 space-y-1 p-2 lg:p-3">
        {navItems.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              title={label}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors md:justify-center lg:justify-start ${
                active
                  ? 'bg-accent text-accent-foreground font-medium'
                  : 'text-muted-foreground hover:bg-accent/50 hover:text-accent-foreground'
              }`}
            >
              <Icon className="size-5 shrink-0" aria-hidden />
              <span className="hidden lg:inline">{label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-border flex justify-center border-t p-2 lg:justify-start lg:p-3">
        <ThemeToggle />
      </div>
    </aside>
  );
}
