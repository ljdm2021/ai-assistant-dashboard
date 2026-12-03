import { LogOut } from 'lucide-react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser, signOut } from '@/lib/auth';
import { githubOAuthEnabled } from '@/lib/env';

export const metadata: Metadata = { title: '设置' };

export default async function SettingsPage() {
  const session = await getCurrentUser();
  // middleware 已保证登录，此处兜底
  if (!session?.user) {
    redirect('/login');
  }
  const user = session.user;

  async function handleSignOut() {
    'use server';
    await signOut({ redirectTo: '/login' });
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-4 md:p-6">
      <header>
        <h1 className="text-2xl font-semibold">设置</h1>
        <p className="text-muted-foreground mt-1 text-sm">账户信息与偏好</p>
      </header>

      <section aria-label="账户信息" className="border-border bg-card rounded-xl border p-5">
        <h2 className="text-muted-foreground mb-4 text-sm font-medium">账户</h2>
        <div className="flex items-center gap-4">
          {user.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.image} alt="" className="size-12 rounded-full" />
          ) : (
            <div className="bg-accent text-accent-foreground flex size-12 items-center justify-center rounded-full text-lg font-semibold">
              {(user.name ?? user.email ?? '?')[0]?.toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate font-medium">{user.name ?? '未命名用户'}</p>
            <p className="text-muted-foreground truncate text-sm">{user.email}</p>
          </div>
        </div>
        <div className="border-border text-muted-foreground mt-4 space-y-1 border-t pt-4 text-xs">
          <p>用户 ID：{user.id}</p>
          <p>
            登录方式：
            {githubOAuthEnabled ? 'GitHub OAuth / 开发登录' : '开发登录（未配置 GitHub OAuth）'}
          </p>
        </div>
      </section>

      <section aria-label="外观" className="border-border bg-card rounded-xl border p-5">
        <h2 className="text-muted-foreground mb-2 text-sm font-medium">外观</h2>
        <p className="text-sm">
          深色模式可通过侧边栏（桌面/平板）或顶部栏（移动端）的月亮/太阳按钮切换，跟随系统偏好并持久化。
        </p>
      </section>

      <form action={handleSignOut}>
        <button
          type="submit"
          className="border-border text-destructive hover:bg-destructive/10 flex items-center gap-2 rounded-lg border px-4 py-2 text-sm transition-colors"
        >
          <LogOut className="size-4" aria-hidden />
          退出登录
        </button>
      </form>
    </div>
  );
}
