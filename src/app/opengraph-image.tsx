import { ImageResponse } from 'next/og';

/**
 * 动态 OG 分享图（satori + next/og）：
 * 构建期/首次请求时渲染成 PNG（1200x630），随后作为静态资源缓存。
 * 注意：satori 默认字体不含 CJK 字形，中文会渲染为豆腐块，
 * 文案统一用拉丁字符（如需中文需额外加载 Noto Sans SC 字体文件，属可选增强）。
 */
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const alt = 'AI Assistant Dashboard — streaming chat, todos and events';

export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 24,
        background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 55%, #4338ca 100%)',
        color: '#f5f3ff',
      }}
    >
      <div style={{ display: 'flex', fontSize: 76, fontWeight: 700, letterSpacing: 2 }}>
        AI Assistant Dashboard
      </div>
      <div style={{ display: 'flex', fontSize: 34, opacity: 0.85 }}>
        Streaming Chat · Function Calling · Todos &amp; Events
      </div>
      <div
        style={{
          display: 'flex',
          fontSize: 24,
          opacity: 0.6,
          border: '1px solid rgba(245,243,255,0.4)',
          borderRadius: 12,
          padding: '8px 24px',
        }}
      >
        Next.js 15 · RSC · Drizzle · Auth.js
      </div>
    </div>,
    size,
  );
}
