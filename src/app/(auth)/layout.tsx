import type { ReactNode } from 'react';

/**
 * 登录/授权页面布局：居中卡片，不套用 dashboard 外壳。
 */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="bg-background flex min-h-dvh items-center justify-center p-6">
      {/* main 地标：无障碍要求（Lighthouse landmark-one-main） */}
      <main className="w-full max-w-sm">{children}</main>
    </div>
  );
}
