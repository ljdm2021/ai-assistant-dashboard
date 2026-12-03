import { Bot } from 'lucide-react';
import type { Metadata } from 'next';
import { signIn } from '@/lib/auth';
import { githubOAuthEnabled } from '@/lib/env';

export const metadata: Metadata = {
  title: '登录',
  description: '登录 AI 助理 Dashboard，管理你的待办、日程与 AI 对话',
};

interface LoginPageProps {
  searchParams: Promise<{ callbackUrl?: string; error?: string }>;
}

const ERROR_MESSAGES: Record<string, string> = {
  OAuthSignin: 'GitHub 登录发起失败，请重试',
  OAuthCallback: 'GitHub 回调处理失败，请重试',
  OAuthAccountNotLinked: '该邮箱已用其他方式登录过',
  AccessDenied: '登录被拒绝',
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { callbackUrl, error } = await searchParams;
  // 只允许站内路径，防开放重定向
  const redirectTo = callbackUrl?.startsWith('/') ? callbackUrl : '/';
  // ALLOW_DEV_LOGIN=1 供 E2E/预览环境在生产构建下显式开启开发登录
  const isDevLoginAvailable =
    process.env.NODE_ENV !== 'production' || process.env.ALLOW_DEV_LOGIN === '1';

  async function loginWithGitHub() {
    'use server';
    await signIn('github', { redirectTo });
  }

  async function loginAsDev() {
    'use server';
    await signIn('dev', { redirectTo });
  }

  return (
    <div className="border-border bg-card rounded-2xl border p-8 shadow-sm">
      <div className="flex flex-col items-center gap-2 text-center">
        <div className="bg-accent flex size-12 items-center justify-center rounded-2xl">
          <Bot className="text-accent-foreground size-7" aria-hidden />
        </div>
        <h1 className="text-xl font-semibold">登录 AI 助理 Dashboard</h1>
        <p className="text-muted-foreground text-sm">管理你的待办、日程与 AI 对话</p>
      </div>

      {error && (
        <p
          role="alert"
          className="bg-destructive/10 text-destructive mt-4 rounded-lg px-3 py-2 text-center text-sm"
        >
          {ERROR_MESSAGES[error] ?? '登录失败，请重试'}
        </p>
      )}

      <div className="mt-6 flex flex-col gap-3">
        {githubOAuthEnabled && (
          <form action={loginWithGitHub}>
            <button
              type="submit"
              className="border-border bg-background hover:bg-accent flex w-full items-center justify-center gap-2 rounded-lg border px-4 py-2.5 text-sm font-medium transition-colors"
            >
              <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden>
                <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.27-.01-1.17-.02-2.12-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.19 1.76 1.19 1.03 1.75 2.69 1.25 3.34.95.1-.74.4-1.25.72-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.16-1.18 3.16-1.18.63 1.59.24 2.76.12 3.05.74.81 1.18 1.83 1.18 3.09 0 4.41-2.69 5.38-5.26 5.66.41.36.78 1.05.78 2.13 0 1.54-.01 2.78-.01 3.16 0 .31.21.68.8.56A11.52 11.52 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
              </svg>
              使用 GitHub 登录
            </button>
          </form>
        )}

        {isDevLoginAvailable && (
          <form action={loginAsDev}>
            <button
              type="submit"
              className="bg-primary text-primary-foreground w-full rounded-lg px-4 py-2.5 text-sm font-medium transition-opacity hover:opacity-90"
            >
              开发登录（本地免 GitHub 凭据）
            </button>
          </form>
        )}

        {!githubOAuthEnabled && !isDevLoginAvailable && (
          <p role="alert" className="text-destructive text-center text-sm">
            未配置任何登录方式，请检查环境变量
          </p>
        )}
      </div>
    </div>
  );
}
