import type { ReactNode } from 'react';
import { Sidebar } from '@/components/layout/sidebar';
import { MobileNav } from '@/components/layout/mobile-nav';
import { AiDock } from '@/components/layout/ai-dock';
import { ThemeToggle } from '@/components/theme-toggle';

/**
 * 应用外壳：响应式三档布局
 * - <768px（375 验收档）：单栏 + 顶部栏 + 底部 Tab
 * - ≥768px（平板）：两栏 = 图标侧边栏 + 主内容
 * - ≥1280px（桌面 1440 验收档）：三栏 = 完整侧边栏 + 主内容 + AI 面板
 */
export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div className="md:flex">
      <Sidebar />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* 移动端顶部栏：桌面端由侧边栏/主内容自带的头部替代 */}
        <header className="border-border flex h-14 items-center justify-between border-b px-4 md:hidden">
          <span className="font-semibold">AI 助理</span>
          <ThemeToggle />
        </header>

        {/* pb-20 为移动端底部 Tab 预留空间 */}
        <main className="flex-1 pb-20 md:pb-0">{children}</main>
      </div>

      <AiDock />
      <MobileNav />
    </div>
  );
}
