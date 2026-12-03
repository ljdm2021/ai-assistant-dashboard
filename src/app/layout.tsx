import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { Providers } from '@/app/providers';
import { serverEnv } from '@/lib/env';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  metadataBase: new URL(serverEnv.APP_URL),
  title: {
    default: 'AI 助理 Dashboard',
    template: '%s | AI 助理 Dashboard',
  },
  description: '整合 AI 对话、日程管理、待办事项的个人助理仪表盘',
  openGraph: {
    type: 'website',
    locale: 'zh_CN',
    siteName: 'AI 助理 Dashboard',
    title: 'AI 助理 Dashboard',
    description: '整合 AI 对话、日程管理、待办事项的个人助理仪表盘',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'AI 助理 Dashboard',
    description: '整合 AI 对话、日程管理、待办事项的个人助理仪表盘',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    /*
     * suppressHydrationWarning：next-themes 的内联脚本会在水合前修改 <html> 的 class，
     * 抑制该节点上由主题 class 引起的假水合告警（仅作用于 html 这一层，不影响子树）。
     */
    <html lang="zh-CN" suppressHydrationWarning>
      <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
