'use client';

import { Moon, Sun } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';

/**
 * 明暗切换按钮。
 * mounted 守卫：SSR 与客户端首帧无法得知当前主题（主题由内联脚本在客户端设置），
 * 提前渲染图标会造成水合不一致，因此在挂载前渲染占位。
 */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  return (
    <button
      type="button"
      aria-label="切换深色模式"
      onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
      className="border-border text-muted-foreground hover:bg-accent hover:text-accent-foreground flex size-9 items-center justify-center rounded-lg border transition-colors"
    >
      {mounted && resolvedTheme === 'dark' ? (
        <Sun className="size-4" aria-hidden />
      ) : (
        <Moon className="size-4" aria-hidden />
      )}
    </button>
  );
}
