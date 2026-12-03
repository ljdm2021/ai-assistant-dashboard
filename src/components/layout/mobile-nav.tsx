'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { navItems } from '@/lib/nav-items';

/**
 * 移动端底部 Tab 导航（<768px）：
 * - fixed 定位不占文档流，主内容区需预留 pb（由 layout 的 main pb-20 承担）
 * - safe-area 兼容 iPhone 底部安全区
 */
export function MobileNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="底部导航"
      className="border-border bg-card fixed inset-x-0 bottom-0 z-50 flex border-t pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {navItems.map(({ href, label, icon: Icon }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? 'page' : undefined}
            className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-xs transition-colors ${
              active ? 'text-primary' : 'text-muted-foreground'
            }`}
          >
            <Icon className="size-5" aria-hidden />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
