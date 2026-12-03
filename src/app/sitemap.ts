import type { MetadataRoute } from 'next';
import { serverEnv } from '@/lib/env';

/**
 * 站点地图：本应用是登录后使用的仪表盘，公开可索引的只有登录页。
 * sitemap 列出公开入口即可——把受保护路由塞进 sitemap 只会产生爬虫 307 噪音。
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = serverEnv.APP_URL;
  return [
    {
      url: new URL('/login', base).toString(),
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.8,
    },
  ];
}
