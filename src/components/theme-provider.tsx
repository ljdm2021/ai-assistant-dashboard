'use client';

import { ThemeProvider as NextThemesProvider } from 'next-themes';

/**
 * 主题 Provider：
 * - attribute="class"：在 <html> 上切换 .dark，配合 globals.css 的 @custom-variant dark
 * - defaultTheme="system" + enableSystem：默认跟随系统偏好
 * - disableTransitionOnChange：切换瞬间禁用过渡动画，避免颜色渐变闪烁
 * 防 FOUC 由 next-themes 注入的阻塞内联脚本负责（在 HTML 到达浏览器前设置 class）。
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      {children}
    </NextThemesProvider>
  );
}
