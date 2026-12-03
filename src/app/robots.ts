import type { MetadataRoute } from 'next';
import { serverEnv } from '@/lib/env';

/**
 * robots 协议：仪表盘数据全部需要登录，仅开放登录页给爬虫；
 * 后台路由显式 disallow，防止爬虫浪费抓取配额（页面本身也会 307 到登录页）。
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/settings', '/todos', '/calendar', '/chat'],
    },
    sitemap: new URL('/sitemap.xml', serverEnv.APP_URL).toString(),
  };
}
